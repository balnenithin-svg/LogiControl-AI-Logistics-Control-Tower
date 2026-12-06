import React, { useState, useEffect } from 'react';
import {
  Database,
  Layers,
  Table,
  UploadCloud,
  CheckCircle2,
  Copy,
  Download,
  AlertCircle,
  FileCode,
  ShieldCheck,
  RefreshCw,
  Plus,
  Trash2
} from 'lucide-react';
import {
  DataCoRecord,
  OrderLogisticsRecord,
  MonitorLogisticsRecord,
  TrainLogisticsRecord
} from '../../types/logistics';
import {
  SUPABASE_SQL_SCHEMA,
  seedTablesToSupabase,
  getSupabaseCredentials,
  fetchDatasetTableCounts,
  DatasetTableCounts
} from '../../services/supabase';

interface DataManagementViewProps {
  dataCoRecords: DataCoRecord[];
  orders: OrderLogisticsRecord[];
  monitors: MonitorLogisticsRecord[];
  trainRecords: TrainLogisticsRecord[];
  onRefresh?: () => void;
}

export const DataManagementView: React.FC<DataManagementViewProps> = ({
  dataCoRecords,
  orders,
  monitors,
  trainRecords,
  onRefresh
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'dataco' | 'orders' | 'monitors' | 'train' | 'schema'>('overview');
  const [copiedSchema, setCopiedSchema] = useState(false);
  const [seedStatus, setSeedStatus] = useState<{ loading: boolean; message?: string; success?: boolean }>({ loading: false });
  const [counts, setCounts] = useState<DatasetTableCounts | null>(null);
  const [isLoadingCounts, setIsLoadingCounts] = useState<boolean>(true);

  const loadCounts = async () => {
    setIsLoadingCounts(true);
    try {
      const res = await fetchDatasetTableCounts();
      setCounts(res);
    } catch (e) {
      console.error('Failed to load dynamic dataset counts:', e);
    } finally {
      setIsLoadingCounts(false);
    }
  };

  useEffect(() => {
    loadCounts();
  }, []);

  const getDisplayCount = (tableName: 'dataco' | 'orders' | 'monitors' | 'train'): string => {
    if (counts && counts[tableName] !== undefined && counts[tableName] !== null && counts[tableName] > 0) {
      return counts[tableName].toLocaleString();
    }
    return isLoadingCounts ? '...' : '0';
  };

  const { url } = getSupabaseCredentials();

  // Summary for 4 datasets with dynamically retrieved database counts
  const datasetsInfo = [
    {
      id: 'dataco',
      name: 'DataCo Supply Chain',
      tableName: 'dataco_supply_chain',
      rows: getDisplayCount('dataco'),
      columns: 48,
      lastUpdated: 'Live Memory / Supabase Sync',
      status: 'Active · Primary Supply Chain Engine',
      notes: 'Approximately 180,519 rows in full production schema.'
    },
    {
      id: 'orders',
      name: 'Orders Logistics',
      tableName: 'orders_logistics',
      rows: getDisplayCount('orders'),
      columns: 25,
      lastUpdated: 'Real-Time Dispatches',
      status: 'Active · Connected 1-to-many with Monitors',
      notes: 'Approximately 567 rows in target production distribution.'
    },
    {
      id: 'monitors',
      name: 'Monitors Logistics',
      tableName: 'monitors_logistics',
      rows: getDisplayCount('monitors'),
      columns: 6,
      lastUpdated: 'Live GPS Telemetry',
      status: 'Active · Foreign Key orders_logistics.OrderID',
      notes: '532 rows with waypoint arrays linked to orders_logistics.'
    },
    {
      id: 'train',
      name: 'Train Dataset (ML Prediction Baseline)',
      tableName: 'train_logistics',
      rows: getDisplayCount('train'),
      columns: 12,
      lastUpdated: 'Live Supabase Model Pipeline',
      status: 'Active · Trained Random Forest & Decision Tree Pipeline',
      notes: '10,999 rows in training dataset with target Reached.on.Time_Y.N.'
    }
  ];

  const handleCopySchema = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
    setCopiedSchema(true);
    setTimeout(() => setCopiedSchema(false), 2500);
  };

  const handleSeedSupabase = async () => {
    setSeedStatus({ loading: true });
    const res = await seedTablesToSupabase();
    setSeedStatus({ loading: false, message: res.message, success: res.success });
  };

  const downloadJSON = (data: any, filename: string) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-blue-600" />
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Data Management Console</h2>
            <span className="text-[10px] bg-amber-100 text-amber-900 px-2 py-0.5 rounded font-mono font-medium">
              Admin Exclusive Access
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit row counts, inspect DDL database schemas, and sync records to Supabase tables.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {url && (
            <button
              onClick={handleSeedSupabase}
              disabled={seedStatus.loading}
              className="btn-primary-animated flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors disabled:opacity-50"
            >
              <UploadCloud className="w-4 h-4" />
              <span>{seedStatus.loading ? 'Syncing...' : 'Push Tables to Supabase'}</span>
            </button>
          )}

          {onRefresh && (
            <button
              onClick={() => {
                onRefresh();
                loadCounts();
              }}
              className="p-1.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              title="Refresh dataset records and table counts"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingCounts ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {seedStatus.message && (
        <div
          className={`p-3 rounded-lg text-xs flex items-center justify-between ${
            seedStatus.success
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <span>{seedStatus.message}</span>
          <button onClick={() => setSeedStatus({ loading: false })} className="font-bold underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs overflow-x-auto">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
            activeTab === 'overview'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          4 Datasets Overview
        </button>
        <button
          onClick={() => setActiveTab('dataco')}
          className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
            activeTab === 'dataco'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          dataco_supply_chain ({getDisplayCount('dataco')})
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
            activeTab === 'orders'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          orders_logistics ({getDisplayCount('orders')})
        </button>
        <button
          onClick={() => setActiveTab('monitors')}
          className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
            activeTab === 'monitors'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          monitors_logistics ({getDisplayCount('monitors')})
        </button>
        <button
          onClick={() => setActiveTab('train')}
          className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
            activeTab === 'train'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          train_logistics ({getDisplayCount('train')})
        </button>
        <button
          onClick={() => setActiveTab('schema')}
          className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
            activeTab === 'schema'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Supabase DDL &amp; RLS SQL
        </button>
      </div>

      {/* Tab: Overview (Section 12) */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {datasetsInfo.map((ds) => (
              <div
                key={ds.id}
                className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{ds.name}</h3>
                    <div className="text-[11px] font-mono text-blue-600 mt-0.5">
                      table: {ds.tableName}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium">
                    {ds.status.split('·')[0].trim()}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Active Records</span>
                    <span className="font-mono font-bold text-slate-900 text-sm">{ds.rows}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Columns</span>
                    <span className="font-mono font-bold text-slate-900 text-sm">{ds.columns}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Sync Status</span>
                    <span className="text-emerald-600 font-semibold text-[11px]">Dynamic</span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-500">
                  {ds.notes}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    onClick={() => setActiveTab(ds.id as any)}
                    className="text-xs text-blue-600 font-semibold hover:underline"
                  >
                    Inspect Records →
                  </button>
                  <button
                    onClick={() => {
                      if (ds.id === 'dataco') downloadJSON(dataCoRecords, 'dataco_supply_chain.json');
                      if (ds.id === 'orders') downloadJSON(orders, 'orders_logistics.json');
                      if (ds.id === 'monitors') downloadJSON(monitors, 'monitors_logistics.json');
                      if (ds.id === 'train') downloadJSON(trainRecords, 'train_logistics.json');
                    }}
                    className="text-slate-400 hover:text-slate-700 p-1"
                    title="Export JSON"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Relationship Rule Callout */}
          <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200/60 text-xs text-blue-900 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-700" />
              <span>Strict Relational Architecture Verified:</span>
            </div>
            <p className="text-blue-800 text-[11px] leading-relaxed">
              The only confirmed relational join is: <code className="bg-blue-100 px-1 py-0.5 rounded font-mono">orders_logistics.OrderID (1-to-many) → monitors_logistics.orderId</code>.
              DataCo Supply Chain and Train datasets are kept completely isolated to preserve business dataset integrity.
            </p>
          </div>
        </div>
      )}

      {/* Tab: DataCo table inspector */}
      {activeTab === 'dataco' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-900">Table: dataco_supply_chain</span>
              <p className="text-[11px] text-slate-500">
                Total: <span className="font-semibold text-slate-800">{getDisplayCount('dataco')}</span> records in database · Showing {dataCoRecords.length} preview records
              </p>
            </div>
            <button
              onClick={() => downloadJSON(dataCoRecords, 'dataco_supply_chain.json')}
              className="text-xs text-blue-600 font-medium hover:underline flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Records</span>
            </button>
          </div>
          <div className="overflow-x-auto max-h-[460px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] sticky top-0">
                <tr>
                  <th className="py-2.5 px-3">Order Id</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Shipping Mode</th>
                  <th className="py-2.5 px-3">Destination</th>
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-3">Sales</th>
                  <th className="py-2.5 px-3">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-mono text-[11px]">
                {dataCoRecords.map(r => (
                  <tr key={r['Order Id']} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-semibold text-slate-900">#{r['Order Id']}</td>
                    <td className="py-2 px-3">{r['order date (DateOrders)']?.substring(0, 10)}</td>
                    <td className="py-2 px-3 font-sans">{r['Delivery Status']}</td>
                    <td className="py-2 px-3 font-sans">{r['Shipping Mode']}</td>
                    <td className="py-2 px-3 font-sans">{r['Order City']}, {r['Order Country']}</td>
                    <td className="py-2 px-3 font-sans truncate max-w-[150px]">{r['Product Name']}</td>
                    <td className="py-2 px-3">${r.Sales}</td>
                    <td className="py-2 px-3">${r['Order Profit Per Order']}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Orders table inspector */}
      {activeTab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-900">Table: orders_logistics</span>
              <p className="text-[11px] text-slate-500">
                Total: <span className="font-semibold text-slate-800">{getDisplayCount('orders')}</span> records in database · Showing {orders.length} active records
              </p>
            </div>
            <button
              onClick={() => downloadJSON(orders, 'orders_logistics.json')}
              className="text-xs text-blue-600 font-medium hover:underline flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Records</span>
            </button>
          </div>
          <div className="overflow-x-auto max-h-[460px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] sticky top-0">
                <tr>
                  <th className="py-2.5 px-3">OrderID</th>
                  <th className="py-2.5 px-3">Recipient</th>
                  <th className="py-2.5 px-3">Allocated Bike</th>
                  <th className="py-2.5 px-3">Delivery Window</th>
                  <th className="py-2.5 px-3">Pkgs / Wt</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-mono text-[11px]">
                {orders.map(o => (
                  <tr key={o.OrderID} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-semibold text-slate-900">{o.OrderID}</td>
                    <td className="py-2 px-3 font-sans">{o.DeliverToRecipientName}</td>
                    <td className="py-2 px-3 text-blue-700">{o.AllocatedBikeID || 'None'}</td>
                    <td className="py-2 px-3">{o.DeliveryTimeWindow}</td>
                    <td className="py-2 px-3">{o.NumberofPackages} pkgs ({o.Weight_kg}kg)</td>
                    <td className="py-2 px-3 font-sans">{o.isDelivered ? 'Delivered' : 'In Transit'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Monitors table inspector */}
      {activeTab === 'monitors' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-900">Table: monitors_logistics</span>
              <p className="text-[11px] text-slate-500">
                Total: <span className="font-semibold text-slate-800">{getDisplayCount('monitors')}</span> records in database · Showing {monitors.length} active records
              </p>
            </div>
            <button
              onClick={() => downloadJSON(monitors, 'monitors_logistics.json')}
              className="text-xs text-blue-600 font-medium hover:underline flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Records</span>
            </button>
          </div>
          <div className="overflow-x-auto max-h-[460px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] sticky top-0">
                <tr>
                  <th className="py-2.5 px-3">Monitor ID</th>
                  <th className="py-2.5 px-3">Linked Order ID</th>
                  <th className="py-2.5 px-3">Operator</th>
                  <th className="py-2.5 px-3">Recorded Waypoints</th>
                  <th className="py-2.5 px-3">Latest Ping</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-mono text-[11px]">
                {monitors.map(m => (
                  <tr key={m._id} className="hover:bg-slate-50">
                    <td className="py-2 px-3 text-slate-500">{m._id}</td>
                    <td className="py-2 px-3 font-bold text-blue-700">{m.orderId}</td>
                    <td className="py-2 px-3 font-sans">{m.operator}</td>
                    <td className="py-2 px-3">{m.locations.length} coordinates</td>
                    <td className="py-2 px-3">{m.updatedAt ? new Date(m.updatedAt).toLocaleTimeString() : 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Train dataset inspector */}
      {activeTab === 'train' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-900">Table: train_logistics</span>
              <p className="text-[11px] text-slate-500">
                Total: <span className="font-semibold text-slate-800">{getDisplayCount('train')}</span> records in database · Showing {trainRecords.length} sample records
              </p>
            </div>
            <button
              onClick={() => downloadJSON(trainRecords, 'train_logistics.json')}
              className="text-xs text-blue-600 font-medium hover:underline flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Records</span>
            </button>
          </div>
          <div className="overflow-x-auto max-h-[460px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] sticky top-0">
                <tr>
                  <th className="py-2.5 px-3">ID</th>
                  <th className="py-2.5 px-3">Warehouse Block</th>
                  <th className="py-2.5 px-3">Mode</th>
                  <th className="py-2.5 px-3">Care Calls</th>
                  <th className="py-2.5 px-3">Product Cost</th>
                  <th className="py-2.5 px-3">Weight (gms)</th>
                  <th className="py-2.5 px-3">Discount</th>
                  <th className="py-2.5 px-3">Reached On Time (0/1)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-mono text-[11px]">
                {trainRecords.map(t => (
                  <tr key={t.ID} className="hover:bg-slate-50">
                    <td className="py-2 px-3">#{t.ID}</td>
                    <td className="py-2 px-3 font-semibold">Block {t.Warehouse_block}</td>
                    <td className="py-2 px-3 font-sans">{t.Mode_of_Shipment}</td>
                    <td className="py-2 px-3">{t.Customer_care_calls}</td>
                    <td className="py-2 px-3">${t.Cost_of_the_Product}</td>
                    <td className="py-2 px-3">{t.Weight_in_gms} g</td>
                    <td className="py-2 px-3">{t.Discount_offered}%</td>
                    <td className="py-2 px-3">
                      <span className={`px-2 py-0.5 rounded font-bold ${t['Reached.on.Time_Y.N'] === 1 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                        {t['Reached.on.Time_Y.N'] === 1 ? '1 (On Time)' : '0 (Delayed)'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Supabase DDL SQL Schema */}
      {activeTab === 'schema' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs space-y-3 p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Supabase DDL Schema &amp; Row Level Security (RLS)</h3>
              <p className="text-[11px] text-slate-500">Run this script in the Supabase SQL Editor to provision all 5 tables and 4 RBAC security policies.</p>
            </div>
            <button
              onClick={handleCopySchema}
              className="btn-primary-animated flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors"
            >
              {copiedSchema ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedSchema ? 'SQL Copied!' : 'Copy Schema SQL'}</span>
            </button>
          </div>

          <pre className="bg-slate-950 text-slate-200 p-4 rounded-lg font-mono text-[11px] leading-relaxed overflow-x-auto max-h-[460px]">
            {SUPABASE_SQL_SCHEMA}
          </pre>
        </div>
      )}
    </div>
  );
};
