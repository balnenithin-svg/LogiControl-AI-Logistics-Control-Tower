import React from 'react';
import {
  Database,
  Eye,
  BarChart2,
  Zap,
  ArrowRight
} from 'lucide-react';

export const HowItWorksSection: React.FC = () => {
  const steps = [
    {
      num: '01',
      title: 'Connect Data',
      icon: <Database className="w-5 h-5 text-blue-600" />,
      description: 'Ingest and sync centralized logistics datasets into dynamic Supabase PostgreSQL tables.',
      detail: 'Leverage DataCo supply chain records, last-mile orders, GPS monitors, and ML training baselines.'
    },
    {
      num: '02',
      title: 'Monitor Operations',
      icon: <Eye className="w-5 h-5 text-indigo-600" />,
      description: 'Observe dispatches, courier trajectories, and delay risks in real time.',
      detail: 'Isolate anomalies using the confirmed 1-to-many relationship between orders and location telemetry.'
    },
    {
      num: '03',
      title: 'Analyze Performance',
      icon: <BarChart2 className="w-5 h-5 text-sky-600" />,
      description: 'Evaluate on-time delivery rates, shipping mode delays, and regional sales margins.',
      detail: 'Dynamic calculations compute exact SLA percentages directly from verified dataset fields.'
    },
    {
      num: '04',
      title: 'Take Action',
      icon: <Zap className="w-5 h-5 text-emerald-600" />,
      description: 'Dispatch cargo couriers, resolve customer issues, and execute administrative CRUD changes.',
      detail: 'Role-based access protects system data while empowering teams with exact operational context.'
    }
  ];

  return (
    <section className="py-20 bg-white border-b border-slate-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
          <span className="text-xs font-bold text-blue-600 uppercase tracking-wider font-mono">
            Operational Workflow
          </span>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            How LogiControl Works
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            The platform combines centralized logistics datasets with Supabase-backed application persistence for end-to-end visibility.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">
          {steps.map((step, idx) => (
            <div
              key={idx}
              className="p-6 rounded-2xl bg-slate-50/70 border border-slate-200/80 relative flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-white border border-slate-200/80 shadow-2xs flex items-center justify-center">
                    {step.icon}
                  </div>
                  <span className="font-mono text-xl font-extrabold text-slate-300">
                    {step.num}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-900 tracking-tight">
                    {step.title}
                  </h3>
                  <p className="text-xs text-slate-700 font-medium mt-1 leading-relaxed">
                    {step.description}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                    {step.detail}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
