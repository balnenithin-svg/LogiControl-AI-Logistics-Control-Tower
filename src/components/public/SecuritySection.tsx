import React from 'react';
import {
  Shield,
  Lock,
  KeyRound,
  FileCheck2,
  CheckCircle2,
  UserCheck
} from 'lucide-react';

export const SecuritySection: React.FC = () => {
  const tiers = [
    {
      role: 'Admin',
      scope: 'Full Access',
      badge: 'CRUD + Schema + User Governance',
      description: 'Authorized to create, edit, and delete operational data, execute migrations, configure connections, and assign role privileges.'
    },
    {
      role: 'Operations Team',
      scope: 'View-Only Access',
      badge: 'Audit & Exception Monitor',
      description: 'Authorized to review live shipment feeds, delay risks, exceptions registers, and analytical dashboards. Write actions are restricted.'
    },
    {
      role: 'Dispatcher',
      scope: 'View-Only Access',
      badge: 'Fleet & Corridor Telemetry',
      description: 'Authorized to inspect order dispatches, cargo bike allocations, routes, and waypoint telemetry. Write actions are restricted.'
    },
    {
      role: 'Customer Support',
      scope: 'View-Only Access',
      badge: 'Lookup & Order Timelines',
      description: 'Authorized to search orders by ID, verify recipient details, and inspect delivery stages. Write actions are restricted.'
    }
  ];

  return (
    <section className="py-20 bg-slate-50 border-b border-slate-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
          <span className="text-xs font-bold text-blue-600 uppercase tracking-wider font-mono">
            Zero-Trust Architecture
          </span>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Secure Role-Based Access
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Enterprise logistics requires tamper-proof access control. Permissions are enforced both in the client application interface and at the PostgreSQL Row Level Security (RLS) database layer.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {tiers.map((t, idx) => (
            <div
              key={idx}
              className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-slate-900">
                    {t.role}
                  </span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                      t.scope === 'Full Access'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {t.scope}
                  </span>
                </div>

                <div className="text-[11px] font-semibold text-blue-600">
                  {t.badge}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {t.description}
                </p>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 text-[11px] text-slate-400 font-mono flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>Supabase RLS Enforced</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
