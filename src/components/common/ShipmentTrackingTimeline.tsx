import React from 'react';
import {
  Check,
  Truck,
  Package,
  Bike,
  AlertTriangle,
  Clock,
  X,
  ShieldAlert,
  Calendar,
  MapPin
} from 'lucide-react';
import {
  OrderLogisticsRecord,
  MonitorLogisticsRecord,
  CustomerNotification
} from '../../types/logistics';
import { resolveShipmentStatus } from '../../utils/shipmentStatus';

export interface ShipmentTrackingTimelineProps {
  order: OrderLogisticsRecord;
  monitor?: MonitorLogisticsRecord | null;
  notifications?: CustomerNotification[];
  className?: string;
}

export interface StageInfo {
  id: string;
  label: string;
  status: 'completed' | 'current' | 'upcoming' | 'cancelled';
  dateStr?: string | null;
  timeStr?: string | null;
  timestampRaw?: string | null;
  isUnavailable?: boolean;
  unavailableReason?: string;
  detail?: string;
}

/**
 * Format raw date string into display date and time or return null if invalid
 */
const parseStageDate = (raw?: string | null): { date: string | null; time: string | null } => {
  if (!raw) return { date: null, time: null };
  const d = new Date(raw);
  if (isNaN(d.getTime())) return { date: null, time: null };
  
  const date = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
  
  const time = d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  });
  
  return { date, time };
};

export const ShipmentTrackingTimeline: React.FC<ShipmentTrackingTimelineProps> = ({
  order,
  monitor,
  notifications = [],
  className = ''
}) => {
  if (!order) return null;

  // 1. AUTHORITATIVE STATUS RESOLUTION
  const resolved = resolveShipmentStatus(order, monitor, notifications);
  const {
    isCancelled,
    isDelivered,
    isDelayed,
    activeStageIndex,
    statusTitle,
    statusDescriptor,
    statusTheme,
    lastTelemetryMilestone,
    hasTelemetryConflict
  } = resolved;

  // Vehicle allocation indicator
  const hasAllocatedVehicle = Boolean(
    order.AllocatedBikeID &&
    order.AllocatedBikeID !== 'Unassigned' &&
    order.AllocatedBikeID !== 'Not recorded' &&
    order.AllocatedBikeID.trim() !== ''
  );

  // Extract earliest & latest waypoint timestamps if available
  let firstWaypointTime: string | null = null;
  let latestWaypointTime: string | null = null;

  if (monitor?.locations && monitor.locations.length > 0) {
    const firstLoc = monitor.locations[0];
    const lastLoc = monitor.locations[monitor.locations.length - 1];
    if (firstLoc?.timestamp) firstWaypointTime = firstLoc.timestamp;
    if (lastLoc?.timestamp) latestWaypointTime = lastLoc.timestamp;
  }

  // 2. BUILD THE 4 STAGES WITH AUTHENTIC DATA
  // Stage 1: Ordered
  const orderedDates = parseStageDate(order.createdAt);
  const orderedStage: StageInfo = {
    id: 'ordered',
    label: 'Ordered',
    status: isCancelled ? 'completed' : activeStageIndex >= 0 ? (activeStageIndex === 0 ? 'current' : 'completed') : 'upcoming',
    dateStr: orderedDates.date,
    timeStr: orderedDates.time,
    timestampRaw: order.createdAt,
    isUnavailable: !orderedDates.date,
    unavailableReason: 'Timestamp not recorded',
    detail: 'Order registry created'
  };

  // Stage 2: Shipped
  const shippedRawTimestamp = monitor?.createdAt || firstWaypointTime || null;
  const shippedDates = parseStageDate(shippedRawTimestamp);
  const isShippedDone = !isCancelled && activeStageIndex > 1;
  const isShippedCurrent = !isCancelled && activeStageIndex === 1;
  
  const shippedStage: StageInfo = {
    id: 'shipped',
    label: 'Shipped',
    status: isCancelled ? 'cancelled' : isShippedDone ? 'completed' : isShippedCurrent ? 'current' : 'upcoming',
    dateStr: shippedDates.date,
    timeStr: shippedDates.time,
    timestampRaw: shippedRawTimestamp,
    isUnavailable: (isShippedDone || isShippedCurrent) && !shippedDates.date,
    unavailableReason: 'Timestamp not recorded',
    detail: monitor?.operator ? `Courier: ${monitor.operator}` : hasAllocatedVehicle ? 'Dispatched' : 'In fulfillment'
  };

  // Stage 3: Out for Delivery
  const outForDeliveryRaw = latestWaypointTime || monitor?.updatedAt || null;
  const outForDeliveryDates = parseStageDate(outForDeliveryRaw);
  const isOutDone = !isCancelled && activeStageIndex > 2;
  const isOutCurrent = !isCancelled && activeStageIndex === 2;

  const outForDeliveryStage: StageInfo = {
    id: 'out_for_delivery',
    label: 'Out for Delivery',
    status: isCancelled ? 'cancelled' : isOutDone ? 'completed' : isOutCurrent ? 'current' : 'upcoming',
    dateStr: outForDeliveryDates.date,
    timeStr: outForDeliveryDates.time,
    timestampRaw: outForDeliveryRaw,
    isUnavailable: (isOutDone || isOutCurrent) && !outForDeliveryDates.date,
    unavailableReason: 'Timestamp not recorded',
    detail: hasAllocatedVehicle ? `Vehicle ${order.AllocatedBikeID.replace(/"/g, '')}` : 'En route'
  };

  // Stage 4: Delivered
  const deliveredDates = parseStageDate(order.Delivered_at);
  const deliveredStage: StageInfo = {
    id: 'delivered',
    label: 'Delivered',
    status: isCancelled ? 'cancelled' : isDelivered ? 'completed' : 'upcoming',
    dateStr: deliveredDates.date,
    timeStr: deliveredDates.time,
    timestampRaw: order.Delivered_at,
    isUnavailable: isDelivered && !deliveredDates.date,
    unavailableReason: 'Timestamp not recorded',
    detail: order.signature ? 'Proof verified' : isDelivered ? 'Delivered' : 'Pending drop-off'
  };

  const stages: StageInfo[] = [orderedStage, shippedStage, outForDeliveryStage, deliveredStage];

  const rescheduledParsed = parseStageDate(order.rescheduledDate);

  return (
    <div className={`bg-white border border-slate-200 rounded-2xl shadow-xs p-6 space-y-6 ${className}`}>
      
      {/* 1. STATUS HEADER ABOVE TIMELINE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h3 className={`text-lg sm:text-xl font-bold tracking-tight ${
              statusTheme === 'emerald' ? 'text-emerald-700' :
              statusTheme === 'rose' ? 'text-rose-700' :
              statusTheme === 'amber' ? 'text-amber-700' :
              'text-slate-900'
            }`}>
              {statusTitle}
            </h3>
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
              statusTheme === 'emerald' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
              statusTheme === 'rose' ? 'bg-rose-50 text-rose-700 border-rose-200' :
              statusTheme === 'amber' ? 'bg-amber-50 text-amber-800 border-amber-200' :
              'bg-blue-50 text-blue-700 border-blue-200'
            }`}>
              {resolved.statusBadgeLabel.toUpperCase()}
            </span>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
            {statusDescriptor}
          </p>

          {/* Last confirmed telemetry milestone (discrete display preserving actual shipment status) */}
          {lastTelemetryMilestone ? (
            <div className="flex items-center gap-1.5 text-[11px] text-slate-600 font-mono pt-0.5">
              <MapPin className="w-3 h-3 text-blue-500 shrink-0" />
              <span>
                Latest GPS Checkpoint: <strong className="text-slate-800 capitalize">{lastTelemetryMilestone.address || lastTelemetryMilestone.event.replace(/_/g, ' ')}</strong>
                {lastTelemetryMilestone.lat !== undefined && lastTelemetryMilestone.lng !== undefined && (
                  <span className="text-slate-500"> ({lastTelemetryMilestone.lat.toFixed(4)}, {lastTelemetryMilestone.lng.toFixed(4)})</span>
                )}
                {lastTelemetryMilestone.timestamp && (
                  <span className="text-slate-400"> • {new Date(lastTelemetryMilestone.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                )}
              </span>
              {hasTelemetryConflict && (
                <span className="text-[10px] text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                  Telemetry differs from registry status
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono pt-0.5">
              <MapPin className="w-3 h-3 text-slate-300 shrink-0" />
              <span>
                GPS Telemetry: <span className="italic text-slate-400">No location checkpoints recorded in monitors_logistics</span>
              </span>
            </div>
          )}
        </div>

        {/* Right side indicators: Estimated Delivery & Carrier Vehicle badge */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
          {resolved.estimatedDelivery && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700">
              <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>
                <span className="text-slate-500">{resolved.estimatedDelivery.label}:</span>{' '}
                <strong className="text-slate-900 font-semibold">{resolved.estimatedDelivery.value}</strong>
              </span>
            </div>
          )}

          {hasAllocatedVehicle && !isCancelled && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-medium text-slate-700">
              <Bike className="w-3.5 h-3.5 text-blue-600" />
              <span>Vehicle: <strong className="text-slate-900">{order.AllocatedBikeID.replace(/"/g, '')}</strong></span>
            </div>
          )}
        </div>
      </div>

      {/* 2. PROMINENT DELAY WARNING BANNER (When order is delayed) */}
      {isDelayed && (
        <div className="p-4 rounded-xl bg-amber-50/90 border border-amber-200 flex items-start gap-3 animate-in fade-in duration-200">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <strong className="font-bold uppercase tracking-wider text-[11px] text-amber-800">
                Fulfillment Exception Recorded
              </strong>
              {order.failureReason && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-amber-200 text-amber-900 font-bold">
                  {order.failureReason}
                </span>
              )}
            </div>
            <p className="text-amber-800 leading-relaxed text-[11px]">
              {order.rescheduledDate && rescheduledParsed.date ? (
                <>
                  Package has been rescheduled for delivery on <strong className="font-semibold text-amber-950 font-mono">{rescheduledParsed.date} {rescheduledParsed.time || ''}</strong>.
                </>
              ) : (
                <>
                  Carrier logged an operational disruption. Telemetry monitoring remains active.
                </>
              )}
              {' '}The progress timeline below retains the last confirmed physical milestone.
            </p>
          </div>
        </div>
      )}

      {/* 3. CANCELLATION NOTICE BANNER (When order is cancelled) */}
      {isCancelled && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 animate-in fade-in duration-200">
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-rose-900">
            <strong className="font-bold uppercase tracking-wider text-[11px] text-rose-800 block">
              Shipment Halted: Cancelled
            </strong>
            <p className="text-rose-800 leading-relaxed text-[11px]">
              {order.failureReason || 'This order was flagged as cancelled. No further dispatch or courier telemetry will occur.'}
            </p>
          </div>
        </div>
      )}

      {/* 4. AMAZON-STYLE VISUAL HORIZONTAL PROGRESS TIMELINE */}
      <div className="pt-2 pb-2">
        <div className="grid grid-cols-4 gap-2 sm:gap-4 relative">
          
          {stages.map((stage, index) => {
            const isLast = index === stages.length - 1;
            const nextStage = !isLast ? stages[index + 1] : null;

            // Connector line logic:
            // Line from index to index + 1 is green if index + 1 is completed or current.
            // If order is cancelled after index 0, lines become grey or muted rose.
            const isLineCompleted = !isCancelled && nextStage && (nextStage.status === 'completed' || nextStage.status === 'current');
            const isLineCancelled = isCancelled && index >= 0;

            return (
              <div key={stage.id} className="relative flex flex-col items-center text-center group">
                
                {/* Horizontal connector line to next step */}
                {!isLast && (
                  <div 
                    aria-hidden="true"
                    className="absolute top-4 left-1/2 w-full h-1 -translate-y-1/2 z-0"
                  >
                    <div className={`h-full w-full transition-colors duration-300 ${
                      isLineCancelled 
                        ? 'bg-rose-100' 
                        : isLineCompleted 
                          ? 'bg-emerald-600' 
                          : 'bg-slate-200'
                    }`} />
                  </div>
                )}

                {/* Node Circle */}
                <div className="relative z-10 flex items-center justify-center">
                  {stage.status === 'completed' ? (
                    <div 
                      className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs ring-4 ring-emerald-50 transition-transform duration-200 group-hover:scale-105"
                      title={`${stage.label}: Completed`}
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                    </div>
                  ) : stage.status === 'current' ? (
                    isDelayed ? (
                      <div 
                        className="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-xs ring-4 ring-amber-100 transition-transform duration-200 group-hover:scale-105"
                        title={`${stage.label}: Delayed Exception`}
                      >
                        <AlertTriangle className="w-4 h-4 stroke-[2.5]" />
                      </div>
                    ) : (
                      <div 
                        className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs ring-4 ring-blue-100 transition-transform duration-200 group-hover:scale-105"
                        title={`${stage.label}: Currently Active`}
                      >
                        {stage.id === 'ordered' ? (
                          <Package className="w-4 h-4" />
                        ) : stage.id === 'shipped' ? (
                          <Truck className="w-4 h-4" />
                        ) : stage.id === 'out_for_delivery' ? (
                          <Bike className="w-4 h-4" />
                        ) : (
                          <Check className="w-4 h-4 stroke-[3]" />
                        )}
                      </div>
                    )
                  ) : stage.status === 'cancelled' ? (
                    <div 
                      className="w-8 h-8 rounded-full bg-slate-100 border border-slate-300 text-slate-400 flex items-center justify-center"
                      title={`${stage.label}: Cancelled`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </div>
                  ) : (
                    <div 
                      className="w-8 h-8 rounded-full border-2 border-slate-300 bg-white text-slate-300 flex items-center justify-center"
                      title={`${stage.label}: Upcoming Milestone`}
                    >
                      <div className="w-2 h-2 rounded-full bg-slate-300" />
                    </div>
                  )}
                </div>

                {/* Text Labels & Verified Timestamps Below Stage */}
                <div className="mt-3 space-y-1 w-full px-1">
                  {/* Stage Label */}
                  <h4 className={`text-xs sm:text-sm font-bold tracking-tight leading-tight ${
                    stage.status === 'completed' ? 'text-slate-900' :
                    stage.status === 'current' ? (isDelayed ? 'text-amber-700 font-extrabold' : 'text-blue-600 font-extrabold') :
                    stage.status === 'cancelled' ? 'text-slate-400 line-through' :
                    'text-slate-400'
                  }`}>
                    {stage.label}
                  </h4>

                  {/* Stage Status Sub-indicator */}
                  {stage.status === 'current' && (
                    <span className={`inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded ${
                      isDelayed ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-700'
                    }`}>
                      {isDelayed ? 'Delayed' : 'Current'}
                    </span>
                  )}

                  {/* Date & Time if Recorded, or explicit Unavailable Notice */}
                  {stage.dateStr ? (
                    <div className="space-y-0.5 pt-0.5">
                      <p className="text-[11px] font-mono font-medium text-slate-700 leading-none">
                        {stage.dateStr}
                      </p>
                      {stage.timeStr && (
                        <p className="text-[10px] font-mono text-slate-400 leading-none">
                          {stage.timeStr}
                        </p>
                      )}
                    </div>
                  ) : stage.isUnavailable ? (
                    <p className="text-[10px] font-mono text-slate-400 italic leading-snug pt-0.5">
                      {stage.unavailableReason || 'Timestamp not recorded'}
                    </p>
                  ) : stage.status === 'upcoming' ? (
                    <p className="text-[10px] text-slate-300 leading-snug pt-0.5">
                      Pending
                    </p>
                  ) : null}

                  {/* Context note (e.g. Courier or Vehicle) */}
                  {stage.detail && stage.status !== 'upcoming' && stage.status !== 'cancelled' && (
                    <p className="text-[9px] text-slate-400 hidden sm:block truncate">
                      {stage.detail}
                    </p>
                  )}
                </div>
              </div>
            );
          })}

        </div>
      </div>

      {/* 5. FOOTER NOTICE: GROUNDED DATA PROVENANCE */}
      <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between text-[10px] text-slate-400 gap-2">
        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>Timeline synced with verified database event timestamps (orders_logistics & monitors_logistics).</span>
        </div>
        <div className="font-mono text-slate-400">
          Order Ref: <strong className="text-slate-600 font-semibold">{order.OrderID}</strong>
        </div>
      </div>

    </div>
  );
};
