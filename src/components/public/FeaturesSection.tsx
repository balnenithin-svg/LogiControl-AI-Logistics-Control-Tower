import React from 'react';
import {
  Package,
  Navigation,
  BarChart3,
  ShieldCheck,
  Bot,
  FileText,
  ArrowRight
} from 'lucide-react';

interface FeaturesSectionProps {
  onLearnMore?: () => void;
}

export const FeaturesSection: React.FC<FeaturesSectionProps> = ({ onLearnMore }) => {
  const features = [
    {
      icon: <Package className="w-5 h-5 text-blue-600" />,
      title: 'Shipment Management',
      description: 'Centralize and monitor shipment information.',
      detail: 'Manage multi-carrier consignment records with priority tagging, volume metrics, and recipient verification.'
    },
    {
      icon: <Navigation className="w-5 h-5 text-sky-600" />,
      title: 'Live Tracking',
      description: 'View available shipment monitoring and GPS history.',
      detail: 'Chronological geospatial telemetry linking orders_logistics directly to monitors_logistics coordinates.'
    },
    {
      icon: <BarChart3 className="w-5 h-5 text-indigo-600" />,
      title: 'Operations Analytics',
      description: 'Understand delivery performance, delays, regions and shipping modes.',
      detail: 'Interactive multi-dimensional aggregations evaluating real shipping days, sales margins, and delay risks.'
    },
    {
      icon: <ShieldCheck className="w-5 h-5 text-emerald-600" />,
      title: 'Role-Based Access',
      description: 'Give each logistics role access to the information they need.',
      detail: 'Strict 4-tier authorization enforced at both UI layer and Supabase Row Level Security (RLS).'
    },
    {
      icon: <Bot className="w-5 h-5 text-blue-600" />,
      title: 'AI Logistics Assistant',
      description: 'Ask questions and receive answers grounded in available logistics data.',
      detail: 'Deterministic query engine and LLM verification answering exclusively from verified database records.'
    },
    {
      icon: <FileText className="w-5 h-5 text-amber-600" />,
      title: 'Reports & Insights',
      description: 'Generate operational reports and analyze logistics performance.',
      detail: 'Instant executive reporting with CSV exports, printable audits, and delivery SLA compliance breakdowns.'
    }
  ];

  return (
    <section id="features" className="py-20 bg-white border-b border-slate-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
          <span className="text-xs font-bold text-blue-600 uppercase tracking-wider font-mono">
            Platform Capabilities
          </span>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Engineered for High-Velocity Logistics
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Eliminate operational blind spots with purpose-built tooling for consignments, telemetry, financial auditing, and dispatch routing.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, idx) => (
            <div
              key={idx}
              className="p-6 rounded-2xl bg-slate-50/70 border border-slate-200/80 hover:bg-white hover:border-slate-300 hover:shadow-md transition-all duration-200 flex flex-col justify-between group"
            >
              <div className="space-y-4">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200/80 shadow-2xs flex items-center justify-center group-hover:scale-105 transition-transform">
                  {feature.icon}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 tracking-tight">
                    {feature.title}
                  </h3>
                  <p className="text-xs font-semibold text-blue-700 mt-1">
                    "{feature.description}"
                  </p>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                    {feature.detail}
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-200/60 flex items-center justify-between text-xs font-semibold text-slate-600 group-hover:text-blue-600">
                <span>View specification</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
