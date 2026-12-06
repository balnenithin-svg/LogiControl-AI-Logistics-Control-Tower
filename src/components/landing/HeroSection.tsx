import React from 'react';
import { Truck, BarChart3, AlertTriangle, FileText, Sparkles } from 'lucide-react';
import { FeatureCard } from './FeatureCard';

export const HeroSection: React.FC = () => {
  return (
    <div className="flex flex-col justify-center space-y-3 sm:space-y-4 max-w-3xl text-left">
      {/* 1. Small uppercase text & AI badge */}
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/50 border border-cyan-500/30 backdrop-blur-md w-fit shadow-lg shadow-cyan-950/20">
        <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
        <span className="text-[10px] sm:text-[11px] font-mono font-semibold tracking-widest text-cyan-300 uppercase">
          GLOBAL LOGISTICS. POWERED BY AI.
        </span>
      </div>

      {/* 2. Main Heading */}
      <div className="space-y-0.5 sm:space-y-1">
        <h1 className="text-3xl sm:text-4xl lg:text-4xl xl:text-5xl font-extrabold text-white tracking-tight leading-[1.1] font-sans">
          <span>From Shipment </span>
          <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-400 bg-clip-text text-transparent">
            to Delivery.
          </span>
        </h1>
        <h2 className="text-xl sm:text-2xl lg:text-2xl xl:text-3xl font-bold text-slate-200 tracking-tight">
          One Intelligent Control Tower.
        </h2>
      </div>

      {/* 3. Supporting text */}
      <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed font-normal max-w-xl">
        Real-time visibility. AI-powered predictions.
        <br className="hidden sm:inline" />
        {' '}Manage exceptions. Deliver better customer experiences.
      </p>

      {/* 4. Four Feature Cards - Compact horizontal alignment on desktop, all visible */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 pt-2">
        <FeatureCard
          icon={Truck}
          title="Real-Time Shipment Tracking"
          description="Track every shipment across the globe."
        />
        <FeatureCard
          icon={BarChart3}
          title="AI Delay Prediction"
          description="Predict delays before they happen."
        />
        <FeatureCard
          icon={AlertTriangle}
          title="Exception Investigation"
          description="Detect and resolve issues faster."
        />
        <FeatureCard
          icon={FileText}
          title="Automated Documents"
          description="Process and manage documents with AI."
        />
      </div>
    </div>
  );
};
