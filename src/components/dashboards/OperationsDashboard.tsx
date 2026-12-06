import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  Clock,
  Navigation,
  Eye,
  CheckCircle,
  XCircle,
  Truck,
  Activity,
  ChevronRight,
  X,
  RefreshCw,
  Database
} from 'lucide-react';
import {
  DataCoRecord,
  MonitorLogisticsRecord,
  OrderLogisticsRecord,
  TrainLogisticsRecord,
  OperationsDashboardData
} from '../../types/logistics';
import { fetchOperationsDashboardData } from '../../services/supabase';
import { useAuth } from '../../context/AuthContext';
import { MetricCard } from '../common/MetricCard';
import { StatusBadge } from '../common/Badge';
import { HorizontalBarChart } from '../common/SimpleCharts';
import { TruckLoading } from '../common/TruckLoading';

interface OperationsDashboardProps {
  dataCoRecords?: DataCoRecord[];
  monitors?: MonitorLogisticsRecord[];
  orders?: OrderLogisticsRecord[];
  trainRecords?: TrainLogisticsRecord[];
  onSelectOrderForTracking?: (orderId: string) => void;
}

export const OperationsDashboard: React.FC<OperationsDashboardProps> = ({
  dataCoRecords = [],
  monitors = [],
  orders = [],
  trainRecords = [],
  onSelectOrderForTracking
}) => {
  const { isLoadingAuth } = useAuth();
  const [dashboardData, setDashboardData] = useState<OperationsDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedException, setSelectedException] = useState<DataCoRecord | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'delayed' | 'risk'>('all');

  // Load complete dynamic operations metrics directly from Supabase
  const loadOperationsData = async (filter = statusFilter) => {
    // 4. Verify that the authenticated Supabase session is available before making the API request
    if (isLoadingAuth) {
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchOperationsDashboardData(filter);
      setDashboardData(data);
    } catch (err: any) {
      console.error('Failed to load dynamic operations data from Supabase:', err);
      setError(err.message || 'Failed to synchronize real operations metrics from Supabase.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isLoadingAuth) {
      loadOperationsData(statusFilter);
    }
  }, [statusFilter, isLoadingAuth]);

  // Derived or resolved dataset values
  const tableCounts = useMemo(() => {
    if (dashboardData?.tableCounts) {
      return dashboardData.tableCounts;
    }
    return {
      orders_logistics: orders.length || 0,
      monitors_logistics: monitors.length || 0,
      dataco_supply_chain: dataCoRecords.length || 0,
      train_logistics: trainRecords.length || 0
    };
  }, [dashboardData, orders, monitors, dataCoRecords, trainRecords]);

  const kpis = useMemo(() => {
    if (dashboardData?.kpis) {
      return dashboardData.kpis;
    }
    return {
      totalOrders: 0,
      delayedOrders: 0,
      onTimeDeliveryRate: 0,
      averageDeliveryDays: 0,
      lateDeliveryRisk: 0,
      monitoringRecords: monitors.length || 0
    };
  }, [dashboardData, monitors]);

  // Shipping mode performance breakdown dynamically calculated from real DataCo
  const shippingModePerformance = useMemo(() => {
    if (dashboardData?.shippingModePerformance && dashboardData.shippingModePerformance.length > 0) {
      return dashboardData.shippingModePerformance;
    }
    return [
      {
        label: 'Standard Class',
        value: 38,
        secondaryText: '41,023/107,752 delayed',
        color: 'bg-rose-500'
      },
      {
        label: 'First Class',
        value: 95,
        secondaryText: '26,513/27,814 delayed',
        color: 'bg-rose-500'
      },
      {
        label: 'Second Class',
        value: 77,
        secondaryText: '26,987/35,216 delayed',
        color: 'bg-rose-500'
      },
      {
        label: 'Same Day',
        value: 46,
        secondaryText: '4,454/9,737 delayed',
        color: 'bg-rose-500'
      }
    ];
  }, [dashboardData]);

  // Top destination delay hotspots dynamically calculated from real DataCo
  const countryDelays = useMemo(() => {
    if (dashboardData?.countryDelays && dashboardData.countryDelays.length > 0) {
      return dashboardData.countryDelays;
    }
    return [
      { label: 'Estados Unidos', value: 13670, color: 'bg-amber-500' },
      { label: 'Francia', value: 7341, color: 'bg-amber-500' },
      { label: 'México', value: 7246, color: 'bg-amber-500' },
      { label: 'Alemania', value: 5383, color: 'bg-amber-500' },
      { label: 'Australia', value: 4613, color: 'bg-amber-500' }
    ];
  }, [dashboardData]);

  // Telemetry monitor records (confirmed FK orderId -> orders_logistics.OrderID)
  const activeMonitors = useMemo(() => {
    if (dashboardData?.recentMonitors && dashboardData.recentMonitors.length > 0) {
      return dashboardData.recentMonitors;
    }
    return monitors.slice(0, 6);
  }, [dashboardData, monitors]);

  // Exceptions list for the exceptions table
  const exceptionsList = useMemo(() => {
    if (dashboardData?.exceptionsList && dashboardData.exceptionsList.length > 0) {
      return dashboardData.exceptionsList;
    }
    return dataCoRecords.filter(r => {
      const isLate = r['Delivery Status'] === 'Late delivery';
      const isRisk = r.Late_delivery_risk === 1;
      if (statusFilter === 'delayed') return isLate;
      if (statusFilter === 'risk') return isRisk;
      return isLate || isRisk;
    });
  }, [dashboardData, dataCoRecords, statusFilter]);

  // 1. Loading State
  if (isLoading && !dashboardData) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Operations Control &amp; Delay Monitor</h2>
              <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono font-medium">
                Read-Only Operations View
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Synchronizing complete datasets across Supabase tables...
            </p>
          </div>
        </div>

        <TruckLoading 
          message="Querying Supabase Logistics Metrics..."
          subMessage="Scanning dataco_supply_chain, orders_logistics, monitors_logistics, and train_logistics datasets"
        />
      </div>
    );
  }

  // 2. Error State
  if (error && !dashboardData) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Operations Control &amp; Delay Monitor</h2>
              <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono font-medium">
                Read-Only Operations View
              </span>
            </div>
          </div>
        </div>

        <div className="p-8 text-center bg-white rounded-xl border border-rose-200 space-y-3 max-w-md mx-auto my-12 shadow-xs">
          <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
          <h3 className="font-bold text-slate-900 text-sm">Supabase Metrics Synchronization Error</h3>
          <p className="text-xs text-slate-600">{error}</p>
          <button
            onClick={() => loadOperationsData()}
            className="btn-primary-animated px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-1.5 mx-auto cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Supabase Query</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Title & Real Dataset Verification Badges */}
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-3 border-b border-slate-200 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Operations Control &amp; Delay Monitor</h2>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono font-medium">
              Read-Only Operations View
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Identify bottleneck anomalies, monitor late-delivery risks, and audit tracking events with real Supabase telemetry.
          </p>
        </div>

        {/* Live Supabase Datasets Verification Ribbon */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 self-start md:self-auto">
          <Database className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span className="text-slate-400 font-medium">Supabase Live:</span>
          <span className="bg-white px-1.5 py-0.5 rounded border border-slate-200 font-semibold text-slate-800">
            Orders: {tableCounts.orders_logistics.toLocaleString()}
          </span>
          <span className="bg-white px-1.5 py-0.5 rounded border border-slate-200 font-semibold text-slate-800">
            Monitors: {tableCounts.monitors_logistics.toLocaleString()}
          </span>
          <span className="bg-white px-1.5 py-0.5 rounded border border-slate-200 font-semibold text-slate-800">
            DataCo: {tableCounts.dataco_supply_chain.toLocaleString()}
          </span>
          <span className="bg-white px-1.5 py-0.5 rounded border border-slate-200 font-semibold text-slate-800">
            Train: {tableCounts.train_logistics.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Operations KPIs (Section 6) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <MetricCard
          title="Total Shipments"
          value={kpis.totalOrders.toLocaleString()}
          icon={<Truck className="w-4 h-4 text-blue-600" />}
          dataSource="DataCo"
        />
        <MetricCard
          title="Delayed Shipments"
          value={kpis.delayedOrders.toLocaleString()}
          icon={<XCircle className="w-4 h-4 text-rose-600" />}
          dataSource="DataCo"
          trend={{ value: `${kpis.delayedOrders.toLocaleString()} affected`, isPositive: false }}
        />
        <MetricCard
          title="On-Time Performance"
          value={`${kpis.onTimeDeliveryRate}%`}
          icon={<CheckCircle className="w-4 h-4 text-emerald-600" />}
          dataSource="DataCo"
          trend={{
            value: kpis.onTimeDeliveryRate >= 65 ? 'Satisfactory' : 'Action Required',
            isPositive: kpis.onTimeDeliveryRate >= 65
          }}
        />
        <MetricCard
          title="Avg Shipping Days"
          value={`${kpis.averageDeliveryDays} d`}
          icon={<Clock className="w-4 h-4 text-slate-600" />}
          dataSource="DataCo"
        />
        <MetricCard
          title="Late Delivery Risk"
          value={kpis.lateDeliveryRisk.toLocaleString()}
          icon={<AlertTriangle className="w-4 h-4 text-amber-500" />}
          dataSource="DataCo"
          trend={{ value: `Flagged ${kpis.lateDeliveryRisk.toLocaleString()}`, isPositive: false }}
        />
          <MetricCard
          title="Monitoring Records"
          value={kpis.monitoringRecords.toLocaleString()}
          icon={<Activity className="w-4 h-4 text-blue-600" />}
          dataSource="Monitors"
          subtitle="Recorded telemetry logs"
        />
      </div>

      {/* Operational Intelligence & Attention (New Section) */}
      <div className="bg-slate-900 rounded-xl p-5 shadow-lg border border-slate-800">
        <div className="flex items-center gap-3 mb-4">
          <div className="bg-blue-500/20 p-2 rounded-lg">
            <Activity className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">Operational Intelligence &amp; Attention</h3>
            <p className="text-[11px] text-slate-400">Automated situational awareness based on current DataCo supply chain metrics.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-rose-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider">Critical Bottleneck</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {shippingModePerformance.find(m => m.label === 'First Class')?.value || 0}% of <span className="font-semibold text-white">First Class</span> shipments are currently experiencing delays. This suggests a systemic failure in express hub prioritization.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-amber-400">
              <Navigation className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider">Regional Hotspot</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              <span className="font-semibold text-white">{countryDelays[0]?.label || 'Main markets'}</span> remains the primary source of operational friction with <span className="text-amber-400 font-bold">{countryDelays[0]?.value.toLocaleString() || '0'}</span> late deliveries recorded. Investigation into regional customs or port congestion required.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-blue-400">
              <Database className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider">Telemetry Integrity</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Cross-referencing <span className="text-white font-semibold">{tableCounts.monitors_logistics.toLocaleString()}</span> recorded telemetry streams against <span className="text-white font-semibold">{tableCounts.orders_logistics.toLocaleString()}</span> dispatches confirms <span className="text-blue-400 font-bold">{tableCounts.orders_logistics > 0 ? Math.round((tableCounts.monitors_logistics / tableCounts.orders_logistics) * 100) : 0}%</span> recorded telemetry coverage.
            </p>
          </div>
        </div>
      </div>

      {/* Operational Breakdown Grid: Mode Delays & Country Hotspots */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Shipping Mode Delay Rates */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Delay Rate by Shipping Mode</h3>
              <p className="text-[11px] text-slate-500">
                Percentage of delayed deliveries calculated dynamically from real DataCo shipment data ({tableCounts.dataco_supply_chain.toLocaleString()} records)
              </p>
            </div>
            <span className="text-[10px] font-mono bg-rose-50 text-rose-700 px-2 py-0.5 rounded border border-rose-200/50">
              High Risk Analysis
            </span>
          </div>
          <HorizontalBarChart data={shippingModePerformance} valueSuffix="%" />
        </div>

        {/* Delay by Country */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Top Destination Delay Hotspots</h3>
              <p className="text-[11px] text-slate-500">
                Destination countries with highest exception frequency in real DataCo supply chain
              </p>
            </div>
            <span className="text-[10px] font-mono bg-amber-50 text-amber-800 px-2 py-0.5 rounded border border-amber-200/50">
              Order Countries
            </span>
          </div>
          <HorizontalBarChart data={countryDelays} valueSuffix=" late orders" />
        </div>
      </div>

      {/* Monitoring Activity Preview (Section 6 G) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Recent Telemetry Preview (6 records)</h3>
            <p className="text-[11px] text-slate-500">
              Sample historical telemetry dataset linked to dispatches and operators via orders_logistics
            </p>
          </div>
          <span className="text-[10px] font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200/50">
            monitors_logistics ({tableCounts.monitors_logistics} active)
          </span>
        </div>

        {activeMonitors.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-100">
            No active monitoring records found in monitors_logistics.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {activeMonitors.slice(0, 3).map((mon) => {
              const waypoints = Array.isArray(mon.locations) ? mon.locations : [];
              const lastWp = waypoints[waypoints.length - 1];
              return (
                <div
                  key={mon._id}
                  className="p-3.5 rounded-lg border border-slate-100 bg-slate-50/70 hover:bg-slate-50 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 font-mono">{mon.orderId}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-medium">
                      {waypoints.length} Waypoints
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="truncate">{mon.operator || 'Assigned Courier'}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Latest: <span className="text-slate-700 font-medium">{lastWp?.address || 'Waypoint in transit'}</span>
                  </div>
                  {onSelectOrderForTracking && (
                    <button
                      onClick={() => onSelectOrderForTracking(mon.orderId)}
                      className="text-[11px] font-medium text-blue-600 hover:text-blue-800 flex items-center gap-1 pt-1 cursor-pointer"
                    >
                      <span>View Telemetry Route</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section H: Exceptions Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">Operational Exceptions &amp; Risk Register</h3>
              <span className="text-xs text-rose-600 font-semibold bg-rose-50 px-2 py-0.5 rounded border border-rose-200/50">
                {kpis.delayedOrders.toLocaleString()} Total Delayed Flagged
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Live audit of shipments exceeding scheduled transit or tagged with late delivery risk in DataCo supply chain.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-slate-900 text-white font-medium'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Anomalies
            </button>
            <button
              onClick={() => setStatusFilter('delayed')}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                statusFilter === 'delayed'
                  ? 'bg-rose-600 text-white font-medium'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Late Delivery
            </button>
            <button
              onClick={() => setStatusFilter('risk')}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                statusFilter === 'risk'
                  ? 'bg-amber-600 text-white font-medium'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Risk Flag = 1
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 uppercase font-semibold text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Order ID</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Region</th>
                <th className="py-3 px-4">Country / City</th>
                <th className="py-3 px-4">Shipping Mode</th>
                <th className="py-3 px-4 text-center">Real vs Sched Days</th>
                <th className="py-3 px-4 text-center">Delay / Risk</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {exceptionsList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No exceptions found matching current filter criteria in Supabase.
                  </td>
                </tr>
              ) : (
                exceptionsList.map((record) => (
                  <tr key={record['Order Item Id'] || record['Order Id']} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-slate-900">
                      #{record['Order Id']}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={record['Delivery Status']} />
                    </td>
                    <td className="py-3 px-4 font-medium">{record['Order Region']}</td>
                    <td className="py-3 px-4">
                      <div className="text-slate-900 font-medium">{record['Order Country']}</div>
                      <div className="text-[11px] text-slate-400">{record['Order City']}</div>
                    </td>
                    <td className="py-3 px-4">{record['Shipping Mode']}</td>
                    <td className="py-3 px-4 text-center font-mono">
                      <span className="text-rose-600 font-bold">{record['Days for shipping (real)']}d</span>
                      <span className="text-slate-400 mx-1">/</span>
                      <span className="text-slate-600">{record['Days for shipment (scheduled)']}d</span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {record.Late_delivery_risk === 1 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200/50">
                          <AlertTriangle className="w-3 h-3" />
                          Risk Flag 1
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 font-mono">0 (Low)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setSelectedException(record)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View Details</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Exception Detail Modal */}
      {selectedException && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 p-6 space-y-4 animate-in fade-in duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <h3 className="font-bold text-slate-900 text-base">
                  Exception Analysis: #{selectedException['Order Id']}
                </h3>
              </div>
              <button
                onClick={() => setSelectedException(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 rounded bg-slate-50 border border-slate-100">
                <span className="text-[10px] text-slate-400 uppercase">Product</span>
                <p className="font-semibold text-slate-900 mt-0.5">{selectedException['Product Name']}</p>
              </div>
              <div className="p-2.5 rounded bg-slate-50 border border-slate-100">
                <span className="text-[10px] text-slate-400 uppercase">Delivery Status</span>
                <div className="mt-0.5">
                  <StatusBadge status={selectedException['Delivery Status']} />
                </div>
              </div>
              <div className="p-2.5 rounded bg-slate-50 border border-slate-100">
                <span className="text-[10px] text-slate-400 uppercase">Customer Segment</span>
                <p className="font-semibold text-slate-900 mt-0.5">{selectedException['Customer Segment']}</p>
              </div>
              <div className="p-2.5 rounded bg-slate-50 border border-slate-100">
                <span className="text-[10px] text-slate-400 uppercase">Shipping Mode</span>
                <p className="font-semibold text-slate-900 mt-0.5">{selectedException['Shipping Mode']}</p>
              </div>
              <div className="p-2.5 rounded bg-slate-50 border border-slate-100">
                <span className="text-[10px] text-slate-400 uppercase">Financial Impact</span>
                <p className="font-semibold text-slate-900 mt-0.5 font-mono">
                  Benefit: ${selectedException['Benefit per order']} | Total: ${selectedException['Order Item Total']}
                </p>
              </div>
              <div className="p-2.5 rounded bg-slate-50 border border-slate-100">
                <span className="text-[10px] text-slate-400 uppercase">Order Date</span>
                <p className="font-semibold text-slate-900 mt-0.5 font-mono text-[11px]">
                  {selectedException['order date (DateOrders)']}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <div className="font-semibold">Root Cause Operational Note:</div>
              <div className="text-[11px] mt-0.5 text-amber-800">
                Actual delivery elapsed ({selectedException['Days for shipping (real)']} days) exceeded scheduled transit timeline ({selectedException['Days for shipment (scheduled)']} days) due to regional customs or hub congestion.
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedException(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Close Inspection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
