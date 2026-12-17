import React, { useState, useEffect } from 'react';
import {
  Navigation,
  MapPin,
  Clock,
  User,
  Compass,
  Layers,
  AlertTriangle,
  Package,
  Truck,
  CheckCircle2,
  Building2,
  RefreshCw,
  Search
} from 'lucide-react';
import { MonitorLogisticsRecord, OrderLogisticsRecord, LocationWaypoint } from '../../types/logistics';
import { DEPOT_LOCATIONS, DepotLocation } from '../../services/datasetData';
import { fetchAllOrders, fetchAllMonitors } from '../../services/supabase';
import { RealGeographicalMap } from '../common/RealGeographicalMap';
import { ShipmentTrackingTimeline } from '../common/ShipmentTrackingTimeline';
import { extractValidLocations } from '../../utils/coordinateParser';
import { TruckLoading } from '../common/TruckLoading';

interface TrackingViewProps {
  orders?: OrderLogisticsRecord[];
  monitors: MonitorLogisticsRecord[];
  initialSelectedId?: string;
}

export const TrackingView: React.FC<TrackingViewProps> = ({
  orders = [],
  monitors = [],
  initialSelectedId
}) => {
  // Synchronized state with automatic full-dataset population from public.orders_logistics
  const [internalOrders, setInternalOrders] = useState<OrderLogisticsRecord[]>(orders);
  const [internalMonitors, setInternalMonitors] = useState<MonitorLogisticsRecord[]>(monitors);
  const [isLiveTelemetry, setIsLiveTelemetry] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    if (orders && orders.length > 0) {
      setInternalOrders(orders);
    } else {
      setIsLoading(true);
      fetchAllOrders()
        .then(res => {
          if (res && res.length > 0) setInternalOrders(res);
        })
        .finally(() => setIsLoading(false));
    }
  }, [orders]);

  useEffect(() => {
    if (monitors && monitors.length > 0) {
      setInternalMonitors(monitors);
      setIsLiveTelemetry(true);
    } else {
      setIsLoading(true);
      fetchAllMonitors()
        .then(res => {
          const arr = Array.isArray(res) ? res : ((res as any)?.data || []);
          if (arr.length > 0) {
            setInternalMonitors(arr);
            setIsLiveTelemetry(Boolean((res as any)?.isLive ?? true));
          }
        })
        .finally(() => setIsLoading(false));
    }
  }, [monitors]);

  const ordersList = internalOrders.length > 0 ? internalOrders : orders;
  const monitorsList = internalMonitors.length > 0 ? internalMonitors : monitors;

  // Initialize selected order ID with orders_logistics as primary source
  const [selectedOrderId, setSelectedOrderId] = useState<string>(() => {
    if (initialSelectedId) return initialSelectedId;
    if (orders.length > 0) return orders[0].OrderID;
    if (monitors.length > 0) return monitors[0].orderId;
    return '';
  });
  const [searchTerm, setSearchTerm] = useState<string>(initialSelectedId || '');

  const [activeWaypointIdx, setActiveWaypointIdx] = useState<number | null>(null);

  // Map Layer Toggles
  const [showTrafficLayers, setShowTrafficLayers] = useState<boolean>(false);
  const [showDepotMarkers, setShowDepotMarkers] = useState<boolean>(true);

  // Synchronize when initialSelectedId changes (e.g. user clicked "Track" from Shipments or Dispatcher)
  useEffect(() => {
    if (initialSelectedId) {
      setSelectedOrderId(initialSelectedId);
      setSearchTerm(initialSelectedId);
      setActiveWaypointIdx(null);
    }
  }, [initialSelectedId]);

  const handleShipmentSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = searchTerm.trim().toLowerCase();
    if (!query) return;

    const matchingShipment = ordersList.find(order =>
      order.OrderID?.trim().toLowerCase().includes(query) ||
      (order.DeliverToRecipientName || order.recipientName || '').trim().toLowerCase().includes(query)
    );
    const matchingMonitor = monitorsList.find(monitor =>
      monitor.orderId?.trim().toLowerCase().includes(query)
    );
    const targetOrderId = matchingShipment?.OrderID || matchingMonitor?.orderId || searchTerm.trim();
    setSelectedOrderId(targetOrderId);
    setSearchTerm(targetOrderId);
    setActiveWaypointIdx(null);
  };

  // When ordersList loads asynchronously, auto-select first order if none currently selected
  useEffect(() => {
    if (!selectedOrderId && ordersList.length > 0) {
      setSelectedOrderId(ordersList[0].OrderID);
    }
  }, [selectedOrderId, ordersList]);

  // Existing order ID normalization / matching logic
  const normalizedSelectedId = selectedOrderId.trim().toLowerCase();

  // 1. Determine if the selected order exists in orders_logistics (primary registry)
  const hasOrdersRegistry = ordersList.length > 0;
  const matchingOrder = hasOrdersRegistry
    ? ordersList.find(o => o.OrderID?.trim().toLowerCase() === normalizedSelectedId)
    : null;
  const orderExists = hasOrdersRegistry ? Boolean(matchingOrder) : true;

  // 2. Strict Relationship Lookup: orders_logistics.OrderID = monitors_logistics.orderId
  // Support multiple records for the same orderId (e.g. ORD128 has 2 records)
  const matchingMonitors = monitorsList.filter(
    m => m.orderId?.trim().toLowerCase() === normalizedSelectedId
  );

  // 3. Location and coordinate safety: Combine all waypoints from matching records
  const validLocations = matchingMonitors
    .flatMap(m => extractValidLocations(m.locations))
    .sort((a, b) => {
      const timeA = a.timestamp ? Date.parse(a.timestamp) : Number.NaN;
      const timeB = b.timestamp ? Date.parse(b.timestamp) : Number.NaN;
      // Put samples with valid timestamps in chronological order. Invalid or missing
      // timestamps remain after them and retain their relative order.
      if (!Number.isFinite(timeA)) return Number.isFinite(timeB) ? 1 : 0;
      if (!Number.isFinite(timeB)) return -1;
      return timeA - timeB;
    });

  // The timeline must use the same complete, sorted waypoint history as the map.
  // Choose the most recently updated monitor for row-level metadata such as operator.
  const timelineMonitor = matchingMonitors.length > 0
    ? {
        ...matchingMonitors.reduce((latest, monitor) => {
          const latestUpdatedAt = Date.parse(latest.updatedAt || latest.createdAt || '');
          const monitorUpdatedAt = Date.parse(monitor.updatedAt || monitor.createdAt || '');
          return Number.isFinite(monitorUpdatedAt) && (!Number.isFinite(latestUpdatedAt) || monitorUpdatedAt > latestUpdatedAt)
            ? monitor
            : latest;
        }),
        locations: validLocations
      }
    : null;

  const hasTelemetry = Boolean(matchingMonitors.length > 0 && validLocations.length > 0);
  const latestLocation = hasTelemetry ? validLocations[validLocations.length - 1] : null;
  const isShipmentDelivered = Boolean(matchingOrder?.isDelivered || matchingOrder?.Delivered_at || matchingOrder?.status?.toLowerCase() === 'delivered');
  const selectedWaypoint = activeWaypointIdx === null ? null : validLocations[activeWaypointIdx] || null;
  const latestWaypointStatus = latestLocation?.event === 'delivered'
    ? 'Delivered checkpoint'
    : isShipmentDelivered
    ? 'Shipment delivered'
    : latestLocation?.event
    ? latestLocation.event.replace(/_/g, ' ')
    : 'GPS location recorded';
  const formatTimestamp = (value?: string | null) => {
    if (!value) return 'N/A';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'N/A' : date.toLocaleString();
  };

  if (isLoading && ordersList.length === 0) {
    return (
      <TruckLoading 
        message="Loading Tracking Data..."
        subMessage="Synchronizing GPS telemetry and historical waypoints from monitors_logistics"
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Recorded Telemetry &amp; Route Tracking</h2>
            {/* Telemetry record count badge represents the number of stored records in monitors_logistics */}
            {isLiveTelemetry ? (
              <span className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-mono font-medium border border-blue-200/60">
                monitors_logistics ({monitorsList.length} Stored Records)
              </span>
            ) : (
              <span className="text-[10px] bg-amber-50 text-amber-700 px-2 py-0.5 rounded font-mono font-bold border border-amber-200/60 animate-pulse">
                DEMO / OFFLINE SAMPLE DATA
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Recorded GPS telemetry and historical courier checkpoints.
          </p>
        </div>

        {/* Order Selector: Primary Source is public.orders_logistics */}
        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleShipmentSearch} className="flex items-center gap-1.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchTerm}
                onChange={event => setSearchTerm(event.target.value)}
                placeholder="Search Order ID or recipient..."
                aria-label="Search shipments by Order ID or recipient name"
                className="w-48 sm:w-56 text-xs bg-white border border-slate-200 rounded-lg pl-8 pr-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              className="text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg px-3 py-1.5 transition-colors"
            >
              Search
            </button>
          </form>
          <span className="text-xs text-slate-600 font-medium">Tracking Order:</span>
          <select
            value={selectedOrderId}
            onChange={(e) => {
              setSelectedOrderId(e.target.value);
              setSearchTerm(e.target.value);
              setActiveWaypointIdx(null);
            }}
            className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-1.5 font-mono font-semibold text-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer max-w-xs md:max-w-md truncate"
          >
            {ordersList.map(o => {
              const matchingMons = monitorsList.filter(
                m => m.orderId?.trim().toLowerCase() === o.OrderID?.trim().toLowerCase()
              );
              const validPings = matchingMons.flatMap(m => extractValidLocations(m.locations)).length;
              const telAvailable = Boolean(matchingMons.length > 0 && validPings > 0);

              return (
                <option key={o.OrderID} value={o.OrderID}>
                  {o.OrderID} — {o.DeliverToRecipientName || o.recipientName || 'Consignee'} {telAvailable ? `(${validPings} waypoints · RECORDED DATA)` : '(No Telemetry)'}
                </option>
              );
            })}
            {selectedOrderId && !ordersList.some(o => o.OrderID.toLowerCase() === selectedOrderId.toLowerCase()) && (
              <option value={selectedOrderId}>
                {selectedOrderId} (Order not in registry)
              </option>
            )}
          </select>
        </div>
      </div>

      {/* STATE 1: ORDER NOT FOUND IN REGISTRY */}
      {hasOrdersRegistry && !orderExists && (
        <div className="p-8 text-center bg-white rounded-xl border border-rose-200 space-y-4 max-w-lg mx-auto my-8 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Order not found.</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              The requested shipment ID <span className="font-mono font-bold text-slate-800">"{selectedOrderId}"</span> does not exist in the orders_logistics registry.
            </p>
          </div>
          <div className="pt-2">
            {ordersList.length > 0 && (
              <button
                onClick={() => setSelectedOrderId(ordersList[0].OrderID)}
                className="btn-primary-animated px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer transition-colors"
              >
                Switch to {ordersList[0].OrderID}
              </button>
            )}
          </div>
        </div>
      )}

      {/* STATE 2 & 3: ORDER EXISTS IN orders_logistics */}
      {orderExists && (
        <div className="space-y-6">
          {/* Shipment & Consignment Information Card: Displayed normally for ALL orders */}
          {matchingOrder && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-4 border-b border-slate-100 gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <Package className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Shipment Details: {matchingOrder.OrderID}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Registered in public.orders_logistics
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                    matchingOrder.isDelivered
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}>
                    {matchingOrder.isDelivered ? 'Delivered' : 'In Transit / Pending'}
                  </span>

                  {hasTelemetry ? (
                    <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      TELEMETRY AVAILABLE
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                      NO TELEMETRY RECORDED
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Recipient</span>
                  <span className="font-bold text-slate-900 block mt-0.5">
                    {matchingOrder.DeliverToRecipientName || matchingOrder.recipientName || 'Unassigned'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Assigned Fleet</span>
                  <span className="font-mono font-bold text-blue-700 block mt-0.5">
                    {matchingOrder.AllocatedBikeID || 'Not allocated'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Priority &amp; Window</span>
                  <span className="font-medium text-slate-800 block mt-0.5">
                    {matchingOrder.Priority || 'Standard'} • {matchingOrder.DeliveryTimeWindow || 'Standard window'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Packages &amp; Weight</span>
                  <span className="font-medium text-slate-800 block mt-0.5">
                    {matchingOrder.NumberofPackages ?? 1} pkg(s) • {matchingOrder.Weight_kg ?? 0} kg
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Pickup Location</span>
                  <span className="text-slate-700 block mt-0.5">
                    {matchingOrder.company_name_sender ? `${matchingOrder.company_name_sender} — ` : ''}{matchingOrder.PickUpLocation}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Drop-off Destination</span>
                  <span className="text-slate-700 block mt-0.5">
                    {matchingOrder.company_name_receiving ? `${matchingOrder.company_name_receiving} — ` : ''}{matchingOrder.DropOffLocation}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Four-Stage Shipment Tracking Progress Timeline */}
          {matchingOrder && (
            <ShipmentTrackingTimeline
              order={matchingOrder}
              monitor={timelineMonitor}
            />
          )}

          {/* Main Grid: Telemetry Map & Courier Information */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Real Interactive Geographical Map (Leaflet) */}
            <div className="lg:col-span-2">
              <RealGeographicalMap
                orderId={selectedOrderId}
                waypoints={validLocations}
                hasTelemetry={hasTelemetry}
                selectedWaypointIdx={activeWaypointIdx}
                onSelectWaypoint={(idx) => setActiveWaypointIdx(idx)}
                showDepots={showDepotMarkers}
                onToggleDepots={() => setShowDepotMarkers(prev => !prev)}
                showTraffic={showTrafficLayers}
                onToggleTraffic={() => setShowTrafficLayers(prev => !prev)}
                pickupAddress={matchingOrder?.PickUpLocation}
                dropoffAddress={matchingOrder?.DropOffLocation}
              />
            </div>

            {/* Courier Telemetry Details Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
              <div className="pb-3 border-b border-slate-100">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Assigned Operator</span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {hasTelemetry && matchingMonitors[0]?.operator
                    ? matchingMonitors[0].operator
                    : matchingOrder?.AllocatedBikeID
                    ? `Courier (${matchingOrder.AllocatedBikeID})`
                    : 'Unassigned Operator'}
                </h3>
                <div className="text-xs font-mono text-blue-600 mt-0.5">
                  Order Ref: {selectedOrderId}
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-400 uppercase block">Latest Recorded Checkpoint</span>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {hasTelemetry && latestLocation?.address
                      ? latestLocation.address
                      : hasTelemetry
                      ? latestLocation?.event === 'delivered'
                        ? 'Delivery checkpoint'
                        : isShipmentDelivered
                        ? 'Delivery confirmed'
                        : latestLocation?.event
                        ? latestLocation.event.replace(/_/g, ' ')
                        : 'GPS location recorded'
                      : 'No coordinates recorded'}
                  </p>
                  {latestLocation && (
                    <div className="text-[10px] text-slate-500 mt-0.5 capitalize">
                      {latestWaypointStatus}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-500 font-mono mt-1">
                    {latestLocation ? `${latestLocation.lat.toFixed(4)}, ${latestLocation.lng.toFixed(4)}` : 'N/A'}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 uppercase block">Recorded Events</span>
                    <span className="font-mono font-bold text-slate-900 text-sm">
                      {validLocations.length} Waypoints
                    </span>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 uppercase block">Telemetry Health</span>
                    {hasTelemetry ? (
                      <span className="text-emerald-600 font-semibold text-xs flex items-center gap-1 mt-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        RECORDED TELEMETRY AVAILABLE
                      </span>
                    ) : (
                      <span className="text-slate-400 font-medium text-xs flex items-center gap-1 mt-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                        No Telemetry Recorded
                      </span>
                    )}
                  </div>
                </div>

                {/* Nearest Hub Information derived strictly from authentic DEPOT_LOCATIONS */}
                <div className="p-2.5 rounded-lg bg-indigo-50/60 border border-indigo-100 text-[11px] space-y-1">
                  <div className="text-indigo-900 font-semibold flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Network Dispatch Hubs</span>
                  </div>
                  <div className="text-slate-600">
                    {DEPOT_LOCATIONS.length} operational depots active across the Northern Italy logistics corridor.
                  </div>
                </div>

                <div className="p-2.5 rounded bg-slate-50 border border-slate-100 text-[11px] text-slate-500 space-y-1">
                  <div className="flex justify-between">
                    <span>Monitor Record Created:</span>
                    <span className="font-mono text-slate-700">
                      {formatTimestamp(timelineMonitor?.createdAt)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Monitor Record Updated:</span>
                    <span className="font-mono text-slate-700">
                      {formatTimestamp(timelineMonitor?.updatedAt)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Latest GPS Waypoint:</span>
                    <span className="font-mono text-slate-700">
                      {formatTimestamp(latestLocation?.timestamp)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 text-xs text-blue-900">
            <span className="font-semibold">Selected waypoint: </span>
            {selectedWaypoint && activeWaypointIdx !== null ? (
              <span>
                #{activeWaypointIdx + 1} · {selectedWaypoint.address || selectedWaypoint.event?.replace(/_/g, ' ') || 'GPS sample'} · {selectedWaypoint.lat.toFixed(5)}, {selectedWaypoint.lng.toFixed(5)} · {formatTimestamp(selectedWaypoint.timestamp)}
              </span>
            ) : (
              <span>No waypoint selected. Select a map marker or history row to inspect it.</span>
            )}
          </div>

          {/* Location History Section */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Location History &amp; Checkpoints for {selectedOrderId}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Chronological GPS event stream stored in monitors_logistics.locations
                </p>
              </div>
              <span className="text-[10px] font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded">
                {validLocations.length} Total Events
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 uppercase font-semibold text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Event #</th>
                    <th className="py-3 px-4">Address / Checkpoint</th>
                    <th className="py-3 px-4">GPS Coordinates</th>
                    <th className="py-3 px-4 text-center">Velocity</th>
                    <th className="py-3 px-4">Event Status</th>
                    <th className="py-3 px-4 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {!hasTelemetry ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No telemetry recorded in monitors_logistics for this order. Stored waypoints will appear if courier logs GPS coordinates.
                      </td>
                    </tr>
                  ) : (
                    validLocations.map((loc, idx) => {
                      const isSelected = activeWaypointIdx === idx;
                      const isLatestWaypoint = idx === validLocations.length - 1;
                      const eventStatus = loc.event === 'delivered'
                        ? 'Delivered'
                        : isLatestWaypoint && isShipmentDelivered
                        ? 'Delivery confirmed'
                        : loc.event?.replace(/_/g, ' ') || 'Transit';
                      return (
                        <tr
                          key={idx}
                          onClick={() => setActiveWaypointIdx(idx)}
                          className={`hover:bg-slate-50 transition-colors cursor-pointer ${
                            isSelected ? 'bg-blue-50/60 font-semibold' : ''
                          }`}
                        >
                          <td className="py-3 px-4 font-mono font-medium text-slate-900">
                            #{idx + 1}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {loc.address || 'Urban Checkpoint Node'}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
                          </td>
                          <td className="py-3 px-4 text-center font-mono">
                            {loc.speed_kmh !== undefined ? `${loc.speed_kmh} km/h` : '—'}
                          </td>
                          <td className="py-3 px-4">
                            <span className="uppercase text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                              {eventStatus}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-500">
                            {loc.timestamp ? new Date(loc.timestamp).toLocaleTimeString() : '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
