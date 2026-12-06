import crypto from 'crypto';
import { SupabaseClient } from '@supabase/supabase-js';
import {
  CustomerNotification,
  NotificationSummary,
  NotificationStatus
} from '../../types/logistics';

// In-memory runtime cache synchronized with Supabase
let inMemoryStore: Record<string, CustomerNotification> = {};
let historyOrder: string[] = [];
let hasLoadedFromSupabase = false;
let supabaseTableExists: boolean | null = null; // null = unverified, true = customer_notifications exists, false = fallback to monitors_logistics

// Compute deterministic idempotency key
export function computeIdempotencyKey(orderId: string, exceptionType: string, eventSignature: string): string {
  const raw = `${orderId.toUpperCase().trim()}:${exceptionType.trim()}:${eventSignature.trim()}`;
  return crypto.createHash('sha256').update(raw).digest('hex').substring(0, 24);
}

// Check if customer_notifications table exists in Supabase
async function checkSupabaseTable(supabase: SupabaseClient): Promise<boolean> {
  if (supabaseTableExists !== null) {
    return supabaseTableExists;
  }
  try {
    const { error } = await supabase
      .from('customer_notifications')
      .select('id')
      .limit(1);

    if (!error) {
      supabaseTableExists = true;
      return true;
    }
    // PGRST205 indicates table does not exist in schema cache
    supabaseTableExists = false;
    return false;
  } catch {
    supabaseTableExists = false;
    return false;
  }
}

// Convert DB row to CustomerNotification
function mapRowToNotification(row: any): CustomerNotification {
  const contact = row.recipient_contact || row.recipientContact || 'Not available';
  const contactAvail = contact !== 'Not available' && contact.trim().length > 0;
  return {
    id: row.id,
    idempotencyKey: row.idempotency_key || row.idempotencyKey,
    orderId: row.order_id || row.orderId,
    recipientName: row.recipient_name || row.recipientName || 'Valued Consignee',
    recipientContact: contact,
    contactAvailable: row.contact_available !== undefined ? Boolean(row.contact_available) : contactAvail,
    canSend: row.can_send !== undefined ? Boolean(row.can_send) : (contactAvail && row.status === 'Approved'),
    exceptionType: row.exception_type || row.exceptionType,
    riskLevel: row.risk_level || row.riskLevel || 'Medium',
    status: (row.status || 'Pending Review') as NotificationStatus,
    channel: row.channel || 'Email',
    subject: row.subject || '',
    messageBody: row.message_body || row.messageBody || '',
    smsBody: row.sms_body || row.smsBody || '',
    shipmentStatus: row.shipment_status || row.shipmentStatus || 'Exception',
    expectedDelivery: row.expected_delivery || row.expectedDelivery,
    carrierOrMode: row.carrier_or_mode || row.carrierOrMode,
    details: row.details,
    isSimulated: row.is_simulated !== undefined ? Boolean(row.is_simulated) : true,
    simulationProviderInfo: row.simulation_provider_info || row.simulationProviderInfo || 'Simulated – provider not configured',
    sourceModule: row.source_module || row.sourceModule || 'orders_logistics',
    groundingData: row.grounding_data || row.groundingData || {},
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    sentAt: row.sent_at || row.sentAt || null,
    failureReason: row.failure_reason || row.failureReason || null
  };
}

// Sync from Supabase into memory
export async function syncFromSupabase(supabase: SupabaseClient): Promise<CustomerNotification[]> {
  try {
    const hasTable = await checkSupabaseTable(supabase);

    if (hasTable) {
      const { data, error } = await supabase
        .from('customer_notifications')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        inMemoryStore = {};
        historyOrder = [];
        data.forEach(row => {
          const notif = mapRowToNotification(row);
          inMemoryStore[notif.idempotencyKey] = notif;
          historyOrder.push(notif.id);
        });
        hasLoadedFromSupabase = true;
        return getAllNotifications();
      }
    } else {
      // Fallback: Read persistent notifications stored in monitors_logistics
      const { data, error } = await supabase
        .from('monitors_logistics')
        .select('*')
        .eq('operator', 'CUSTOMER_NOTIFICATION')
        .order('createdAt', { ascending: false });

      if (!error && data) {
        inMemoryStore = {};
        historyOrder = [];
        data.forEach(row => {
          if (Array.isArray(row.locations) && row.locations.length > 0) {
            const notifData = row.locations[0];
            const notif = mapRowToNotification(notifData);
            inMemoryStore[notif.idempotencyKey] = notif;
            if (!historyOrder.includes(notif.id)) {
              historyOrder.push(notif.id);
            }
          }
        });
        hasLoadedFromSupabase = true;
        return getAllNotifications();
      }
    }
  } catch (err) {
    console.warn('[NotificationStore] Error syncing from Supabase:', err);
  }

  hasLoadedFromSupabase = true;
  return getAllNotifications();
}

// Persist a single notification record directly to Supabase
async function persistToSupabase(notification: CustomerNotification, supabase: SupabaseClient | null): Promise<void> {
  if (!supabase) return;

  try {
    const hasTable = await checkSupabaseTable(supabase);

    if (hasTable) {
      await supabase.from('customer_notifications').upsert({
        id: notification.id,
        idempotency_key: notification.idempotencyKey,
        order_id: notification.orderId,
        recipient_name: notification.recipientName,
        recipient_contact: notification.recipientContact,
        exception_type: notification.exceptionType,
        risk_level: notification.riskLevel,
        status: notification.status,
        channel: notification.channel,
        subject: notification.subject,
        message_body: notification.messageBody,
        sms_body: notification.smsBody,
        shipment_status: notification.shipmentStatus,
        expected_delivery: notification.expectedDelivery,
        carrier_or_mode: notification.carrierOrMode,
        details: notification.details,
        is_simulated: notification.isSimulated,
        simulation_provider_info: notification.simulationProviderInfo,
        source_module: notification.sourceModule,
        grounding_data: notification.groundingData,
        created_at: notification.createdAt,
        sent_at: notification.sentAt,
        failure_reason: notification.failureReason
      }, { onConflict: 'idempotency_key' });
    } else {
      // Persist to monitors_logistics record in Supabase
      const recordId = `notif_${notification.idempotencyKey}`;
      await supabase.from('monitors_logistics').upsert({
        _id: recordId,
        orderId: notification.orderId,
        operator: 'CUSTOMER_NOTIFICATION',
        locations: [notification],
        updatedAt: new Date().toISOString()
      }, { onConflict: '_id' });
    }
  } catch (err) {
    console.error('[NotificationStore] Failed to persist notification to Supabase:', err);
  }
}

// Add or update candidate notification with duplicate protection
export async function upsertCandidateNotification(
  notification: CustomerNotification,
  supabase: SupabaseClient | null
): Promise<CustomerNotification> {
  const existing = inMemoryStore[notification.idempotencyKey];

  if (existing) {
    // Preserve terminal or progressed states (Simulated, Sent, Approved)
    if (
      existing.status === 'Sent (Simulated)' ||
      existing.status === 'Simulated' ||
      existing.status === 'Sent' ||
      existing.status === 'Approved'
    ) {
      return existing;
    }
    // Update message or details while keeping status
    existing.messageBody = notification.messageBody;
    existing.smsBody = notification.smsBody;
    existing.expectedDelivery = notification.expectedDelivery;
    existing.details = notification.details;
    if (supabase) {
      await persistToSupabase(existing, supabase);
    }
    return existing;
  }

  // Brand new notification candidate
  inMemoryStore[notification.idempotencyKey] = notification;
  if (!historyOrder.includes(notification.id)) {
    historyOrder.unshift(notification.id);
  }

  if (supabase) {
    await persistToSupabase(notification, supabase);
  }

  return notification;
}

// Approve notification workflow (Transitions Draft / Pending Review -> Approved)
export async function approveNotification(
  id: string,
  supabase: SupabaseClient | null
): Promise<{ success: boolean; notification?: CustomerNotification; error?: string }> {
  const notif = getNotificationById(id);
  if (!notif) {
    return { success: false, error: `Notification ID "${id}" not found.` };
  }

  if (!notif.contactAvailable || notif.recipientContact === 'Not available') {
    return {
      success: false,
      error: 'Cannot approve for dispatch: Recipient contact information is not available in the source dataset.'
    };
  }

  if (notif.status === 'Simulated' || notif.status === 'Sent (Simulated)' || notif.status === 'Sent') {
    return {
      success: true,
      notification: notif
    };
  }

  notif.status = 'Approved';
  notif.canSend = true;
  inMemoryStore[notif.idempotencyKey] = notif;

  if (supabase) {
    await persistToSupabase(notif, supabase);
  }

  return {
    success: true,
    notification: notif
  };
}

// Mark notification as Simulated (Safe simulation workflow when provider not configured)
export async function simulateSendNotification(
  id: string,
  supabase: SupabaseClient | null
): Promise<{ success: boolean; notification?: CustomerNotification; error?: string }> {
  const notif = getNotificationById(id);

  if (!notif) {
    return { success: false, error: `Notification ID "${id}" not found.` };
  }

  if (!notif.contactAvailable || notif.recipientContact === 'Not available') {
    return {
      success: false,
      error: 'Cannot simulate dispatch: Recipient contact information is not available in the source dataset.'
    };
  }

  // Idempotency: If already simulated, return existing
  if (notif.status === 'Sent (Simulated)' || notif.status === 'Simulated' || notif.status === 'Sent') {
    return {
      success: true,
      notification: notif
    };
  }

  notif.status = 'Sent (Simulated)';
  notif.sentAt = new Date().toISOString();
  notif.isSimulated = true;
  notif.simulationProviderInfo = 'Simulated – provider not configured (LogiControl Internal Telemetry Gateway)';
  notif.canSend = false;

  inMemoryStore[notif.idempotencyKey] = notif;

  if (supabase) {
    await persistToSupabase(notif, supabase);
  }

  console.log(`[LogiControl] Notification safely simulated for Order ${notif.orderId} via ${notif.channel} to ${notif.recipientName} (${notif.recipientContact})`);

  return {
    success: true,
    notification: notif
  };
}

// Get single notification
export function getNotificationById(id: string): CustomerNotification | null {
  for (const notif of Object.values(inMemoryStore)) {
    if (notif.id === id) return notif;
  }
  return null;
}

// Retrieve all notifications in chronological order
export function getAllNotifications(): CustomerNotification[] {
  const ordered: CustomerNotification[] = [];
  for (const id of historyOrder) {
    const notif = Object.values(inMemoryStore).find(n => n.id === id);
    if (notif) ordered.push(notif);
  }
  // Include any not in historyOrder
  for (const notif of Object.values(inMemoryStore)) {
    if (!ordered.some(n => n.id === notif.id)) {
      ordered.push(notif);
    }
  }
  return ordered;
}

// Retrieve summary statistics
export function getNotificationSummary(): NotificationSummary {
  const all = getAllNotifications();
  const totalExceptions = all.length;
  const highRiskCount = all.filter(n => n.riskLevel === 'High' || n.riskLevel === 'Critical').length;
  const delayedCount = all.filter(n => n.exceptionType === 'Delivery Delay').length;
  const pendingReviewCount = all.filter(n => n.status === 'Pending Review' || n.status === 'Draft').length;
  const approvedCount = all.filter(n => n.status === 'Approved').length;
  const sentSimulatedCount = all.filter(n => n.status === 'Sent (Simulated)' || n.status === 'Simulated' || n.status === 'Sent').length;
  const emailCount = all.filter(n => n.channel === 'Email').length;
  const smsCount = all.filter(n => n.channel === 'SMS').length;

  return {
    totalExceptions,
    highRiskCount,
    delayedCount,
    pendingReviewCount,
    approvedCount,
    sentSimulatedCount,
    channels: {
      email: emailCount,
      sms: smsCount
    }
  };
}
