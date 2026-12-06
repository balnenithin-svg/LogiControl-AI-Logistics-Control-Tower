import React from 'react';
import {
  Database,
  Layers,
  Link2,
  ShieldCheck,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export const DataAndAISection: React.FC = () => {
  const datasets = [
    {
      name: 'DataCo Supply Chain',
      table: 'dataco_supply_chain',
      rows: '~180,519 rows',
      scope: 'Global Supply Chain Engine',
      description: 'Contains real shipping days, scheduled days, benefit per order, delivery statuses, shipping modes, customer segments, and financial profit ratios.'
    },
    {
      name: 'Orders Logistics',
      table: 'orders_logistics',
      rows: '~567 rows',
      scope: 'Urban Last-Mile Dispatches',
      description: 'Contains OrderID, pickup/drop-off locations, package counts, weight, priority, delivery time windows, and allocated cargo bike IDs.'
    },
    {
      name: 'Monitors Logistics',
      table: 'monitors_logistics',
      rows: '~507 rows',
      scope: 'Live GPS Telemetry',
      description: 'Contains orderId references, active couriers, operators, and authentic GPS waypoint arrays with timestamps and velocities.'
    },
    {
      name: 'Train Logistics (ML)',
      table: 'train_logistics',
      rows: '~10,999 rows',
      scope: 'Supervised ML Baseline',
      description: 'Features warehouse blocks, mode of shipment, care calls, customer ratings, product costs, and ground-truth on-time delivery flags.'
    }
  ];

  return (
    <section id="data-intelligence" className="py-20 bg-slate-50 border-b border-slate-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
          <span className="text-xs font-bold text-blue-600 uppercase tracking-wider font-mono">
            Scientific Rigor &amp; Provenance
          </span>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Data-Driven Logistics Intelligence
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            LogiControl is built upon four cleaned logistics datasets. We do not invent fake business relationships or synthetic statistics.
          </p>
        </div>

        {/* 4 Datasets Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {datasets.map((ds, idx) => (
            <div
              key={idx}
              className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-blue-600" />
                    <h3 className="text-sm font-bold text-slate-900">{ds.name}</h3>
                  </div>
                  <span className="text-[10px] font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-medium">
                    {ds.rows}
                  </span>
                </div>

                <div className="text-[11px] font-mono text-slate-500">
                  table: <span className="text-slate-800 font-semibold">{ds.table}</span> · {ds.scope}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {ds.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Confirmed Relationship Architecture Box (Section 6) */}
        <div className="p-8 rounded-2xl bg-gradient-to-r from-blue-900 to-slate-900 text-white shadow-xl relative overflow-hidden">
          <div className="relative z-10 max-w-3xl space-y-4">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-blue-600/30 text-blue-300">
                <Link2 className="w-4 h-4" />
              </span>
              <span className="text-xs font-mono font-bold text-blue-300 uppercase tracking-wider">
                Confirmed Relational Integrity
              </span>
            </div>

            <h3 className="text-xl font-bold tracking-tight">
              Strict 1-to-Many Tracking Join
            </h3>

            <p className="text-xs text-slate-300 leading-relaxed">
              The platform maintains pure relational integrity. The only confirmed relationship is between last-mile orders and telemetry monitor records:
            </p>

            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 font-mono text-xs flex flex-col sm:flex-row items-center justify-center gap-4 text-center sm:text-left">
              <div className="p-2.5 rounded bg-blue-950/60 border border-blue-800/60 text-blue-300">
                <span className="text-[10px] text-slate-400 block">PRIMARY RECORD</span>
                <span className="font-bold">orders_logistics.OrderID</span>
              </div>

              <div className="text-blue-400 font-bold text-sm">
                ↓ 1-to-many
              </div>

              <div className="p-2.5 rounded bg-blue-950/60 border border-blue-800/60 text-blue-300">
                <span className="text-[10px] text-slate-400 block">FOREIGN TELEMETRY KEY</span>
                <span className="font-bold">monitors_logistics.orderId</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed italic">
              * DataCo Supply Chain and Train datasets are intentionally maintained as separate data domains. We do not invent guessed relationships or synthetic foreign keys.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
