import {
  NotificationExceptionType,
  NotificationRiskLevel
} from '../../types/logistics';

export interface MessageGenerationParams {
  orderId: string;
  recipientName: string;
  exceptionType: NotificationExceptionType;
  shipmentStatus: string;
  expectedDelivery?: string;
  carrierOrMode?: string;
  details?: string;
  riskLevel: NotificationRiskLevel;
}

export interface GeneratedMessage {
  subject: string;
  emailBody: string;
  smsBody: string;
}

export function generateCustomerNotificationMessage(
  params: MessageGenerationParams
): GeneratedMessage {
  const {
    orderId,
    recipientName,
    exceptionType,
    shipmentStatus,
    expectedDelivery,
    carrierOrMode,
    details,
    riskLevel
  } = params;

  const cleanName = recipientName && recipientName.trim() ? recipientName.trim() : 'Valued Customer';
  const cleanDelivery = expectedDelivery ? expectedDelivery : 'Pending revised schedule';
  const cleanCarrier = carrierOrMode ? carrierOrMode : 'Assigned Fleet Partner';

  let subject = `Delivery Update – Order ${orderId}`;
  let headline = 'Operational Update Regarding Your Shipment';
  let bodyExplanation = '';

  switch (exceptionType) {
    case 'Delivery Delay':
      subject = `Delivery Update: Delay Notice for Order ${orderId}`;
      headline = 'Shipment Operational Delay Notice';
      bodyExplanation = `This notice is to inform you that your shipment for Order ${orderId} has encountered an operational delay. Reason: ${details || 'Recorded transit delay'}.`;
      break;

    case 'High Delivery Risk':
      subject = `Shipping Notice: Transit Risk Identified for Order ${orderId}`;
      headline = 'Operational Transit Alert';
      bodyExplanation = `Our predictive operations systems have identified a elevated risk of transit delay on the scheduled delivery corridor. Our operations team is actively monitoring this consignment.`;
      break;

    case 'Status Change / Rescheduled':
      subject = `Delivery Update: Rescheduled Schedule for Order ${orderId}`;
      headline = 'Delivery Schedule Update';
      bodyExplanation = `The delivery window for your order has been updated. Reason noted: ${details || 'Schedule updated by operations'}.`;
      break;

    case 'Telemetry Exception':
      subject = `Transit Update: Telemetry Alert for Order ${orderId}`;
      headline = 'Transit Telemetry Exception';
      bodyExplanation = `Stored shipment telemetry indicates recorded route slowdown along the assigned corridor. Operations has logged this event.`;
      break;

    case 'Waybill Discrepancy':
      subject = `Documentation Notice: Consignment Verification for Order ${orderId}`;
      headline = 'Consignment Documentation Verification';
      bodyExplanation = `A consignment verification discrepancy was identified during document intake. Operations is reviewing the shipment records.`;
      break;
  }

  const emailBody = `Dear ${cleanName},

${headline}

This is an operational notification regarding your shipment for Order ${orderId}.

============================================================
SHIPMENT DETAILS & VERIFIED DATA
============================================================
• Order Identifier:     ${orderId}
• Verified Status:      ${shipmentStatus}
• Exception Category:   ${exceptionType} (Risk Level: ${riskLevel})
• Assigned Carrier/Fleet: ${cleanCarrier}
• Expected Schedule:    ${cleanDelivery}
• Operational Details:  ${details || 'Exception recorded in system'}
============================================================

${bodyExplanation}

OPERATIONAL STATUS & NEXT STEPS:
• Stored shipment telemetry is available in the operations control system.
• Our operations team has recorded this exception and is tracking resolution.
• Any updated delivery window will be communicated upon confirmation.

LogiControl Customer Operations & Control Tower`;

  // Concise factual SMS body (<= 160 characters, no invented URLs or fake emails)
  let smsBody = `LogiControl Notice: Order ${orderId} – ${exceptionType}. Status: ${shipmentStatus}. Schedule: ${cleanDelivery}. Details: ${details ? details.slice(0, 40) : 'Exception logged'}.`;
  if (smsBody.length > 160) {
    smsBody = `LogiControl: Order ${orderId} ${exceptionType}. Status: ${shipmentStatus}. Schedule: ${cleanDelivery}.`;
  }

  return {
    subject,
    emailBody,
    smsBody
  };
}

