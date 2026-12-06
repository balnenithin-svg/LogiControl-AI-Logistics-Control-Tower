import React from 'react';
import { ArrowRight, ShieldCheck, Zap } from 'lucide-react';

interface CTASectionProps {
  onGetStarted: () => void;
  onSignIn: () => void;
}

export const CTASection: React.FC<CTASectionProps> = ({
  onGetStarted,
  onSignIn
}) => {
  return (
    <section className="py-20 bg-gradient-to-b from-white to-blue-50/60 border-b border-slate-200/60">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100/80 border border-blue-200 text-blue-800 text-xs font-semibold">
          <Zap className="w-3.5 h-3.5 text-blue-600" />
          <span>Real-Time Logistics Operations</span>
        </div>

        <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          Ready to take control of your logistics operations?
        </h2>

        <p className="text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
          Unify shipment registries, real-time GPS monitors, delay risk detection, and role-based workflows into one modern control tower.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <button
            onClick={onGetStarted}
            className="btn-primary-animated w-full sm:w-auto flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md shadow-blue-600/25 transition-all cursor-pointer"
          >
            <span>Get Started</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            onClick={onSignIn}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm border border-slate-300 shadow-2xs transition-all cursor-pointer"
          >
            <span>Sign In</span>
          </button>
        </div>
      </div>
    </section>
  );
};
