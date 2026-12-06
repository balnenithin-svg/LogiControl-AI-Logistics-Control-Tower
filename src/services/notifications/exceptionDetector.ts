import { SupabaseClient } from '@supabase/supabase-js';
import {
  CustomerNotification,
  OrderLogisticsRecord,
  MonitorLogisticsRecord,
  TrainLogisticsRecord,
  NotificationSummary,
  NotificationExceptionType,
  NotificationRiskLevel
} from '../../types/logistics';
import { generateCustomerNotificationMessage } from './messageGenerator';
import { predictDelivery, DeliveryPredictionInput } from '../ml/deliveryPredictor';
import {
  computeIdempotencyKey,
  upsertCandidateNotification,
  getAllNotifications,
  getNotificationSummary,
  syncFromSupabase
} from './notificationStore';

// Scan and detect real exceptions from Supabase tables
export async function detectExceptionsAndSyncNotifications(
  supabase: SupabaseClient | null
): Promise<{ candidates: CustomerNotification[]; summary: NotificationSummary }> {
  if (!supabase) {
    return {
      candidates: getAllNotifications(),
      summary: getNotificationSummary()
    };
  }

  try {
    // 0. Sync any already stored notifications from Supabase
    await syncFromSupabase(supabase);

    // 1. Scan orders_logistics for real recorded delivery exceptions and rescheduled deliveries
    // 567 real records; 113 records have active failure reasons (Traffic delay, Vehicle breakdown, etc.)
    const { data: ordersData, error: ordersError } = await supabase
      .from('orders_logistics')
      .select('*')
      .or('failureReason.not.eq.Not recorded,rescheduledDate.not.is.null')
      .order('OrderID', { ascending: true })
      .limit(25);

    if (ordersError) {
      console.warn('[ExceptionDetector] Failed to query orders_logistics:', ordersError.message);
    }

    const delayedOrders = (ordersData || []) as OrderLogisticsRecord[];

    // Fetch matching monitors for operator and waypoint telemetry context
    const orderIds = delayedOrders.map(o => o.OrderID);
    let monitorsMap: Record<string, MonitorLogisticsRecord> = {};
    if (orderIds.length > 0) {
      const { data: monitorsData } = await supabase
        .from('monitors_logistics')
        .select('*')
        .in('orderId', orderIds);

      if (monitorsData) {
        monitorsData.forEach((m: any) => {
          monitorsMap[m.orderId] = m;
        });
      }
    }

    // Process each real delayed order into a notification candidate
    for (const order of delayedOrders) {
      let exceptionType: NotificationExceptionType = 'Delivery Delay';
      let riskLevel: NotificationRiskLevel = 'Medium';

      const reason = order.failureReason || 'Transit delay';
      if (reason === 'Vehicle breakdown' || reason === 'Package damaged') {
        exceptionType = 'Delivery Delay';
        riskLevel = 'High';
      } else if (reason === 'Delivery rescheduled' || reason === 'Recipient requested reschedule') {
        exceptionType = 'Status Change / Rescheduled';
        riskLevel = 'Medium';
      } else if (reason === 'Traffic delay') {
        exceptionType = 'Delivery Delay';
        riskLevel = 'Medium';
      } else if (reason === 'No access to delivery location' || reason === 'Recipient unavailable') {
        exceptionType = 'Status Change / Rescheduled';
        riskLevel = 'High';
      }

      // Stored telemetry context
      const monitor = monitorsMap[order.OrderID];
      const operatorName = monitor?.operator || 'Fleet Unit';

      // Format expected delivery from verified fields
      let expectedDelivery = order.DeliveryTimeWindow || 'Scheduled daytime delivery window';
      if (order.rescheduledDate) {
        const resched = new Date(order.rescheduledDate);
        expectedDelivery = `Rescheduled: ${resched.toLocaleDateString()} (${order.DeliveryTimeWindow || '10:00-12:00'})`;
      }

      // Customer recipient name (no fake names)
      const recipientName = order.DeliverToRecipientName || order.recipientName || 'Valued Consignee';
      const carrierOrMode = `Urban Eco-Fleet (${order.AllocatedBikeID || 'Cargo Unit'}) • Driver: ${operatorName}`;

      // In orders_logistics, there is NO customer email or phone in the database schema.
      // Strictly set to 'Not available' with contactAvailable = false (Requirement 2 & 14)
      const recipientContact = 'Not available';
      const contactAvailable = false;
      const canSend = false;

      // Deterministic idempotency signature: exact OrderID + exception + reason + date
      const eventSig = `${reason}_${order.rescheduledDate || order.Delivered_at || order.createdAt || 'v1'}`;
      const idempotencyKey = computeIdempotencyKey(order.OrderID, exceptionType, eventSig);

      // Generate concise, factual message
      const messages = generateCustomerNotificationMessage({
        orderId: order.OrderID,
        recipientName,
        exceptionType,
        shipmentStatus: `Exception: ${reason}`,
        expectedDelivery,
        carrierOrMode,
        details: `Reported issue: ${reason}. Route: ${order.ChosenDeliveryPath || order.roadName || 'City Center Corridor'}. Sender: ${order.company_name_sender}.`,
        riskLevel
      });

      // Construct notification candidate
      const notification: CustomerNotification = {
        id: `notif_${order.OrderID}`,
        idempotencyKey,
        orderId: order.OrderID, // EXACT real database OrderID (no invented prefixes)
        recipientName,
        recipientContact,
        contactAvailable,
        canSend,
        exceptionType,
        riskLevel,
        status: 'Pending Review',
        channel: 'Email',
        subject: messages.subject,
        messageBody: messages.emailBody,
        smsBody: messages.smsBody,
        shipmentStatus: `Exception: ${reason}`,
        expectedDelivery,
        carrierOrMode,
        details: reason,
        isSimulated: true,
        simulationProviderInfo: 'Simulated – provider not configured (LogiControl Internal Telemetry Gateway)',
        createdAt: order.createdAt || new Date().toISOString(),
        sentAt: null,
        failureReason: null,
        sourceModule: 'orders_logistics',
        groundingData: {
          dataset: 'public.orders_logistics',
          keyFields: {
            OrderID: order.OrderID,
            failureReason: order.failureReason,
            rescheduledDate: order.rescheduledDate,
            DeliveryTimeWindow: order.DeliveryTimeWindow,
            company_name_sender: order.company_name_sender,
            AllocatedBikeID: order.AllocatedBikeID,
            roadName: order.roadName
          }
        }
      };

      await upsertCandidateNotification(notification, supabase);
    }

    // 2. Scan dataco_supply_chain for high-risk delivery candidates
    // Sample real late delivery records where Late_delivery_risk = 1
    const { data: datacoData } = await supabase
      .from('dataco_supply_chain')
      .select('*')
      .eq('Delivery Status', 'Late delivery')
      .eq('Late_delivery_risk', 1)
      .order('Order Id', { ascending: false })
      .limit(5);

    if (datacoData && datacoData.length > 0) {
      for (const d of datacoData) {
        // EXACT Order Id from DataCo dataset (NO DC- prefix)
        const orderId = String(d['Order Id']);
        const exceptionType: NotificationExceptionType = 'Delivery Delay';
        const riskLevel: NotificationRiskLevel = 'High';
        const eventSig = `dataco_late_${d['Order Item Id']}`;
        const idempotencyKey = computeIdempotencyKey(orderId, exceptionType, eventSig);

        const recipientName = `${d['Customer City'] || 'Destination'} Consignee`;
        const rawEmail = d['Customer Email'];
        const isValidEmail = rawEmail && typeof rawEmail === 'string' && rawEmail.includes('@') && !rawEmail.includes('example');
        const recipientContact = isValidEmail ? rawEmail.trim() : 'Not available';
        const contactAvailable = recipientContact !== 'Not available';
        const canSend = contactAvailable;

        const expectedDelivery = `Scheduled ${d['Days for shipment (scheduled)']}d vs Elapsed ${d['Days for shipping (real)']}d`;
        const carrierOrMode = `${d['Shipping Mode'] || 'Freight'} • Region: ${d['Order Region'] || 'Global'}`;

        const messages = generateCustomerNotificationMessage({
          orderId,
          recipientName,
          exceptionType,
          shipmentStatus: 'Operational Delivery Delay',
          expectedDelivery,
          carrierOrMode,
          details: `Linehaul transit schedule exceeded. Scheduled: ${d['Days for shipment (scheduled)']} days, actual shipping: ${d['Days for shipping (real)']} days. Product: ${d['Product Name'] || 'Cargo Item'}.`,
          riskLevel
        });

        const notification: CustomerNotification = {
          id: `notif_dataco_${orderId}`,
          idempotencyKey,
          orderId, // Real exact Order Id from dataset
          recipientName,
          recipientContact,
          contactAvailable,
          canSend,
          exceptionType,
          riskLevel,
          status: 'Pending Review',
          channel: 'Email',
          subject: messages.subject,
          messageBody: messages.emailBody,
          smsBody: messages.smsBody,
          shipmentStatus: 'Operational Delivery Delay',
          expectedDelivery,
          carrierOrMode,
          details: `Scheduled ${d['Days for shipment (scheduled)']}d vs Elapsed ${d['Days for shipping (real)']}d`,
          isSimulated: true,
          simulationProviderInfo: 'Simulated – provider not configured (LogiControl Internal Telemetry Gateway)',
          createdAt: d['order date (DateOrders)'] || new Date().toISOString(),
          sentAt: null,
          failureReason: null,
          sourceModule: 'dataco_supply_chain',
          groundingData: {
            dataset: 'public.dataco_supply_chain',
            keyFields: {
              'Order Id': d['Order Id'],
              'Order Item Id': d['Order Item Id'],
              'Delivery Status': d['Delivery Status'],
              'Late_delivery_risk': d['Late_delivery_risk'],
              'Days for shipping (real)': d['Days for shipping (real)'],
              'Days for shipment (scheduled)': d['Days for shipment (scheduled)'],
              'Order City': d['Order City'],
              'Order Country': d['Order Country']
            }
          }
        };

        await upsertCandidateNotification(notification, supabase);
      }
    }

    // 3. Scan train_logistics and run real Delivery Prediction ML model (Requirement 5)
    // Pull records and run inference through predictDelivery()
    const { data: trainData } = await supabase
      .from('train_logistics')
      .select('*')
      .eq('Reached.on.Time_Y.N', 0)
      .limit(3);

    if (trainData && trainData.length > 0) {
      for (const t of trainData as TrainLogisticsRecord[]) {
        const input: DeliveryPredictionInput = {
          Warehouse_block: t.Warehouse_block || 'A',
          Mode_of_Shipment: t.Mode_of_Shipment || 'Flight',
          Customer_care_calls: Number(t.Customer_care_calls) || 4,
          Customer_rating: Number(t.Customer_rating) || 2,
          Cost_of_the_Product: Number(t.Cost_of_the_Product) || 250,
          Prior_purchases: Number(t.Prior_purchases) || 3,
          Product_importance: t.Product_importance || 'high',
          Gender: t.Gender || 'F',
          Discount_offered: Number(t.Discount_offered) || 5,
          Weight_in_gms: Number(t.Weight_in_gms) || 3500
        };

        const prediction = predictDelivery(input);
        if (prediction.riskLevel === 'High') {
          const orderId = `TR-${t.ID}`;
          const exceptionType: NotificationExceptionType = 'High Delivery Risk';
          const riskLevel: NotificationRiskLevel = 'High';
          const eventSig = `ml_pred_${t.ID}_${prediction.probabilityDelayed}`;
          const idempotencyKey = computeIdempotencyKey(orderId, exceptionType, eventSig);

          const recipientName = 'Warehouse Block ' + (t.Warehouse_block || 'A') + ' Client';
          const recipientContact = 'Not available';
          const contactAvailable = false;
          const canSend = false;
          const expectedDelivery = `Estimated Delay (Probability ${(prediction.probabilityDelayed * 100).toFixed(0)}%)`;
          const carrierOrMode = `${t.Mode_of_Shipment || 'Flight'} Freight`;

          const messages = generateCustomerNotificationMessage({
            orderId,
            recipientName,
            exceptionType,
            shipmentStatus: 'High Delay Risk (ML Prediction)',
            expectedDelivery,
            carrierOrMode,
            details: `ML Model Risk: High (Confidence: ${(prediction.confidence * 100).toFixed(0)}%, Delay Probability: ${(prediction.probabilityDelayed * 100).toFixed(0)}%). Key factors: ${prediction.keyFactors.join(', ')}.`,
            riskLevel
          });

          const notification: CustomerNotification = {
            id: `notif_${orderId}`,
            idempotencyKey,
            orderId,
            recipientName,
            recipientContact,
            contactAvailable,
            canSend,
            exceptionType,
            riskLevel,
            status: 'Pending Review',
            channel: 'Email',
            subject: messages.subject,
            messageBody: messages.emailBody,
            smsBody: messages.smsBody,
            shipmentStatus: 'High Delay Risk (ML Prediction)',
            expectedDelivery,
            carrierOrMode,
            details: `Delay Prob: ${(prediction.probabilityDelayed * 100).toFixed(0)}%, Conf: ${(prediction.confidence * 100).toFixed(0)}%`,
            isSimulated: true,
            simulationProviderInfo: 'Simulated – provider not configured (LogiControl Internal Telemetry Gateway)',
            createdAt: new Date().toISOString(),
            sentAt: null,
            failureReason: null,
            sourceModule: 'delivery_prediction',
            groundingData: {
              dataset: 'public.train_logistics',
              keyFields: {
                trainRecordId: t.ID,
                predictedClass: prediction.predictedClass,
                confidence: prediction.confidence,
                probabilityDelayed: prediction.probabilityDelayed,
                keyFactors: prediction.keyFactors
              }
            }
          };

          await upsertCandidateNotification(notification, supabase);
        }
      }
    }
  } catch (err) {
    console.error('[ExceptionDetector] Unexpected error during exception detection scan:', err);
  }

  const all = getAllNotifications();
  return {
    candidates: all,
    summary: getNotificationSummary()
  };
}
