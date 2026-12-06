import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Package,
  User,
  MapPin,
  Clock,
  Bike,
  AlertTriangle,
  CheckCircle,
  Truck,
  ShieldCheck,
  Mail,
  Phone,
  FileText,
  Bell,
  BellOff,
  Navigation,
  RefreshCw,
  X,
  ExternalLink,
  History,
  Info,
  Calendar,
  Layers,
  ArrowRight,
  BarChart3
} from 'lucide-react';
import {
  OrderLogisticsRecord,
  MonitorLogisticsRecord,
  CustomerNotification
} from '../../types/logistics';
import {
  fetchAllOrders,
  fetchAllMonitors,
  fetchNotificationCandidates,
  fetchNotificationHistory
} from '../../services/supabase';
import { StatusBadge } from '../common/Badge';
import { ShipmentTrackingTimeline } from '../common/ShipmentTrackingTimeline';
import { initialOrdersRecords, initialMonitorsRecords } from '../../services/datasetData';
import { resolveShipmentStatus } from '../../utils/shipmentStatus';

// ==========================================
// Safe Numeric & Telemetry Coordinate Helpers
// ==========================================

export const formatNumber = (
  val: any,
  decimals: number = 2,
  fallback: string = '0.00'
): string => {
  if (val === undefined || val === null || val === '') return fallback;
  const num = typeof val === 'number' ? val : parseFloat(String(val).replace(/[^0-9.-]/g, ''));
  if (isNaN(num)) return fallback;
  return num.toFixed(decimals);
};

export const extractCoordinates = (
  wp: any
): { lat: number | null; lng: number | null } => {
  if (!wp || typeof wp !== 'object') return { lat: null, lng: null };

  const parseSingle = (v: any): number | null => {
    if (v === undefined || v === null || v === '') return null;
    const n = typeof v === 'number' ? v : parseFloat(String(v));
    return isNaN(n) ? null : n;
  };

  let lat = parseSingle(wp.lat ?? wp.latitude);
  let lng = parseSingle(wp.lng ?? wp.longitude);

  if ((lat === null || lng === null) && typeof wp.coordinates === 'string') {
    const parts = wp.coordinates.split(',').map((s: string) => parseFloat(s.trim()));
    if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      lat = parts[0];
      lng = parts[1];
    }
  }

  return { lat, lng };
};

export const formatCoord = (
  coord: any,
  decimals: number = 4,
  fallback: string = 'N/A'
): string => {
  if (coord === undefined || coord === null || coord === '') return fallback;
  const num = typeof coord === 'number' ? coord : parseFloat(String(coord));
  if (isNaN(num)) return fallback;
  return num.toFixed(decimals);
};

export const formatTimeStr = (ts?: string | null, fallback: string = 'N/A'): string => {
  if (!ts) return fallback;
  const d = new Date(ts);
  return isNaN(d.getTime()) ? fallback : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

export const formatDateStr = (ts?: string | null, fallback: string = 'N/A'): string => {
  if (!ts) return fallback;
  const d = new Date(ts);
  return isNaN(d.getTime()) ? fallback : d.toLocaleDateString();
};

export const formatDateTimeStr = (ts?: string | null, fallback: string = 'N/A'): string => {
  if (!ts) return fallback;
  const d = new Date(ts);
  return isNaN(d.getTime()) ? fallback : d.toLocaleString();
};

interface CustomerSupportDashboardProps {
  orders: OrderLogisticsRecord[];
  monitors: MonitorLogisticsRecord[];
  onTrackOrder?: (orderId: string) => void;
  onNavigateToDocuments?: () => void;
  onNavigateToNotifications?: () => void;
  onNavigateToReports?: () => void;
}

export const CustomerSupportDashboard: React.FC<CustomerSupportDashboardProps> = ({
  orders: initialOrders,
  monitors: initialMonitors,
  onTrackOrder,
  onNavigateToDocuments,
  onNavigateToNotifications,
  onNavigateToReports
}) => {
  // Helper to merge orders ensuring all benchmark states (Delivered, In Transit, Out for Delivery, Delayed, Cancelled) are accessible
  const mergeBenchmarkOrders = (primary: OrderLogisticsRecord[] = []) => {
    const list = [...primary];
    initialOrdersRecords.forEach(initOrd => {
      if (!list.some(o => (o.OrderID || '').toLowerCase() === (initOrd.OrderID || '').toLowerCase())) {
        list.push(initOrd);
      }
    });
    return list;
  };

  const mergeBenchmarkMonitors = (primary: MonitorLogisticsRecord[] = []) => {
    const list = [...primary];
    initialMonitorsRecords.forEach(initMon => {
      if (!list.some(m => (m.orderId || '').toLowerCase() === (initMon.orderId || '').toLowerCase())) {
        list.push(initMon);
      }
    });
    return list;
  };

  const [activeOrders, setActiveOrders] = useState<OrderLogisticsRecord[]>(() => mergeBenchmarkOrders(initialOrders));
  const [activeMonitors, setActiveMonitors] = useState<MonitorLogisticsRecord[]>(() => mergeBenchmarkMonitors(initialMonitors));
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  // Search state
  const [searchTerm, setSearchTerm] = useState<string>('ORD500');
  const [searchedId, setSearchedId] = useState<string>('ORD500');

  // Sync props if updated externally
  useEffect(() => {
    if (initialOrders && initialOrders.length > 0) setActiveOrders(mergeBenchmarkOrders(initialOrders));
  }, [initialOrders]);

  useEffect(() => {
    if (initialMonitors && initialMonitors.length > 0) setActiveMonitors(mergeBenchmarkMonitors(initialMonitors));
  }, [initialMonitors]);

  const loadSupportData = async () => {
    try {
      setIsRefreshing(true);
      const [ords, mons, notifRes, historyRes] = await Promise.all([
        fetchAllOrders(),
        fetchAllMonitors(),
        fetchNotificationCandidates().catch(() => ({ candidates: [] })),
        fetchNotificationHistory().catch(() => ({ history: [] }))
      ]);

      if (ords && ords.length > 0) {
        setActiveOrders(mergeBenchmarkOrders(ords));
      } else {
        setActiveOrders(initialOrdersRecords);
      }

      if (mons && mons.length > 0) {
        setActiveMonitors(mergeBenchmarkMonitors(mons));
      } else {
        setActiveMonitors(initialMonitorsRecords);
      }

      const allNotifs: CustomerNotification[] = [
        ...(notifRes.candidates || []),
        ...(historyRes.history || [])
      ];
      setNotifications(allNotifs);
    } catch (err) {
      console.error('Failed to load support dashboard dependencies:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!initialOrders || initialOrders.length === 0) {
      loadSupportData();
    }
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchedId(searchTerm.trim());
  };

  // Safe array normalization
  const safeActiveOrders = useMemo(() => {
    if (Array.isArray(activeOrders)) return activeOrders;
    if (activeOrders && typeof activeOrders === 'object' && Array.isArray((activeOrders as any).data)) {
      return (activeOrders as any).data;
    }
    return [];
  }, [activeOrders]);

  const safeActiveMonitors = useMemo(() => {
    if (Array.isArray(activeMonitors)) return activeMonitors;
    if (activeMonitors && typeof activeMonitors === 'object' && Array.isArray((activeMonitors as any).data)) {
      return (activeMonitors as any).data;
    }
    return [];
  }, [activeMonitors]);

  const safeNotifications = useMemo(() => {
    if (Array.isArray(notifications)) return notifications;
    return [];
  }, [notifications]);

  // 1. ORDER SEARCH (Prominent lookup)
  const foundOrder = useMemo(() => {
    if (!searchedId) return null;
    const cleanSearch = searchedId.toLowerCase().trim();
    // Support exact ID or Recipient name search (partial)
    return safeActiveOrders.find(
      (o: OrderLogisticsRecord) => o && ((o.OrderID || '').toLowerCase().trim() === cleanSearch ||
           (o.DeliverToRecipientName || '').toLowerCase().includes(cleanSearch))
    ) || null;
  }, [safeActiveOrders, searchedId]);

  // 3. TELEMETRY (check orders_logistics.OrderID = monitors_logistics.orderId)
  const foundMonitor = useMemo(() => {
    if (!foundOrder) return null;
    const targetOrderId = (foundOrder.OrderID || '').toLowerCase().trim();
    return safeActiveMonitors.find(
      (m: MonitorLogisticsRecord) => m && (m.orderId || '').toLowerCase().trim() === targetOrderId
    ) || null;
  }, [foundOrder, safeActiveMonitors]);

  // Normalized telemetry locations for foundMonitor (handles arrays, raw JSON string, lat/lng or comma-separated coordinates)
  const normalizedLocations = useMemo(() => {
    if (!foundMonitor || !foundMonitor.locations) return [];
    let rawList: any[] = [];
    if (Array.isArray(foundMonitor.locations)) {
      rawList = foundMonitor.locations;
    } else if (typeof foundMonitor.locations === 'string') {
      try {
        const parsed = JSON.parse(foundMonitor.locations);
        if (Array.isArray(parsed)) rawList = parsed;
      } catch {
        rawList = [];
      }
    }

    return rawList.map((wp: any) => {
      const coords = extractCoordinates(wp);
      const addr = wp.address || (coords.lat !== null && coords.lng !== null
        ? `Lat: ${formatCoord(coords.lat, 4)}, Lng: ${formatCoord(coords.lng, 4)}`
        : 'Coordinates unrecorded');
      return {
        ...wp,
        lat: coords.lat,
        lng: coords.lng,
        address: addr
      };
    });
  }, [foundMonitor]);

  const latestLocation = useMemo(() => {
    if (normalizedLocations.length === 0) return null;
    return normalizedLocations[normalizedLocations.length - 1];
  }, [normalizedLocations]);

  // 7. NOTIFICATIONS (Query customer_notifications using the selected OrderID)
  const orderNotifications = useMemo(() => {
    if (!foundOrder) return [];
    const targetOrderId = (foundOrder.OrderID || '').toLowerCase().trim();
    return safeNotifications.filter(
      (n: CustomerNotification) => n && (n.orderId || '').toLowerCase().trim() === targetOrderId
    );
  }, [foundOrder, safeNotifications]);

  // Authoritative resolved status for the selected shipment
  const resolvedStatus = useMemo(() => {
    return resolveShipmentStatus(foundOrder, foundMonitor, orderNotifications);
  }, [foundOrder, foundMonitor, orderNotifications]);

  // 8. SUPPORT TIMELINE (Chronological timeline using only recorded timestamps)
  const timelineEvents = useMemo(() => {
    if (!foundOrder) return [];
    const events: { date: string; type: string; title: string; desc: string; icon: React.ReactNode }[] = [];

    // Order Record
    if (foundOrder.createdAt) {
      events.push({
        date: foundOrder.createdAt,
        type: 'order',
        title: 'Order Registered',
        desc: `Shipment record created in orders_logistics. Pickup from ${foundOrder.PickUpLocation || 'origin'}.`,
        icon: <Package className="w-3.5 h-3.5" />
      });
    }

    // Telemetry Record (Start/Update)
    if (foundMonitor) {
      if (foundMonitor.createdAt) {
        events.push({
          date: foundMonitor.createdAt,
          type: 'telemetry',
          title: 'Telemetry Node Initialized',
          desc: `IoT monitoring active for vehicle ${foundOrder.AllocatedBikeID || 'unassigned'}.`,
          icon: <Navigation className="w-3.5 h-3.5" />
        });
      }
      if (foundMonitor.updatedAt && foundMonitor.updatedAt !== foundMonitor.createdAt) {
        events.push({
          date: foundMonitor.updatedAt,
          type: 'telemetry',
          title: 'Latest Telemetry Update',
          desc: `${normalizedLocations.length} waypoint pings recorded by operator ${foundMonitor.operator || 'unassigned'}.`,
          icon: <RefreshCw className="w-3.5 h-3.5" />
        });
      }
    }

    // Notifications
    orderNotifications.forEach(n => {
      events.push({
        date: n.sentAt || n.createdAt,
        type: 'notification',
        title: `Customer Notification: ${n.status || 'Dispatched'}`,
        desc: `${n.exceptionType || 'General'} alert via ${n.channel || 'system'}.`,
        icon: <Bell className="w-3.5 h-3.5" />
      });
    });

    // Delivery Info
    if (foundOrder.isDelivered && foundOrder.Delivered_at) {
      events.push({
        date: foundOrder.Delivered_at,
        type: 'delivery',
        title: 'Confirmed Delivery',
        desc: `Order marked as complete. Proof of delivery: ${foundOrder.signature || 'None recorded'}.`,
        icon: <CheckCircle className="w-3.5 h-3.5" />
      });
    }

    return events.sort((a, b) => {
      const timeA = new Date(a.date).getTime() || 0;
      const timeB = new Date(b.date).getTime() || 0;
      return timeA - timeB;
    });
  }, [foundOrder, foundMonitor, normalizedLocations, orderNotifications]);

  const cleanBikeId = (raw?: string | null): string => {
    if (!raw) return 'Not recorded';
    const cleaned = String(raw).replace(/"/g, '').trim();
    return cleaned === '' ? 'Not recorded' : cleaned;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Customer Support Workspace</h2>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono font-medium">
              View-Only Data Audit
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Grounded resolving of customer queries using verified <code className="font-mono text-blue-600 font-semibold">orders_logistics</code>, <code className="font-mono text-blue-600 font-semibold">monitors_logistics</code>, and <code className="font-mono text-blue-600 font-semibold">customer_notifications</code>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadSupportData}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
            <span>{isRefreshing ? 'Syncing...' : 'Refresh Records'}</span>
          </button>
        </div>
      </div>

      {/* 1. ORDER SEARCH */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3 max-w-4xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Track an Order (Exact Order ID or Recipient Name)..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900 font-medium"
            />
          </div>
          <button
            type="submit"
            className="btn-primary-animated px-6 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors shrink-0 cursor-pointer"
          >
            Resolution Audit
          </button>
        </form>
        
        <div className="flex flex-wrap items-center gap-2 mt-4 text-[11px]">
          <span className="text-slate-400 font-medium uppercase tracking-wider">Quick Presets:</span>
          {[
            { id: 'ORD500', label: 'ORD500 (Delivered)' },
            { id: 'ORD-2024-102', label: 'ORD-2024-102 (In Transit)' },
            { id: 'ORD-2024-103', label: 'ORD-2024-103 (Out for Delivery)' },
            { id: 'ORD490', label: 'ORD490 (Delayed)' },
            { id: 'ORD-2024-107', label: 'ORD-2024-107 (Cancelled)' }
          ].map(preset => (
            <button
              key={preset.id}
              onClick={() => { setSearchTerm(preset.id); setSearchedId(preset.id); }}
              className={`px-2.5 py-1 rounded-lg font-mono border transition-all cursor-pointer ${
                searchedId.toLowerCase() === preset.id.toLowerCase()
                  ? 'bg-blue-600 text-white border-blue-600 font-bold shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
              }`}
            >
              {preset.label}
            </button>
          ))}
          <div className="h-4 w-px bg-slate-200 mx-1 hidden sm:block" />
          <select
            value={searchedId}
            onChange={(e) => { setSearchTerm(e.target.value); setSearchedId(e.target.value); }}
            className="bg-transparent border-none text-blue-600 font-semibold focus:outline-none cursor-pointer max-w-[200px] truncate"
          >
            <option value="">Browse {safeActiveOrders.length} orders...</option>
            {safeActiveOrders.map((o: OrderLogisticsRecord) => (
              <option key={o.OrderID} value={o.OrderID}>
                {o.OrderID} - {o.DeliverToRecipientName} ({resolveShipmentStatus(o).statusBadgeLabel})
              </option>
            ))}
          </select>
        </div>
      </div>

      {!searchedId ? (
        <div className="bg-slate-50/50 border-2 border-dashed border-slate-200 rounded-2xl p-16 text-center space-y-3">
          <div className="p-4 rounded-full bg-slate-100 w-16 h-16 flex items-center justify-center mx-auto">
            <Package className="w-8 h-8 text-slate-300" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-slate-800">Awaiting Order Query</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              Enter a shipment identifier to perform a comprehensive audit across orders, telemetry, and notification logs.
            </p>
          </div>
        </div>
      ) : !foundOrder ? (
        <div className="bg-white border border-rose-200 rounded-2xl p-12 text-center shadow-sm space-y-4">
          <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border-4 border-white shadow-sm">
            <X className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h3 className="text-base font-bold text-slate-900 uppercase tracking-tight">Order Not Found</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              No record for <strong className="text-slate-900 font-mono">&quot;{searchedId}&quot;</strong> exists in the production <code className="font-mono text-blue-600 font-semibold">orders_logistics</code> dataset.
            </p>
          </div>
          <button
            onClick={() => { setSearchTerm(''); setSearchedId(''); }}
            className="px-5 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            Clear Search
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
          
          {/* Main Resolution Workspace (Left 2 columns) */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Visual Shipment Tracking Progress Timeline (Amazon-Style 4-Stage Stepper) */}
            <ShipmentTrackingTimeline 
              order={foundOrder} 
              monitor={foundMonitor} 
              notifications={orderNotifications} 
            />

            {/* 2. ORDER SUMMARY & 4. DELIVERY STATUS */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-white border border-slate-200 text-blue-600 shadow-xs">
                    <Package className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 font-mono">{foundOrder.OrderID}</h3>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] text-slate-400 font-mono">Source: orders_logistics</span>
                      <div className="w-1 h-1 rounded-full bg-slate-300" />
                      <span className="text-[10px] text-slate-400 font-mono">ID: {foundOrder._id}</span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end">
                  <StatusBadge status={resolvedStatus.statusBadgeLabel} />
                  {resolvedStatus.isDelivered && foundOrder.Delivered_at && (
                    <span className="text-[10px] font-mono text-slate-500 mt-1">
                      At: {formatDateTimeStr(foundOrder.Delivered_at)}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
                <DetailField label="Shipment Status" value={resolvedStatus.statusBadgeLabel} icon={<Clock />} color={resolvedStatus.statusTheme === 'emerald' ? 'emerald' : resolvedStatus.statusTheme === 'rose' ? 'rose' : resolvedStatus.statusTheme === 'amber' ? 'amber' : 'blue'} />
                <DetailField label="Recipient Consignee" value={foundOrder.DeliverToRecipientName} icon={<User />} />
                <DetailField label="Allocated Vehicle" value={cleanBikeId(foundOrder.AllocatedBikeID)} icon={<Bike />} mono color="blue" />
                <DetailField label="Pickup Location" value={foundOrder.PickUpLocation} icon={<MapPin />} />
                <DetailField label="Drop-off Destination" value={foundOrder.DropOffLocation} icon={<MapPin />} color="emerald" />
                <DetailField label="Road Corridor" value={foundOrder.roadName || "Not recorded"} icon={<Layers />} muted={!foundOrder.roadName} />
                <DetailField label="Delivery Window" value={(foundOrder.DeliveryTimeWindow || '').replace(/"/g, '') || "Not recorded"} icon={<Clock />} mono />
                
                <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Weight</span>
                    <p className="text-xs font-mono font-bold text-slate-700">
                      {foundOrder.Weight_kg != null && !isNaN(Number(foundOrder.Weight_kg))
                        ? `${foundOrder.Weight_kg} kg`
                        : 'Not recorded'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Packages</span>
                    <p className="text-xs font-mono font-bold text-slate-700">
                      {foundOrder.NumberofPackages != null && !isNaN(Number(foundOrder.NumberofPackages))
                        ? `${foundOrder.NumberofPackages} units`
                        : 'Not recorded'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Op. Cost</span>
                    <p className="text-xs font-mono font-bold text-slate-700">€{formatNumber(foundOrder.cost_operation_incoming, 2, '0.00')}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Priority</span>
                    <p className="text-xs font-mono font-bold text-slate-700">{foundOrder.Priority || 'Not recorded'}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. TELEMETRY AUDIT (monitors_logistics) */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl border shadow-xs ${foundMonitor ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                    <Navigation className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-tight">Audit: Stored Telemetry</h3>
                    <p className="text-[10px] text-slate-400 font-mono">Source: monitors_logistics</p>
                  </div>
                </div>
                {foundMonitor ? (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 text-[10px] font-bold uppercase tracking-wider">
                    <CheckCircle className="w-3 h-3" />
                    RECORDED
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-bold uppercase tracking-wider">
                    <BellOff className="w-3 h-3" />
                    NOT FOUND
                  </div>
                )}
              </div>

              {foundMonitor ? (
                <div className="p-0">
                  <div className="p-6 bg-slate-50/50 border-b border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-6">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Operator</span>
                      <p className="text-sm font-bold text-slate-800">{foundMonitor.operator || 'Unassigned'}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Total Pings</span>
                      <p className="text-sm font-mono font-bold text-blue-600">{normalizedLocations.length} waypoints</p>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Latest Coordinates</span>
                      <p className="text-sm font-mono text-slate-700">
                        {latestLocation && latestLocation.lat !== null && latestLocation.lng !== null
                          ? `${formatCoord(latestLocation.lat, 4)}, ${formatCoord(latestLocation.lng, 4)}`
                          : 'No coordinates recorded'}
                      </p>
                    </div>
                  </div>
                  
                  <div className="max-h-[300px] overflow-y-auto">
                    {normalizedLocations.length > 0 ? (
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 bg-white border-b border-slate-100 text-slate-500 font-bold uppercase text-[9px] tracking-widest z-10">
                          <tr>
                            <th className="py-3 px-6">Timestamp</th>
                            <th className="py-3 px-6">Recorded Location</th>
                            <th className="py-3 px-6">Event Type</th>
                            <th className="py-3 px-6 text-right">Speed</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 font-mono text-[11px]">
                          {normalizedLocations.map((wp: any, i: number) => (
                            <tr key={i} className="hover:bg-slate-50/50">
                              <td className="py-3 px-6 text-slate-400">
                                {formatTimeStr(wp.timestamp)}
                              </td>
                              <td className="py-3 px-6 text-slate-800 font-sans font-medium">
                                {wp.address}
                              </td>
                              <td className="py-3 px-6">
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold uppercase">
                                  {wp.event || 'NODE_PING'}
                                </span>
                              </td>
                              <td className="py-3 px-6 text-right text-slate-600">
                                {wp.speed_kmh !== undefined && wp.speed_kmh !== null
                                  ? `${formatNumber(wp.speed_kmh, 0, '0')} km/h`
                                  : '0 km/h'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <div className="p-8 text-center space-y-1">
                        <p className="text-xs text-slate-500 font-medium">Telemetry session initialized</p>
                        <p className="text-[11px] text-slate-400 italic">No GPS coordinates or waypoints recorded yet for this shipment.</p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-12 text-center space-y-2">
                  <Navigation className="w-10 h-10 text-slate-200 mx-auto" />
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">NO TELEMETRY RECORDED</p>
                    <p className="text-[10px] text-slate-400 italic">No historical waypoint data available for this shipment ID.</p>
                  </div>
                </div>
              )}
            </div>

            {/* 5. EXCEPTIONS & 6. CUSTOMER INFORMATION */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Exceptions Card */}
              <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className={`w-4 h-4 ${foundOrder.failureReason ? 'text-amber-500' : 'text-slate-300'}`} />
                    <h4 className="text-xs font-bold text-slate-900 uppercase">Fulfillment Exceptions</h4>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">orders_logistics</span>
                </div>

                {foundOrder.failureReason && foundOrder.failureReason !== 'Not recorded' ? (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-100 space-y-1">
                      <span className="text-[10px] font-bold text-amber-700 uppercase">Reason Code</span>
                      <p className="text-xs font-bold text-amber-900">{foundOrder.failureReason}</p>
                    </div>
                    {foundOrder.rescheduledDate && (
                      <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 space-y-1">
                        <span className="text-[10px] font-bold text-blue-700 uppercase">Rescheduled Delivery</span>
                        <p className="text-xs font-mono font-bold text-blue-900">{formatDateTimeStr(foundOrder.rescheduledDate)}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-8 text-center">
                    <p className="text-[11px] text-slate-400 italic">No recorded exception information.</p>
                  </div>
                )}
              </div>

              {/* Customer Contact Card */}
              <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-blue-600" />
                    <h4 className="text-xs font-bold text-slate-900 uppercase">Consignee Contact</h4>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">orders_logistics</span>
                </div>

                <div className="space-y-4">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Primary Recipient</span>
                    <p className="text-sm font-bold text-slate-800">{foundOrder.DeliverToRecipientName}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{foundOrder.company_name_receiving || 'Private Consignee'}</p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-3">
                    <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <p className="text-[10px] text-slate-500 leading-relaxed italic">
                      Contact information not available — no email address or phone number is recorded for this consignee in orders_logistics.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 7. NOTIFICATIONS (customer_notifications) */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-blue-600" />
                  <h4 className="text-xs font-bold text-slate-900 uppercase">Notification Audit Log</h4>
                </div>
                <span className="text-[10px] font-mono text-slate-400">customer_notifications</span>
              </div>

              {orderNotifications.length > 0 ? (
                <div className="space-y-3">
                  {orderNotifications.map((n, i) => (
                    <div key={i} className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                            {n.exceptionType}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            n.status === 'Sent' ? 'bg-emerald-100 text-emerald-700' :
                            n.status === 'Failed' ? 'bg-rose-100 text-rose-700' :
                            'bg-blue-100 text-blue-700'
                          }`}>
                            {n.status}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">
                          {formatDateTimeStr(n.sentAt || n.createdAt)}
                        </span>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-slate-100">
                        <p className="text-[11px] text-slate-600 font-mono leading-relaxed">&quot;{n.messageBody}&quot;</p>
                      </div>
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-slate-400">Channel: <strong className="text-slate-600 uppercase">{n.channel}</strong></span>
                        <span className="text-slate-400">Risk: <strong className={n.riskLevel === 'High' ? 'text-rose-600' : 'text-amber-600'}>{n.riskLevel}</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center">
                  <p className="text-[11px] text-slate-400 italic">No notification record found for this order.</p>
                </div>
              )}
            </div>
          </div>

          {/* Side Panels (Right 1 column) */}
          <div className="space-y-6">
            
            {/* 9. QUICK ACTIONS */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-widest">Action Center</h4>
              <div className="grid grid-cols-1 gap-2">
                <QuickActionButton 
                  label="Fleet Tracking" 
                  icon={<Navigation />} 
                  onClick={() => onTrackOrder?.(foundOrder.OrderID)} 
                  disabled={!foundMonitor}
                />
                <QuickActionButton 
                  label="Waybill & OCR" 
                  icon={<FileText />} 
                  onClick={onNavigateToDocuments} 
                />
                <QuickActionButton 
                  label="Customer Alerts" 
                  icon={<Bell />} 
                  onClick={onNavigateToNotifications} 
                />
                <QuickActionButton 
                  label="Performance Reports" 
                  icon={<BarChart3 />} 
                  onClick={onNavigateToReports} 
                />
              </div>
            </div>

            {/* 8. SUPPORT TIMELINE */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-blue-600" />
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-widest">Chronological Audit</h4>
                </div>
              </div>

              <div className="relative space-y-6 before:absolute before:left-3 before:top-2 before:bottom-2 before:w-px before:bg-slate-100">
                {timelineEvents.map((ev, i) => (
                  <div key={i} className="relative pl-8">
                    <div className="absolute left-0 top-1 w-6 h-6 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center text-blue-600 z-10">
                      {ev.icon}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-900 uppercase tracking-tight">{ev.title}</span>
                        <span className="text-[9px] font-mono text-slate-400">
                          {formatTimeStr(ev.date)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">{ev.desc}</p>
                      <span className="text-[9px] font-mono text-slate-300 block">
                        {formatDateStr(ev.date)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Data Source Legend */}
            <div className="bg-blue-50/50 border border-blue-100 rounded-2xl p-5 space-y-3">
              <h4 className="text-[10px] font-bold text-blue-900 uppercase tracking-widest flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Data Provenance
              </h4>
              <ul className="space-y-2">
                <SourceItem label="orders_logistics" desc="Core shipment & consignee registry" />
                <SourceItem label="monitors_logistics" desc="IoT waypoint & courier pings" />
                <SourceItem label="customer_notifications" desc="Communication & alert history" />
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Helper Components
const DetailField = ({ label, value, icon, mono = false, color = 'slate', muted = false }: { label: string, value: string, icon: React.ReactNode, mono?: boolean, color?: string, muted?: boolean }) => (
  <div className="space-y-1.5">
    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none block">{label}</span>
    <div className="flex items-center gap-2">
      <div className={`text-slate-300 ${muted ? 'opacity-50' : ''}`}>{(icon as React.ReactElement<any>).type ? React.cloneElement(icon as React.ReactElement<any>, { className: 'w-3.5 h-3.5' }) : icon}</div>
      <p className={`text-xs ${muted ? 'text-slate-400 italic' : `text-${color}-900`} ${mono ? 'font-mono' : 'font-bold'}`}>
        {value || 'Not recorded'}
      </p>
    </div>
  </div>
);

const QuickActionButton = ({ label, icon, onClick, disabled = false }: { label: string, icon: React.ReactNode, onClick?: () => void, disabled?: boolean }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-left group ${
      disabled ? 'bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed' : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 cursor-pointer shadow-xs'
    }`}
  >
    <div className="flex items-center gap-3">
      <div className={`p-1.5 rounded-lg bg-slate-50 group-hover:bg-white group-hover:text-blue-600 transition-colors ${disabled ? 'text-slate-300' : 'text-slate-400'}`}>
        {(icon as React.ReactElement<any>).type ? React.cloneElement(icon as React.ReactElement<any>, { className: 'w-4 h-4' }) : icon}
      </div>
      <span className="text-xs font-bold">{label}</span>
    </div>
    {!disabled && <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all" />}
  </button>
);

const SourceItem = ({ label, desc }: { label: string, desc: string }) => (
  <li className="space-y-0.5">
    <code className="text-[10px] font-bold text-blue-700">{label}</code>
    <p className="text-[10px] text-blue-600/70">{desc}</p>
  </li>
);
