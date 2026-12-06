import React, { useState, useMemo } from 'react';
import {
  Package,
  Plus,
  Edit2,
  Trash2,
  Filter,
  Eye,
  Search,
  CheckCircle,
  AlertTriangle,
  X,
  Calendar,
  Lock,
  Navigation,
  RotateCw,
  AlertCircle,
  Clock,
  MapPin,
  Truck,
  FileText,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { OrderLogisticsRecord, MonitorLogisticsRecord } from '../../types/logistics';
import { StatusBadge } from '../common/Badge';
import { useAuth } from '../../context/AuthContext';

interface ShipmentsViewProps {
  orders: OrderLogisticsRecord[];
  monitors?: MonitorLogisticsRecord[];
  onCreateOrder: (order: OrderLogisticsRecord) => Promise<{ success: boolean; error?: string } | void>;
  onUpdateOrder: (order: OrderLogisticsRecord) => Promise<{ success: boolean; error?: string } | void>;
  onDeleteOrder: (orderId: string) => Promise<{ success: boolean; error?: string } | void>;
  onTrackOrder?: (orderId: string) => void;
}

export const ShipmentsView: React.FC<ShipmentsViewProps> = ({
  orders,
  monitors = [],
  onCreateOrder,
  onUpdateOrder,
  onDeleteOrder,
  onTrackOrder
}) => {
  const { canCreate, canEdit, canDelete, role } = useAuth();

  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<OrderLogisticsRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [viewingOrder, setViewingOrder] = useState<OrderLogisticsRecord | null>(null);

  // Form asynchronous state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form state
  const [formData, setFormData] = useState<Partial<OrderLogisticsRecord>>({
    OrderID: '',
    PickUpLocation: '',
    DropOffLocation: '',
    NumberofPackages: 1,
    Weight_kg: 1.5,
    Priority: 'Medium',
    DeliveryTimeWindow: '09:00 - 12:00',
    company_name_sender: 'LogiHub Central Depot',
    company_name_receiving: '',
    AllocatedBikeID: 'E-CARGO-08',
    isDelivered: false,
    DeliverToRecipientName: '',
    recipientName: '',
    ChosenDeliveryPath: 'Urban Fast Track Sector 4',
    Notes: ''
  });

  // Safe array normalization to prevent TypeError if props are objects or undefined
  const safeMonitors: MonitorLogisticsRecord[] = useMemo(() => {
    if (Array.isArray(monitors)) return monitors;
    if (monitors && typeof monitors === 'object' && Array.isArray((monitors as any).data)) {
      return (monitors as any).data;
    }
    return [];
  }, [monitors]);

  const safeOrders: OrderLogisticsRecord[] = useMemo(() => {
    if (Array.isArray(orders)) return orders;
    return [];
  }, [orders]);

  // Dynamic search and filter
  // Recipient search improvement: checks BOTH DeliverToRecipientName and recipientName
  const filteredOrders = useMemo(() => {
    return safeOrders.filter(o => {
      if (search) {
        const q = search.trim().toLowerCase();
        const matches =
          o.OrderID?.toLowerCase().includes(q) ||
          o.DeliverToRecipientName?.toLowerCase().includes(q) ||
          o.recipientName?.toLowerCase().includes(q) ||
          o.company_name_receiving?.toLowerCase().includes(q) ||
          o.company_name_sender?.toLowerCase().includes(q) ||
          o.PickUpLocation?.toLowerCase().includes(q) ||
          o.DropOffLocation?.toLowerCase().includes(q) ||
          o.AllocatedBikeID?.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (priorityFilter !== 'all' && o.Priority !== priorityFilter) return false;
      if (statusFilter === 'delivered' && !o.isDelivered) return false;
      if (statusFilter === 'in_transit' && (o.isDelivered || !!o.failureReason)) return false;
      if (statusFilter === 'delayed' && !o.failureReason) return false;
      return true;
    });
  }, [safeOrders, search, priorityFilter, statusFilter]);

  // Open Create Modal with clean initialized values
  const handleOpenCreate = () => {
    // Generate next sequential suggested ID
    const nextId = `ORD-2024-${safeOrders.length + 107}`;
    setEditingOrder(null);
    setFormError(null);
    setFormData({
      _id: `ord_${Date.now()}`,
      OrderID: nextId,
      PickUpLocation: 'LogiHub Central Depot, Milan, IT',
      DropOffLocation: '',
      NumberofPackages: 1,
      Weight_kg: 2.0,
      Priority: 'Medium',
      DeliveryTimeWindow: '10:00 - 13:00',
      company_name_sender: 'LogiHub Central Logistics',
      company_name_receiving: '',
      AllocatedBikeID: 'E-CARGO-08',
      isDelivered: false,
      cost_operation_incoming: 12.0,
      roadName: 'Via Roma - Corso Italia',
      DeliverToRecipientName: '',
      recipientName: '',
      ChosenDeliveryPath: 'Urban Green Corridor',
      Contrassegno: 0,
      Notes: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (order: OrderLogisticsRecord) => {
    setEditingOrder(order);
    setFormError(null);
    setFormData({
      ...order,
      Notes: order.Notes || '',
      company_name_receiving: order.company_name_receiving || '',
      company_name_sender: order.company_name_sender || 'LogiHub Central Logistics'
    });
    setIsModalOpen(true);
  };

  // Form Submission with Duplicate Validation and Loading State
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const targetOrderId = (formData.OrderID || '').trim();
    if (!targetOrderId) {
      setFormError('Order ID is required.');
      return;
    }

    // Client-side Duplicate OrderID validation (Priority 2)
    // Only check for duplicate if creating a new order OR changing the OrderID during edit
    const isNew = !editingOrder;
    const isIdChanged = editingOrder && editingOrder.OrderID.trim().toLowerCase() !== targetOrderId.toLowerCase();

    if (isNew || isIdChanged) {
      const isDuplicate = safeOrders.some(
        o => o.OrderID.trim().toLowerCase() === targetOrderId.toLowerCase()
      );
      if (isDuplicate) {
        setFormError(
          `Duplicate Order ID: A shipment with ID "${targetOrderId}" already exists in the system. Please specify a unique Order ID.`
        );
        return;
      }
    }

    if (!formData.DeliverToRecipientName?.trim()) {
      setFormError('Recipient Name is required.');
      return;
    }

    if (!formData.DropOffLocation?.trim()) {
      setFormError('Drop-off Location is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const recipient = formData.DeliverToRecipientName.trim();
      if (editingOrder) {
        const payload: OrderLogisticsRecord = {
          ...editingOrder,
          ...(formData as OrderLogisticsRecord),
          OrderID: targetOrderId,
          DeliverToRecipientName: recipient,
          recipientName: recipient,
          company_name_receiving: formData.company_name_receiving?.trim() || editingOrder.company_name_receiving || 'Client Consignee',
          company_name_sender: formData.company_name_sender?.trim() || editingOrder.company_name_sender || 'LogiHub Central Logistics',
          Notes: formData.Notes?.trim() || '',
          updatedAt: new Date().toISOString()
        };
        const res = await onUpdateOrder(payload);
        if (res && typeof res === 'object' && res.success === false) {
          setFormError(res.error || 'Failed to update shipment in database.');
          setIsSubmitting(false);
          return;
        }
      } else {
        const payload: OrderLogisticsRecord = {
          ...(formData as OrderLogisticsRecord),
          _id: formData._id || `ord_${Date.now()}`,
          OrderID: targetOrderId,
          DeliverToRecipientName: recipient,
          recipientName: recipient,
          company_name_receiving: formData.company_name_receiving?.trim() || 'Client Consignee',
          company_name_sender: formData.company_name_sender?.trim() || 'LogiHub Central Logistics',
          Notes: formData.Notes?.trim() || '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        const res = await onCreateOrder(payload);
        if (res && typeof res === 'object' && res.success === false) {
          setFormError(res.error || 'Failed to create shipment in database.');
          setIsSubmitting(false);
          return;
        }
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'An unexpected error occurred during submission.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deletingId) return;
    setIsDeleting(true);
    try {
      const res = await onDeleteOrder(deletingId);
      if (res && typeof res === 'object' && res.success === false) {
        alert(res.error || 'Failed to delete order from database.');
      } else {
        setDeletingId(null);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const hasTelemetry = (orderId: string): boolean => {
    if (!orderId) return false;
    return safeMonitors.some(m => {
      if (!m || m.orderId?.toLowerCase() !== orderId.toLowerCase()) return false;
      if (Array.isArray(m.locations)) return m.locations.length > 0;
      if (typeof m.locations === 'string') {
        try {
          const parsed = JSON.parse(m.locations);
          return Array.isArray(parsed) && parsed.length > 0;
        } catch {
          return false;
        }
      }
      return false;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Shipments &amp; Consignments</h2>
            {!canCreate && (
              <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono font-medium flex items-center gap-1 border border-slate-200">
                <Lock className="w-3 h-3 text-slate-400" />
                View-Only ({role})
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Centralized registry for orders_logistics ({orders.length} total consignments). {canCreate ? 'Administrator privileges allow full create, edit, and deletion.' : 'Non-admin roles possess comprehensive read-only inspection access.'}
          </p>
        </div>

        {canCreate && (
          <button
            onClick={handleOpenCreate}
            className="btn-primary-animated flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Shipment</span>
          </button>
        )}
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Order ID, recipient name, address, bike ID..."
            className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-900"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span>Priority:</span>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs focus:outline-none cursor-pointer"
            >
              <option value="all">All Priorities</option>
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span>Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs focus:outline-none cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="delivered">Delivered</option>
              <option value="in_transit">In Transit</option>
              <option value="delayed">Delayed / Detour</option>
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 uppercase font-semibold text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">OrderID</th>
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Pickup → Dropoff</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Delivery Window</th>
                <th className="py-3 px-4">Allocated Bike</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    No shipment records found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const telemetryAvailable = hasTelemetry(order.OrderID);
                  return (
                    <tr key={order.OrderID} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {order.OrderID}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        <div>{order.DeliverToRecipientName || order.recipientName || 'Unassigned'}</div>
                        <div className="text-[10px] text-slate-400">{order.company_name_receiving || 'Client Consignee'}</div>
                      </td>
                      <td className="py-3 px-4 max-w-[220px]">
                        <div className="truncate text-slate-600 font-medium" title={order.DropOffLocation}>
                          {order.DropOffLocation}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate" title={order.PickUpLocation}>
                          from {order.PickUpLocation}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[11px] font-semibold ${
                            order.Priority === 'Urgent' || order.Priority === 'High'
                              ? 'text-rose-600'
                              : order.Priority === 'Medium'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {order.Priority}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 text-[11px]">
                        {order.DeliveryTimeWindow || 'Scheduled'}
                      </td>
                      <td className="py-3 px-4 font-mono text-blue-700 font-medium">
                        {order.AllocatedBikeID || <span className="text-slate-400">Unassigned</span>}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={order.isDelivered ? 'Delivered' : order.failureReason ? 'Delayed' : 'In Transit'} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* 1. View Details: Always available to ALL roles */}
                          <button
                            onClick={() => setViewingOrder(order)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                            title="View Full Consignment Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {/* 2. Track on Map: Enabled only if genuine telemetry exists in monitors_logistics */}
                          {onTrackOrder && (
                            <button
                              onClick={() => telemetryAvailable && onTrackOrder(order.OrderID)}
                              disabled={!telemetryAvailable}
                              className={`p-1.5 rounded transition-colors ${
                                telemetryAvailable
                                  ? 'text-blue-600 hover:bg-blue-50 cursor-pointer'
                                  : 'text-slate-300 cursor-not-allowed opacity-60'
                              }`}
                              title={
                                telemetryAvailable
                                  ? 'Track live GPS telemetry on map'
                                  : 'No telemetry available for this shipment'
                              }
                            >
                              <Navigation className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* 3. Edit: Admin only */}
                          {canEdit && (
                            <button
                              onClick={() => handleOpenEdit(order)}
                              className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded transition-colors cursor-pointer"
                              title="Edit Record (Admin Only)"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* 4. Delete: Admin only */}
                          {canDelete && (
                            <button
                              onClick={() => setDeletingId(order.OrderID)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                              title="Delete Record (Admin Only)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* READ-ONLY VIEW DETAILS MODAL (Available to All Roles) */}
      {viewingOrder && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900 text-base font-mono">
                      {viewingOrder.OrderID}
                    </h3>
                    <StatusBadge status={viewingOrder.isDelivered ? 'Delivered' : viewingOrder.failureReason ? 'Delayed' : 'In Transit'} />
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Consignment Specification &amp; Manifest Verification
                  </div>
                </div>
              </div>
              <button
                onClick={() => setViewingOrder(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* Section 1: Parties */}
              <div className="bg-slate-50/70 p-3.5 rounded-lg border border-slate-200/80 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">
                    Recipient Information
                  </div>
                  <div className="font-bold text-slate-900 text-sm">
                    {viewingOrder.DeliverToRecipientName || viewingOrder.recipientName || 'Not specified'}
                  </div>
                  <div className="text-slate-500 text-[11px]">
                    Company: {viewingOrder.company_name_receiving || 'Client Consignee'}
                  </div>
                  {viewingOrder.signature && (
                    <div className="mt-2 text-[10px] text-emerald-700 font-mono flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 w-fit">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>Signed: {viewingOrder.signature}</span>
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">
                    Sender Information
                  </div>
                  <div className="font-bold text-slate-900 text-sm">
                    {viewingOrder.company_name_sender || 'LogiHub Central Logistics'}
                  </div>
                  <div className="text-slate-500 text-[11px]">
                    Priority Tier: <span className="font-semibold text-slate-800">{viewingOrder.Priority}</span>
                  </div>
                  <div className="text-slate-500 text-[11px]">
                    Delivery Window: <span className="font-mono text-slate-800">{viewingOrder.DeliveryTimeWindow}</span>
                  </div>
                </div>
              </div>

              {/* Section 2: Locations & Routing */}
              <div className="space-y-2">
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Routing &amp; Dispatch Path
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 bg-white border border-slate-200 rounded-lg">
                    <div className="flex items-center gap-1.5 text-slate-500 font-medium mb-1">
                      <MapPin className="w-3.5 h-3.5 text-blue-600" />
                      <span>Origin / Pickup</span>
                    </div>
                    <div className="text-slate-800 font-medium">{viewingOrder.PickUpLocation}</div>
                  </div>

                  <div className="p-3 bg-white border border-slate-200 rounded-lg">
                    <div className="flex items-center gap-1.5 text-slate-500 font-medium mb-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Destination / Drop-off</span>
                    </div>
                    <div className="text-slate-800 font-medium">{viewingOrder.DropOffLocation}</div>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-600 flex flex-wrap gap-4">
                  <div>
                    <span className="text-slate-400">Assigned E-Bike:</span>{' '}
                    <span className="font-mono font-bold text-blue-700">{viewingOrder.AllocatedBikeID || 'None'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Road Corridor:</span>{' '}
                    <span className="font-medium text-slate-800">{viewingOrder.roadName || 'Standard urban corridor'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Transit Path:</span>{' '}
                    <span className="font-medium text-slate-800">{viewingOrder.ChosenDeliveryPath || 'Direct navigation'}</span>
                  </div>
                </div>
              </div>

              {/* Section 3: Package Specs & Financials */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-center">
                  <div className="text-[10px] text-slate-400 font-medium">Packages</div>
                  <div className="text-sm font-bold text-slate-800 font-mono mt-0.5">
                    {viewingOrder.NumberofPackages || 1}
                  </div>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-center">
                  <div className="text-[10px] text-slate-400 font-medium">Weight</div>
                  <div className="text-sm font-bold text-slate-800 font-mono mt-0.5">
                    {viewingOrder.Weight_kg || 0} kg
                  </div>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-center">
                  <div className="text-[10px] text-slate-400 font-medium">Cash on Delivery</div>
                  <div className="text-sm font-bold text-slate-800 font-mono mt-0.5">
                    €{Number(viewingOrder.Contrassegno || 0).toFixed(2)}
                  </div>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-center">
                  <div className="text-[10px] text-slate-400 font-medium">Operation Cost</div>
                  <div className="text-sm font-bold text-slate-800 font-mono mt-0.5">
                    €{Number(viewingOrder.cost_operation_incoming || 0).toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Section 4: Operational Notes & Status */}
              <div className="space-y-2">
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Operational Notes &amp; Exception Log
                </div>
                <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-1.5">
                  <div className="text-slate-700">
                    <span className="font-semibold text-slate-900">Notes:</span>{' '}
                    {viewingOrder.Notes || <span className="text-slate-400 italic">No operational notes recorded.</span>}
                  </div>
                  {viewingOrder.failureReason && (
                    <div className="text-rose-600 bg-rose-50 p-2 rounded border border-rose-200 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">Exception:</span> {viewingOrder.failureReason}
                        {viewingOrder.rescheduledDate && (
                          <div className="text-[10px] text-rose-500 mt-0.5">
                            Rescheduled for: {new Date(viewingOrder.rescheduledDate).toLocaleString()}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {viewingOrder.isDelivered && viewingOrder.Delivered_at && (
                    <div className="text-emerald-700 bg-emerald-50 p-2 rounded border border-emerald-200 text-[11px]">
                      Confirmed delivery at: {new Date(viewingOrder.Delivered_at).toLocaleString()}
                    </div>
                  )}
                </div>
              </div>

              {/* Timestamps */}
              <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1">
                <span>Created: {viewingOrder.createdAt ? new Date(viewingOrder.createdAt).toLocaleString() : 'N/A'}</span>
                <span>Updated: {viewingOrder.updatedAt ? new Date(viewingOrder.updatedAt).toLocaleString() : 'N/A'}</span>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                {hasTelemetry(viewingOrder.OrderID) ? (
                  <span className="text-[11px] text-blue-600 font-medium flex items-center gap-1">
                    <Navigation className="w-3 h-3" />
                    Live telemetry stream available
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    No GPS telemetry stream in monitors_logistics
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {onTrackOrder && hasTelemetry(viewingOrder.OrderID) && (
                  <button
                    onClick={() => {
                      const id = viewingOrder.OrderID;
                      setViewingOrder(null);
                      onTrackOrder(id);
                    }}
                    className="btn-primary-animated px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Track on Map</span>
                  </button>
                )}
                <button
                  onClick={() => setViewingOrder(null)}
                  className="px-3.5 py-1.5 text-xs text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg font-medium cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin Create/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full border border-slate-200 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-base">
                {editingOrder ? `Edit Shipment: ${editingOrder.OrderID}` : 'Create New Logistics Order'}
              </h3>
              <button
                disabled={isSubmitting}
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Error Banner */}
            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    Order ID <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    disabled={isSubmitting}
                    value={formData.OrderID}
                    onChange={(e) => setFormData({ ...formData, OrderID: e.target.value })}
                    placeholder="e.g. ORD-2024-108"
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono focus:ring-1 focus:ring-blue-500 disabled:opacity-60"
                  />
                  <span className="text-[10px] text-slate-400">Must be unique across all orders</span>
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    Recipient Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    disabled={isSubmitting}
                    value={formData.DeliverToRecipientName}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        DeliverToRecipientName: e.target.value,
                        recipientName: e.target.value
                      })
                    }
                    placeholder="e.g. Mario Rossi"
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 focus:ring-1 focus:ring-blue-500 disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Senders & Receivers Company Info */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    Receiving Client / Company
                  </label>
                  <input
                    type="text"
                    disabled={isSubmitting}
                    value={formData.company_name_receiving || ''}
                    onChange={(e) => setFormData({ ...formData, company_name_receiving: e.target.value })}
                    placeholder="e.g. TechStore Milano"
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    Sender Entity / Hub
                  </label>
                  <input
                    type="text"
                    disabled={isSubmitting}
                    value={formData.company_name_sender || ''}
                    onChange={(e) => setFormData({ ...formData, company_name_sender: e.target.value })}
                    placeholder="e.g. LogiHub Central Depot"
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-medium mb-1">
                  Pickup Location <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={isSubmitting}
                  value={formData.PickUpLocation}
                  onChange={(e) => setFormData({ ...formData, PickUpLocation: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-medium mb-1">
                  Drop-off Location <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={isSubmitting}
                  value={formData.DropOffLocation}
                  onChange={(e) => setFormData({ ...formData, DropOffLocation: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Priority</label>
                  <select
                    disabled={isSubmitting}
                    value={formData.Priority}
                    onChange={(e) => setFormData({ ...formData, Priority: e.target.value as any })}
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 disabled:opacity-60"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Delivery Time Window</label>
                  <input
                    type="text"
                    disabled={isSubmitting}
                    value={formData.DeliveryTimeWindow}
                    onChange={(e) => setFormData({ ...formData, DeliveryTimeWindow: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Allocated Bike ID</label>
                  <input
                    type="text"
                    disabled={isSubmitting}
                    value={formData.AllocatedBikeID}
                    onChange={(e) => setFormData({ ...formData, AllocatedBikeID: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Number of Packages</label>
                  <input
                    type="number"
                    min="1"
                    disabled={isSubmitting}
                    value={formData.NumberofPackages}
                    onChange={(e) => setFormData({ ...formData, NumberofPackages: parseInt(e.target.value) || 1 })}
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Weight (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    disabled={isSubmitting}
                    value={formData.Weight_kg}
                    onChange={(e) => setFormData({ ...formData, Weight_kg: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Notes Field */}
              <div>
                <label className="block text-slate-600 font-medium mb-1">Consignment Notes</label>
                <textarea
                  rows={2}
                  disabled={isSubmitting}
                  value={formData.Notes || ''}
                  onChange={(e) => setFormData({ ...formData, Notes: e.target.value })}
                  placeholder="Special courier instructions, intercom code, temperature handling..."
                  className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 focus:ring-1 focus:ring-blue-500 disabled:opacity-60"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isDeliveredCheck"
                  disabled={isSubmitting}
                  checked={formData.isDelivered}
                  onChange={(e) => setFormData({ ...formData, isDelivered: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600 cursor-pointer disabled:opacity-60"
                />
                <label htmlFor="isDeliveredCheck" className="text-slate-700 font-medium cursor-pointer">
                  Mark as Completed / Delivered
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg font-medium cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary-animated px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-semibold shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      <span>{editingOrder ? 'Updating...' : 'Creating...'}</span>
                    </>
                  ) : (
                    <span>{editingOrder ? 'Update Record' : 'Create Shipment'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Delete Confirmation Dialog */}
      {deletingId && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="font-bold text-slate-900 text-base">Confirm Deletion</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to delete shipment <span className="font-mono font-bold text-slate-900">{deletingId}</span>? This will also remove associated telemetry records in monitors_logistics via cascade.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                disabled={isDeleting}
                onClick={() => setDeletingId(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg font-medium cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                disabled={isDeleting}
                onClick={confirmDelete}
                className="px-3.5 py-1.5 text-xs text-white bg-rose-600 hover:bg-rose-700 rounded-lg font-semibold shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-70"
              >
                {isDeleting ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete Record</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
