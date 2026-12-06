import React, { useState } from 'react';
import { VideoBackground } from './VideoBackground';
import { ControlTowerNavbar } from './ControlTowerNavbar';
import { HeroSection } from './HeroSection';
import { LoginPanel } from './LoginPanel';
import { FloatingStatusBadges } from './FloatingStatusBadges';
import { UserRole } from '../../types/logistics';
import {
  X,
  Layers,
  Cpu,
  Shield,
  Activity,
  Globe2,
  Database,
  Brain,
  Truck,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';

interface EnterpriseLandingLoginPageProps {
  onNavigate?: (route: string) => void;
  onSuccessLogin?: (role: UserRole) => void;
}

export const EnterpriseLandingLoginPage: React.FC<EnterpriseLandingLoginPageProps> = ({
  onNavigate,
  onSuccessLogin
}) => {
  // Modal states for navbar items
  const [activeModal, setActiveModal] = useState<'solutions' | 'features' | 'technology' | 'about' | null>(null);

  const closeModal = () => setActiveModal(null);

  return (
    <VideoBackground>
      {/* 1. Transparent Header Navigation Bar */}
      <ControlTowerNavbar
        onNavigate={onNavigate}
        onOpenAbout={() => setActiveModal('about')}
        onOpenSolutions={() => setActiveModal('solutions')}
        onOpenFeatures={() => setActiveModal('features')}
        onOpenTechnology={() => setActiveModal('technology')}
      />

      {/* 2. Floating Live Logistics Intelligence Signals */}
      <FloatingStatusBadges />

      {/* 3. Main Hero & Login Content Area */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-10 py-2 sm:py-4 lg:py-5">
        <div className="w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 xl:gap-12 items-center">
          {/* LEFT: Hero & 4 Feature Cards (Column 1 to 7 on desktop) */}
          <div className="lg:col-span-7 flex flex-col justify-center order-2 lg:order-1">
            <HeroSection />
          </div>

          {/* RIGHT: Glassmorphism Login Card (Column 8 to 12 on desktop, Order 1 on mobile) */}
          <div className="lg:col-span-5 flex justify-center order-1 lg:order-2 w-full">
            <LoginPanel
              onSuccessLogin={onSuccessLogin}
              onNavigate={onNavigate}
            />
          </div>
        </div>
      </main>

      {/* 4. Minimal Sub-footer */}
      <footer className="relative z-20 w-full px-6 lg:px-12 py-2.5 border-t border-white/5 bg-[#030712]/30 backdrop-blur-sm flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
          <span className="font-mono text-slate-300">LogiControl Enterprise</span>
          <span className="hidden sm:inline text-slate-600">|</span>
          <span className="hidden sm:inline text-slate-400">SOC2 Type II & GDPR Compliant</span>
        </div>
        <div className="text-[10px] text-slate-400 font-mono tracking-wider uppercase">
          AI Logistics Control Tower
        </div>
      </footer>

      {/* Modal Dialogs for Navbar Items */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-2xl rounded-2xl bg-[#08122d] border border-cyan-500/30 p-7 shadow-2xl space-y-5 text-slate-200">
            <button
              onClick={closeModal}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg bg-white/5"
            >
              <X className="w-5 h-5" />
            </button>

            {/* SOLUTIONS MODAL */}
            {activeModal === 'solutions' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
                  <Layers className="w-4 h-4" />
                  <span>Control Tower Solutions</span>
                </div>
                <h3 className="text-xl font-bold text-white">
                  Four Integrated Operational Dashboards
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  LogiControl provides role-tailored workspaces for the complete end-to-end logistics lifecycle.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="p-3.5 rounded-xl bg-slate-900/60 border border-white/10">
                    <h5 className="font-semibold text-cyan-300 text-sm mb-1">Executive & Admin</h5>
                    <p className="text-xs text-slate-400">
                      High-level shipping KPIs, late delivery risk analysis, data management, and user permissions.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-900/60 border border-white/10">
                    <h5 className="font-semibold text-emerald-300 text-sm mb-1">Operations Team</h5>
                    <p className="text-xs text-slate-400">
                      Root-cause delay investigation, regional bottleneck heatmaps, and telemetry exception handling.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-900/60 border border-white/10">
                    <h5 className="font-semibold text-blue-300 text-sm mb-1">Fleet Dispatcher</h5>
                    <p className="text-xs text-slate-400">
                      Real-time courier bike allocations, route waypoints, delivery windows, and live ETA tracking.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-900/60 border border-white/10">
                    <h5 className="font-semibold text-purple-300 text-sm mb-1">Customer Support</h5>
                    <p className="text-xs text-slate-400">
                      Rapid order lookup, customer satisfaction scoring, exception notes, and delivery proof history.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* FEATURES MODAL */}
            {activeModal === 'features' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
                  <Activity className="w-4 h-4" />
                  <span>Platform Capabilities</span>
                </div>
                <h3 className="text-xl font-bold text-white">
                  Enterprise-Grade Control Tower Features
                </h3>
                <div className="space-y-2.5 text-xs text-slate-300">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <span><strong>Real-Time GPS Telemetry:</strong> Live latitude/longitude waypoint logging and speed event streams.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <span><strong>Predictive Delay Scoring:</strong> Early warning flags derived from scheduled versus real shipping days.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <span><strong>Exception Management:</strong> Automated root cause classification across road, maritime, and air shipments.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <span><strong>Automated Documentation:</strong> Instant bill of lading, dispatch manifest, and audit export generation.</span>
                  </div>
                </div>
              </div>
            )}

            {/* TECHNOLOGY MODAL */}
            {activeModal === 'technology' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
                  <Cpu className="w-4 h-4" />
                  <span>Architecture & Infrastructure</span>
                </div>
                <h3 className="text-xl font-bold text-white">
                  Built for Scale and Real-Time Precision
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 bg-slate-900/60 rounded-xl border border-white/10">
                    <Database className="w-5 h-5 text-cyan-400 mb-2" />
                    <h5 className="font-semibold text-white mb-1">Supabase PostgreSQL</h5>
                    <p className="text-slate-400 text-[11px]">
                      Row Level Security (RLS) with dedicated partitioned tables for 180k+ DataCo supply chain records.
                    </p>
                  </div>
                  <div className="p-3 bg-slate-900/60 rounded-xl border border-white/10">
                    <Brain className="w-5 h-5 text-blue-400 mb-2" />
                    <h5 className="font-semibold text-white mb-1">Google Gemini AI</h5>
                    <p className="text-slate-400 text-[11px]">
                      Server-side AI Assistant grounded in verified operational dataset schema without hallucination.
                    </p>
                  </div>
                  <div className="p-3 bg-slate-900/60 rounded-xl border border-white/10">
                    <Shield className="w-5 h-5 text-emerald-400 mb-2" />
                    <h5 className="font-semibold text-white mb-1">Role-Based RBAC</h5>
                    <p className="text-slate-400 text-[11px]">
                      Four discrete user roles with cryptographic JWT session validation and zero anonymous leakage.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ABOUT MODAL */}
            {activeModal === 'about' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
                  <Globe2 className="w-4 h-4" />
                  <span>About LogiControl</span>
                </div>
                <h3 className="text-xl font-bold text-white">
                  Intelligent Logistics Operations
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  LogiControl was engineered as an advanced control tower uniting historical supply chain distributions, dispatch operations, and IoT telemetry monitors into one cohesive command center.
                </p>
                <div className="p-3 bg-cyan-950/40 border border-cyan-500/20 rounded-xl text-xs text-cyan-200">
                  Designed for logistics operators, supply chain directors, and customer experience leaders who demand real-time answers without compromise.
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={closeModal}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </VideoBackground>
  );
};
