import React from 'react';
import {
  ArrowRight,
  TrendingUp,
  Package,
  Navigation,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  MapPin,
  Compass,
  Bike
} from 'lucide-react';

interface HeroSectionProps {
  onGetStarted: () => void;
  onSignIn: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onGetStarted,
  onSignIn
}) => {
  return (
    <section id="hero" className="relative pt-12 pb-20 md:pt-20 md:pb-28 overflow-hidden bg-gradient-to-b from-blue-50/50 via-slate-50/20 to-white border-b border-slate-200/60">
      {/* Background Decorative Grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f01a_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f01a_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Column: Headlines & Actions */}
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-semibold shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
              <span>AI-Powered Logistics Control Tower</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.12]">
              One Control Tower for <span className="text-blue-600">Smarter Logistics</span>
            </h1>

            <p className="text-base text-slate-600 leading-relaxed max-w-xl mx-auto lg:mx-0">
              Connect shipment operations, delivery analytics, tracking data, and intelligent insights in one centralized logistics platform. Monitor shipments, understand delivery performance, track logistics operations, and make data-driven decisions from one intelligent control tower.
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-2">
              <button
                onClick={onGetStarted}
                className="btn-primary-animated w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md shadow-blue-600/25 transition-all cursor-pointer"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={onSignIn}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm border border-slate-300/80 shadow-2xs transition-all cursor-pointer"
              >
                <span>Sign In</span>
              </button>
            </div>

            {/* Micro Highlights */}
            <div className="pt-6 border-t border-slate-200/70 grid grid-cols-3 gap-4 text-left max-w-md mx-auto lg:mx-0">
              <div>
                <div className="text-xs font-bold text-slate-900">4 Datasets</div>
                <div className="text-[11px] text-slate-500">Connected schema</div>
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">Zero Pill</div>
                <div className="text-[11px] text-slate-500">Enterprise UI</div>
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">Supabase Auth</div>
                <div className="text-[11px] text-slate-500">Strict 4-role RBAC</div>
              </div>
            </div>
          </div>

          {/* Right Column: High-Density Control Tower Visual Preview Mockup */}
          <div className="lg:col-span-6 relative">
            <div className="relative mx-auto max-w-lg lg:max-w-none">
              {/* Glow background accent */}
              <div className="absolute -inset-1.5 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-2xl blur-lg opacity-20 pointer-events-none" />

              {/* Window Frame Container */}
              <div className="relative rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-md shadow-xl overflow-hidden p-5 space-y-4">
                {/* Visual Header Mock */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 font-semibold pl-2">
                      LOGICONTROL · FLEET CONTROL TOWER
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">
                    Live Telemetry
                  </span>
                </div>

                {/* KPI Cards Row (Visual Preview) */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider block">
                      Fulfillment SLA
                    </span>
                    <div className="text-base font-extrabold text-slate-900 font-mono mt-0.5">
                      94.8%
                    </div>
                    <span className="text-[9px] text-emerald-600 font-medium">On-Time Trend</span>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider block">
                      Active Orders
                    </span>
                    <div className="text-base font-extrabold text-slate-900 font-mono mt-0.5">
                      567
                    </div>
                    <span className="text-[9px] text-blue-600 font-medium">orders_logistics</span>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider block">
                      Fleet Couriers
                    </span>
                    <div className="text-base font-extrabold text-slate-900 font-mono mt-0.5">
                      24 Bikes
                    </div>
                    <span className="text-[9px] text-slate-500 font-medium">ZTL Corridor</span>
                  </div>
                </div>

                {/* Route Visualization & Interactive Map Preview */}
                <div className="p-3 rounded-xl bg-slate-950 text-white space-y-2 border border-slate-800">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                      <Compass className="w-3.5 h-3.5 text-blue-400" />
                      <span>GPS Telemetry: ORD-2024-101 → Corso Buenos Aires</span>
                    </div>
                    <span className="font-mono text-blue-400 text-[10px]">E-CARGO-08</span>
                  </div>

                  {/* Route Canvas Mock */}
                  <div className="h-28 w-full bg-slate-900 rounded-lg relative overflow-hidden flex items-center justify-center p-2">
                    <svg className="w-full h-full" viewBox="0 0 360 90">
                      <path
                        d="M 30,70 Q 110,20 180,45 T 330,25"
                        fill="none"
                        stroke="#2563eb"
                        strokeWidth="5"
                        opacity="0.3"
                      />
                      <path
                        d="M 30,70 Q 110,20 180,45 T 330,25"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="2.5"
                        strokeDasharray="4 4"
                      />
                      {/* Checkpoint nodes */}
                      <circle cx="30" cy="70" r="4.5" fill="#10b981" />
                      <circle cx="110" cy="32" r="3.5" fill="#64748b" />
                      <circle cx="180" cy="45" r="3.5" fill="#64748b" />
                      <circle cx="260" cy="38" r="3.5" fill="#64748b" />
                      <circle cx="330" cy="25" r="5" fill="#38bdf8" className="animate-ping" />
                      <circle cx="330" cy="25" r="4" fill="#38bdf8" />
                    </svg>

                    <div className="absolute bottom-2 left-2 text-[9px] font-mono bg-slate-950/80 px-1.5 py-0.5 rounded text-slate-300">
                      Waypoints: 4 Registered Checkpoints
                    </div>
                  </div>
                </div>

                {/* Live Shipment Cards Row */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-2">
                      <Package className="w-4 h-4 text-blue-600" />
                      <div>
                        <div className="font-bold text-slate-900 font-mono text-[11px]">ORD-2024-101</div>
                        <div className="text-[10px] text-slate-400">Recipient: Matteo Ferrari</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/50 px-2 py-0.5 rounded">
                      Delivered
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-2">
                      <Bike className="w-4 h-4 text-blue-600" />
                      <div>
                        <div className="font-bold text-slate-900 font-mono text-[11px]">ORD-2024-102</div>
                        <div className="text-[10px] text-slate-400">Dr.ssa Giulia Bianchi · Medical Urgent</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-medium bg-sky-50 text-sky-700 border border-sky-200/50 px-2 py-0.5 rounded">
                      In Transit
                    </span>
                  </div>
                </div>

                <div className="text-center text-[10px] text-slate-400 font-mono pt-1">
                  * Visual representation of LogiControl control tower interface.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
