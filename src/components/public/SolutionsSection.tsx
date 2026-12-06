import React from 'react';
import {
  ShieldAlert,
  Activity,
  Bike,
  Headphones,
  ArrowRight,
  CheckCircle2,
  Lock
} from 'lucide-react';

interface SolutionsSectionProps {
  onSelectRole: (role: string) => void;
  onGetStarted: () => void;
}

export const SolutionsSection: React.FC<SolutionsSectionProps> = ({
  onSelectRole,
  onGetStarted
}) => {
  const roles = [
    {
      id: 'admin',
      roleTitle: 'ADMIN',
      headline: 'Full Control Tower Access',
      description: 'Full control of logistics operations, data, users and system management.',
      icon: <ShieldAlert className="w-5 h-5 text-blue-600" />,
      tag: 'Full CRUD & RLS Admin',
      features: [
        'Create, edit, and delete shipment orders',
        'Direct Supabase DDL migration & schema audit',
        'Executive financial margin & regional KPI reports',
        'Manage users and security policies'
      ],
      borderClass: 'hover:border-blue-400'
    },
    {
      id: 'operations',
      roleTitle: 'OPERATIONS TEAM',
      headline: 'Delivery SLA & Exception Monitor',
      description: 'Monitor delivery performance, delays, risks and operational exceptions.',
      icon: <Activity className="w-5 h-5 text-indigo-600" />,
      tag: 'View-Only Access',
      features: [
        'Late delivery risk detection (flagged = 1)',
        'Shipping mode delay rate analysis',
        'Metropolitan exception registers',
        'Live courier telemetry overview'
      ],
      borderClass: 'hover:border-indigo-400'
    },
    {
      id: 'dispatcher',
      roleTitle: 'DISPATCHER',
      headline: 'Fleet Cargo & Courier Allocation',
      description: 'View shipment assignments, delivery information and available tracking data.',
      icon: <Bike className="w-5 h-5 text-sky-600" />,
      tag: 'View-Only Access',
      features: [
        'Cargo bike assignments (e.g. E-CARGO-08)',
        'Urban ZTL delivery time windows',
        'Waypoint GPS checkpoints history',
        'Order priority queue'
      ],
      borderClass: 'hover:border-sky-400'
    },
    {
      id: 'customer_support',
      roleTitle: 'CUSTOMER SUPPORT',
      headline: 'Rapid Order Resolution Console',
      description: 'Quickly find an order and provide customers with shipment and tracking information.',
      icon: <Headphones className="w-5 h-5 text-emerald-600" />,
      tag: 'View-Only Access',
      features: [
        'Instant "Track an Order" lookup',
        'End-to-end 5-stage shipment timeline',
        'Recipient & proof-of-delivery details',
        'Rescheduled delivery window notices'
      ],
      borderClass: 'hover:border-emerald-400'
    }
  ];

  return (
    <section id="solutions" className="py-20 bg-slate-50 border-b border-slate-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
          <span className="text-xs font-bold text-blue-600 uppercase tracking-wider font-mono">
            Role-Tailored Intelligence
          </span>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Built for Every Logistics Role
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Eliminate cross-department confusion. Each logistics stakeholder interacts with a tailored workspace designed strictly for their operational mission.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {roles.map((r) => (
            <div
              key={r.id}
              className={`p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col justify-between transition-all duration-200 hover:shadow-md ${r.borderClass}`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center">
                    {r.icon}
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                    {r.tag}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-mono font-bold text-blue-600 tracking-wider">
                    {r.roleTitle}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-1">
                    {r.headline}
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 font-medium leading-relaxed">
                    "{r.description}"
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2">
                  {r.features.map((feat, fIdx) => (
                    <div key={fIdx} className="flex items-start gap-2 text-[11px] text-slate-500">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-slate-100">
                <button
                  onClick={onGetStarted}
                  className="w-full py-2 px-3 text-xs font-semibold text-slate-700 hover:text-white bg-slate-50 hover:bg-blue-600 border border-slate-200 hover:border-blue-600 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
