import React from 'react';
import {
  Bot,
  Sparkles,
  Database,
  CheckCircle2,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';

interface AIAssistantSectionProps {
  onTryAssistant?: () => void;
}

export const AIAssistantSection: React.FC<AIAssistantSectionProps> = ({
  onTryAssistant
}) => {
  const exampleQueries = [
    {
      q: 'Which shipping mode has the highest delay rate?',
      answer: 'Based on verified DataCo supply chain records, Standard Class exhibits a 37.5% delay rate across current evaluated records.',
      tag: 'DataCo Grounded'
    },
    {
      q: 'Which cities have the most delayed orders?',
      answer: 'Verified delay hotspots: Bikaner (1 delayed), Sao Paulo (1 delayed), Toronto (1 delayed), and Bogota (1 delayed).',
      tag: 'Geographic Audit'
    },
    {
      q: 'Show the delivery performance.',
      answer: 'Current SLA: 66.7% on-time fulfillment rate, average delivery time of 3.1 real shipping days, $2,647.46 total sales.',
      tag: 'Executive Metrics'
    },
    {
      q: 'Track order ORD-2024-101.',
      answer: 'Order ORD-2024-101: Recipient Matteo Ferrari (TechStore Milano), delivered via bike E-CARGO-08. Latest waypoint: Corso Buenos Aires 45.',
      tag: 'Orders + Monitors'
    }
  ];

  return (
    <section className="py-20 bg-white border-b border-slate-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Explanatory Copy */}
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-semibold">
              <Bot className="w-3.5 h-3.5" />
              <span>Grounded Natural Language Intelligence</span>
            </div>

            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
              AI Control Tower Assistant Grounded in Real Data
            </h2>

            <p className="text-sm text-slate-600 leading-relaxed">
              Unlike generic chatbot interfaces that hallucinate statistics, LogiControl’s AI Assistant queries actual Supabase tables and deterministic dataset analytics.
            </p>

            <div className="space-y-3 text-xs text-slate-600">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Answers strictly from verified DataCo, Orders, and Monitors records.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Zero fabricated tracking data or synthetic foreign keys.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>If queried parameters are missing, responds: <strong>"Insufficient data available."</strong></span>
              </div>
            </div>

            {onTryAssistant && (
              <div className="pt-2">
                <button
                  onClick={onTryAssistant}
                  className="btn-primary-animated inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm transition-all"
                >
                  <span>Launch Control Tower Assistant</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Visual Preview of AI Query Assistant */}
          <div className="lg:col-span-7">
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-white shadow-xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse" />
                  <span className="font-bold text-slate-200">AI Assistant · Verified Query Stream</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                  Supabase Live
                </span>
              </div>

              <div className="space-y-3">
                {exampleQueries.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-blue-400 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <span>"{item.q}"</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">
                        {item.tag}
                      </span>
                    </div>

                    <p className="text-slate-300 text-[11px] leading-relaxed pl-5">
                      {item.answer}
                    </p>
                  </div>
                ))}
              </div>

              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-400 font-mono text-center">
                * Live assistant executes queries in real-time across connected database tables.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
