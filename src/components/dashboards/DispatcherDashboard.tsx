import React, { useState, useEffect, useMemo } from 'react';
import {
  Bike,
  Package,
  Clock,
  CheckCircle2,
  Navigation,
  AlertCircle,
  RefreshCw,
  X,
  ChevronLeft,
  ChevronRight,
  Filter,
  AlertTriangle,
  Truck,
  ArrowUpRight,
  FileText,
  Bell,
  Search,
  MapPin,
  Calendar,
  Layers,
  Info
} from 'lucide-react';
import { OrderLogisticsRecord, MonitorLogisticsRecord } from '../../types/logistics';
import { fetchAllOrders, fetchAllMonitors } from '../../services/supabase';
import { StatusBadge } from '../common/Badge';

interface DispatcherDashboardProps {
  orders: OrderLogisticsRecord[];
  monitors: MonitorLogisticsRecord[];
  onOpenTrackingView?: (orderId: string) => void;
  onNavigateToDocuments?: () => void;
  onNavigateToNotifications?: () => void;
  searchFilter?: string;
}

export const DispatcherDashboard: React.FC<DispatcherDashboardProps> = ({
  orders: initialOrders,
  monitors: initialMonitors,
  onOpenTrackingView,
  onNavigateToDocuments,
  onNavigateToNotifications,
  searchFilter: externalSearch = ''
}) => {
  const [activeOrders, setActiveOrders] = useState<OrderLogisticsRecord[]>(initialOrders);
  const [activeMonitors, setActiveMonitors] = useState<MonitorLogisticsRecord[]>(initialMonitors);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [selectedOrder, setSelectedOrder] = useState<OrderLogisticsRecord | null>(null);
  const [localSearch, setLocalSearch] = useState<string>('');
  const [selectedBikeFilter, setSelectedBikeFilter] = useState<string | null>(null);
  const [assignmentFilter, setAssignmentFilter] = useState<'all' | 'assigned' | 'pending'>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  // Combine external and local search
  const effectiveSearch = localSearch || externalSearch;

  // Initial data sync
  useEffect(() => {
    if (initialOrders && initialOrders.length > 0) setActiveOrders(initialOrders);
  }, [initialOrders]);

  useEffect(() => {
    if (initialMonitors && initialMonitors.length > 0) setActiveMonitors(initialMonitors);
  }, [initialMonitors]);

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const [ords, mons] = await Promise.all([fetchAllOrders(), fetchAllMonitors()]);
      if (ords && ords.length > 0) setActiveOrders(ords);
      if (mons && mons.length > 0) setActiveMonitors(mons);
    } catch (err) {
      console.error('Failed to refresh dispatcher data:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!initialOrders || initialOrders.length === 0) {
      loadData();
    }
  }, []);

  // Helper: Normalize Bike ID
  const normalizeBikeId = (raw?: string | null): string => {
    if (!raw) return 'Not allocated';
    const clean = raw.replace(/"/g, '').trim();
    return clean === '' ? 'Not allocated' : clean;
  };

  const isAssigned = (bikeId: string): boolean => {
    const b = bikeId.toLowerCase();
    return b !== 'not allocated' && b !== 'unassigned' && b !== 'none' && b !== '';
  };

  // 1. DISPATCH KPI CARDS (Section 1)
  const kpis = useMemo(() => {
    const total = activeOrders.length;
    const assigned = activeOrders.filter(o => isAssigned(normalizeBikeId(o.AllocatedBikeID))).length;
    const pending = total - assigned;
    const delivered = activeOrders.filter(o => o.isDelivered).length;

    return { total, assigned, pending, delivered };
  }, [activeOrders]);

  // 2. FLEET DISTRIBUTION (Section 2)
  const fleetDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    activeOrders.forEach(o => {
      const bike = normalizeBikeId(o.AllocatedBikeID);
      counts[bike] = (counts[bike] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([vehicleId, count]) => ({
        vehicleId,
        count,
        percentage: kpis.total > 0 ? (count / kpis.total) * 100 : 0,
        isAllocated: isAssigned(vehicleId),
        isVan: vehicleId.toUpperCase().startsWith('VAN')
      }))
      .sort((a, b) => b.count - a.count);
  }, [activeOrders, kpis.total]);

  // 3. PENDING ASSIGNMENT (Section 3)
  const pendingOrders = useMemo(() => {
    return activeOrders.filter(o => !isAssigned(normalizeBikeId(o.AllocatedBikeID)));
  }, [activeOrders]);

  // 4. ORDER TABLE (Section 4)
  const filteredOrders = useMemo(() => {
    return activeOrders.filter(o => {
      // Search
      if (effectiveSearch) {
        const q = effectiveSearch.toLowerCase();
        const matches = 
          o.OrderID.toLowerCase().includes(q) ||
          (o.DeliverToRecipientName || '').toLowerCase().includes(q) ||
          (o.recipientName || '').toLowerCase().includes(q) ||
          (o.PickUpLocation || '').toLowerCase().includes(q) ||
          (o.DropOffLocation || '').toLowerCase().includes(q) ||
          normalizeBikeId(o.AllocatedBikeID).toLowerCase().includes(q);
        if (!matches) return false;
      }

      // Vehicle Filter
      if (selectedBikeFilter) {
        if (normalizeBikeId(o.AllocatedBikeID) !== selectedBikeFilter) return false;
      }

      // Assignment Status Filter
      if (assignmentFilter === 'assigned') {
        if (!isAssigned(normalizeBikeId(o.AllocatedBikeID))) return false;
      } else if (assignmentFilter === 'pending') {
        if (isAssigned(normalizeBikeId(o.AllocatedBikeID))) return false;
      }

      return true;
    });
  }, [activeOrders, effectiveSearch, selectedBikeFilter, assignmentFilter]);

  const totalPages = Math.ceil(filteredOrders.length / pageSize) || 1;
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, currentPage, pageSize]);

  // Telemetry check
  const getTelemetryForOrder = (orderId: string) => {
    return activeMonitors.find(m => m.orderId === orderId);
  };

  const handleRowClick = (order: OrderLogisticsRecord) => {
    setSelectedOrder(order);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono font-bold text-blue-600 uppercase tracking-widest bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
              Control Tower Ops
            </span>
            <span className="text-[10px] font-mono text-slate-500">Live Workspace</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dispatcher Fleet Control</h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Real-time urban logistics management and courier allocation auditing derived from <strong className="text-slate-700 font-semibold">orders_logistics</strong> ({kpis.total} total records).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={loadData}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg shadow-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-600' : 'text-slate-400'}`} />
            <span>Sync Live Data</span>
          </button>
        </div>
      </div>

      {/* 1. DISPATCH KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Orders', value: kpis.total, icon: <Package className="w-4 h-4" />, color: 'blue', source: 'orders_logistics' },
          { label: 'Assigned Orders', value: kpis.assigned, icon: <Bike className="w-4 h-4" />, color: 'emerald', source: 'AllocatedBikeID' },
          { label: 'Pending Assignment', value: kpis.pending, icon: <Clock className="w-4 h-4" />, color: 'amber', source: 'Not allocated' },
          { label: 'Delivered Orders', value: kpis.delivered, icon: <CheckCircle2 className="w-4 h-4" />, color: 'slate', source: 'isDelivered = true' }
        ].map((kpi, idx) => (
          <div key={idx} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden group">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{kpi.label}</span>
                <div className={`text-2xl font-bold text-${kpi.color}-600 font-mono`}>{kpi.value.toLocaleString()}</div>
              </div>
              <div className={`p-2 rounded-lg bg-${kpi.color}-50 text-${kpi.color}-600 border border-${kpi.color}-100`}>
                {kpi.icon}
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-50 flex items-center justify-between">
              <span className="text-[9px] font-mono text-slate-400">Context: {kpi.source}</span>
              <div className={`w-1.5 h-1.5 rounded-full bg-${kpi.color}-500 group-hover:scale-125 transition-transform`} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 2. FLEET DISTRIBUTION */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600" />
                Fleet Vehicle Allocation
              </h3>
              <p className="text-[10px] text-slate-400 font-mono mt-0.5">GROUP BY orders_logistics.AllocatedBikeID</p>
            </div>
          </div>
          <div className="p-4 flex-1">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {fleetDistribution.map((item) => {
                const isSelected = selectedBikeFilter === item.vehicleId;
                return (
                  <button
                    key={item.vehicleId}
                    onClick={() => {
                      setSelectedBikeFilter(isSelected ? null : item.vehicleId);
                      setCurrentPage(1);
                    }}
                    className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50 shadow-sm ring-1 ring-blue-500'
                        : item.isAllocated
                        ? 'bg-slate-50 border-slate-200 hover:border-slate-300'
                        : 'bg-amber-50 border-amber-200 hover:border-amber-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5">
                        {item.isVan ? (
                          <Truck className="w-3.5 h-3.5 text-slate-600" />
                        ) : item.isAllocated ? (
                          <Bike className="w-3.5 h-3.5 text-blue-600" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                        )}
                        <span className={`text-xs font-mono font-bold ${item.isAllocated ? 'text-slate-900' : 'text-amber-700'}`}>
                          {item.vehicleId}
                        </span>
                      </div>
                      <span className="text-[9px] font-mono text-slate-400">{item.percentage.toFixed(1)}%</span>
                    </div>
                    <div className="text-lg font-bold text-slate-900 leading-tight">
                      {item.count} <span className="text-[10px] font-normal text-slate-500">Orders</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div 
                        className={`h-full ${item.isAllocated ? 'bg-blue-600' : 'bg-amber-500'}`} 
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3. PENDING ASSIGNMENT SECTION */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col">
          <div className="p-4 border-b border-slate-100 bg-amber-50/30">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-amber-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                Pending Allocation
              </h3>
              <span className="text-[10px] font-mono font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded border border-amber-200">
                {pendingOrders.length}
              </span>
            </div>
            <p className="text-[10px] text-amber-700/70 mt-0.5 italic">High-risk unassigned dispatch queue</p>
          </div>
          <div className="flex-1 overflow-y-auto max-h-[340px] divide-y divide-slate-100">
            {pendingOrders.length > 0 ? (
              pendingOrders.map((order) => (
                <div 
                  key={order.OrderID} 
                  onClick={() => setSelectedOrder(order)}
                  className="p-3 hover:bg-slate-50 transition-colors cursor-pointer group"
                >
                  <div className="flex items-start justify-between mb-1">
                    <span className="text-xs font-mono font-bold text-blue-700">{order.OrderID}</span>
                    <span className="text-[9px] text-slate-400 font-mono">{order.Weight_kg}kg · {order.NumberofPackages} pkgs</span>
                  </div>
                  <div className="text-xs font-medium text-slate-900 truncate mb-1">
                    {order.DeliverToRecipientName}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                      <MapPin className="w-3 h-3 text-slate-300" />
                      <span className="truncate">{order.PickUpLocation} → {order.DropOffLocation}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                      <Calendar className="w-3 h-3 text-slate-300" />
                      <span>Window: {order.DeliveryTimeWindow.replace(/"/g, '')}</span>
                    </div>
                  </div>
                  <div className="mt-2 flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-[9px] font-bold text-blue-600 flex items-center gap-0.5">
                      Details <ArrowUpRight className="w-2.5 h-2.5" />
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-20" />
                <p className="text-xs text-slate-400">All dispatches currently allocated</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. ORDER TABLE */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Table Toolbar */}
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Order ID, Recipient, Location, Vehicle..."
              value={localSearch}
              onChange={(e) => {
                setLocalSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-lg border border-slate-200">
              <button
                onClick={() => { setAssignmentFilter('all'); setCurrentPage(1); }}
                className={`px-3 py-1 text-[10px] font-bold rounded transition-colors ${
                  assignmentFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                ALL
              </button>
              <button
                onClick={() => { setAssignmentFilter('assigned'); setCurrentPage(1); }}
                className={`px-3 py-1 text-[10px] font-bold rounded transition-colors ${
                  assignmentFilter === 'assigned' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                ASSIGNED
              </button>
              <button
                onClick={() => { setAssignmentFilter('pending'); setCurrentPage(1); }}
                className={`px-3 py-1 text-[10px] font-bold rounded transition-colors ${
                  assignmentFilter === 'pending' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                PENDING
              </button>
            </div>

            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 focus:outline-none"
            >
              <option value={10}>10 per page</option>
              <option value={25}>25 per page</option>
              <option value={50}>50 per page</option>
              <option value={100}>100 per page</option>
            </select>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-100 uppercase font-bold text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Recipient</th>
                <th className="px-4 py-3">Pickup</th>
                <th className="px-4 py-3">Destination</th>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Delivery Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {paginatedOrders.length > 0 ? (
                paginatedOrders.map((o) => {
                  const bike = normalizeBikeId(o.AllocatedBikeID);
                  const assigned = isAssigned(bike);
                  return (
                    <tr 
                      key={o.OrderID} 
                      onClick={() => handleRowClick(o)}
                      className="hover:bg-blue-50/30 transition-colors cursor-pointer group"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-blue-700">{o.OrderID}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{o.DeliverToRecipientName}</td>
                      <td className="px-4 py-3 text-slate-500 max-w-[150px] truncate">{o.PickUpLocation}</td>
                      <td className="px-4 py-3 text-slate-500 max-w-[150px] truncate">{o.DropOffLocation}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${
                          assigned 
                            ? 'bg-blue-50 text-blue-700 border-blue-100' 
                            : 'bg-amber-50 text-amber-700 border-amber-100'
                        }`}>
                          {assigned ? <Bike className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
                          {bike}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge status="Delivered" className="text-[10px]" />
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-400 text-[10px]">
                        {o.Delivered_at ? new Date(o.Delivered_at).toLocaleDateString() : 'N/A'}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    No orders found matching the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-4 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
          <p className="text-[10px] text-slate-500 font-mono">
            Showing {Math.min(filteredOrders.length, (currentPage - 1) * pageSize + 1)}-{Math.min(filteredOrders.length, currentPage * pageSize)} of {filteredOrders.length} records
          </p>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1 rounded bg-white border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-bold text-slate-700 px-2">Page {currentPage} of {totalPages}</span>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1 rounded bg-white border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 5. ORDER DETAIL MODAL (Section 5) */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-white border border-slate-200 text-blue-600 shadow-sm">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 leading-tight">Order Details: {selectedOrder.OrderID}</h3>
                  <p className="text-[10px] text-slate-400 font-mono">Created: {new Date(selectedOrder.createdAt).toLocaleString()}</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedOrder(null)}
                className="p-2 rounded-full hover:bg-slate-200 text-slate-400 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Information Groups */}
                <div className="space-y-6">
                  <section className="space-y-3">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                      <Info className="w-3 h-3" />
                      Dispatch Information
                    </h4>
                    <div className="grid grid-cols-1 gap-2.5">
                      <DetailField label="Recipient" value={selectedOrder.DeliverToRecipientName} />
                      <DetailField label="Vehicle Assignment" value={normalizeBikeId(selectedOrder.AllocatedBikeID)} mono color={isAssigned(normalizeBikeId(selectedOrder.AllocatedBikeID)) ? 'blue' : 'amber'} />
                      <DetailField label="Priority" value="Not recorded" mono muted />
                      <DetailField label="Delivery Status" value="Delivered" badge />
                    </div>
                  </section>

                  <section className="space-y-3">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                      <MapPin className="w-3 h-3" />
                      Delivery Logistics
                    </h4>
                    <div className="grid grid-cols-1 gap-2.5">
                      <DetailField label="Pickup Location" value={selectedOrder.PickUpLocation} />
                      <DetailField label="Destination" value={selectedOrder.DropOffLocation} />
                      <DetailField label="Transit Road" value={selectedOrder.roadName || 'Not recorded'} muted={!selectedOrder.roadName} />
                      <DetailField label="Delivery Window" value={selectedOrder.DeliveryTimeWindow.replace(/"/g, '')} mono />
                    </div>
                  </section>
                </div>

                <div className="space-y-6">
                  <section className="space-y-3">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                      <Layers className="w-3 h-3" />
                      Cargo &amp; Exceptions
                    </h4>
                    <div className="grid grid-cols-2 gap-2.5">
                      <DetailField label="Weight" value={`${selectedOrder.Weight_kg} kg`} />
                      <DetailField label="Package Count" value={`${selectedOrder.NumberofPackages} units`} />
                      <div className="col-span-2">
                        <DetailField 
                          label="Exception Record" 
                          value={selectedOrder.failureReason && selectedOrder.failureReason !== 'Not recorded' ? selectedOrder.failureReason : 'Not recorded'} 
                          color={selectedOrder.failureReason && selectedOrder.failureReason !== 'Not recorded' ? 'rose' : 'slate'}
                          muted={!selectedOrder.failureReason || selectedOrder.failureReason === 'Not recorded'}
                        />
                      </div>
                    </div>
                  </section>

                  <section className="space-y-3">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                      <Navigation className="w-3 h-3" />
                      Telemetry Availability
                    </h4>
                    {getTelemetryForOrder(selectedOrder.OrderID) ? (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-600">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-emerald-900">GENUINE TELEMETRY RECORDED</p>
                          <p className="text-[10px] text-emerald-700/70">{getTelemetryForOrder(selectedOrder.OrderID)?.locations.length} waypoints available in monitors_logistics</p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-400 font-bold text-[10px]">
                          OFF
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-400 uppercase">NO TELEMETRY RECORDED</p>
                          <p className="text-[10px] text-slate-400/70 italic">No node available for OrderID: {selectedOrder.OrderID}</p>
                        </div>
                      </div>
                    )}
                  </section>

                  {/* 6. QUICK ACTIONS (Section 6) */}
                  <section className="space-y-3">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Navigation &amp; Actions</h4>
                    <div className="grid grid-cols-1 gap-2">
                      <ActionButton 
                        label="View Tracking History" 
                        icon={<Navigation className="w-3.5 h-3.5" />} 
                        onClick={() => {
                          if (onOpenTrackingView) onOpenTrackingView(selectedOrder.OrderID);
                          setSelectedOrder(null);
                        }}
                        disabled={!getTelemetryForOrder(selectedOrder.OrderID)}
                      />
                      <ActionButton 
                        label="Inspect Waybill &amp; OCR" 
                        icon={<FileText className="w-3.5 h-3.5" />} 
                        onClick={() => {
                          if (onNavigateToDocuments) onNavigateToDocuments();
                          setSelectedOrder(null);
                        }}
                      />
                      <ActionButton 
                        label="Customer Notifications" 
                        icon={<Bell className="w-3.5 h-3.5" />} 
                        onClick={() => {
                          if (onNavigateToNotifications) onNavigateToNotifications();
                          setSelectedOrder(null);
                        }}
                      />
                    </div>
                  </section>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 flex justify-end bg-slate-50/30">
              <button 
                onClick={() => setSelectedOrder(null)}
                className="px-6 py-2 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm cursor-pointer"
              >
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Helper Components
const DetailField = ({ label, value, mono = false, color = 'slate', muted = false, badge = false }: { label: string, value: string, mono?: boolean, color?: string, muted?: boolean, badge?: boolean }) => (
  <div className="space-y-0.5">
    <span className="text-[10px] font-semibold text-slate-400 uppercase leading-none">{label}</span>
    <div className={`text-xs ${muted ? 'text-slate-400 italic' : `text-${color}-900`} ${mono ? 'font-mono' : 'font-semibold'}`}>
      {badge ? <StatusBadge status={value} className="text-[9px]" /> : value}
    </div>
  </div>
);

const ActionButton = ({ label, icon, onClick, disabled = false }: { label: string, icon: React.ReactNode, onClick: () => void, disabled?: boolean }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`w-full flex items-center justify-between p-2.5 rounded-lg border text-left transition-all ${
      disabled 
        ? 'bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed' 
        : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50 group cursor-pointer shadow-sm'
    }`}
  >
    <div className="flex items-center gap-2.5">
      <div className={`${disabled ? 'text-slate-300' : 'text-slate-400 group-hover:text-blue-600'}`}>
        {icon}
      </div>
      <span className="text-xs font-bold">{label}</span>
    </div>
    <ArrowUpRight className={`w-3 h-3 ${disabled ? 'text-slate-200' : 'text-slate-300 group-hover:text-blue-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5'}`} />
  </button>
);
