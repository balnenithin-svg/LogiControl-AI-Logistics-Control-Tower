import React from 'react';
import { Plane, Ship, AlertCircle, Truck } from 'lucide-react';

interface TelemetryCardProps {
  location: string;
  status: 'On Time' | 'In Transit' | 'Delayed';
  icon: React.ComponentType<{ className?: string }>;
  className?: string;
}

const TelemetryCard: React.FC<TelemetryCardProps> = ({
  location,
  status,
  icon: Icon,
  className = ''
}) => {
  const getStatusStyle = () => {
    switch (status) {
      case 'On Time':
        return {
          textColor: 'text-emerald-400',
          dotColor: 'bg-emerald-400',
          badgeBg: 'bg-emerald-950/60 border-emerald-500/40'
        };
      case 'In Transit':
        return {
          textColor: 'text-cyan-400',
          dotColor: 'bg-cyan-400',
          badgeBg: 'bg-cyan-950/60 border-cyan-500/40'
        };
      case 'Delayed':
        return {
          textColor: 'text-rose-400',
          dotColor: 'bg-rose-500',
          badgeBg: 'bg-rose-950/60 border-rose-500/40'
        };
    }
  };

  const style = getStatusStyle();

  return (
    <div
      className={`inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#07132e]/80 border border-cyan-500/30 backdrop-blur-md shadow-xl shadow-black/50 pointer-events-none select-none transition-transform duration-500 hover:scale-105 ${className}`}
    >
      <div className="w-6 h-6 rounded-lg bg-cyan-950/60 border border-cyan-500/30 flex items-center justify-center text-cyan-300 shrink-0">
        <Icon className="w-3.5 h-3.5" />
      </div>

      <div className="flex flex-col text-left">
        <span className="text-[11px] font-bold font-mono text-white tracking-wider">
          {location}
        </span>
        <div className="flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${style.dotColor} animate-pulse`} />
          <span className={`text-[10px] font-semibold tracking-wide ${style.textColor}`}>
            {status}
          </span>
        </div>
      </div>
    </div>
  );
};

export const FloatingStatusBadges: React.FC = () => {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden select-none z-20">
      {/* 1. NEW YORK — On Time (Aircraft icon, Top-Left Perimeter away from hero text) */}
      <div className="absolute top-20 left-4 xl:left-8 2xl:left-12 hidden xl:block animate-pulse duration-1000">
        <TelemetryCard
          location="NEW YORK"
          status="On Time"
          icon={Plane}
        />
      </div>

      {/* 2. LONDON — In Transit (Cargo ship icon, Top-Right Perimeter away from login card) */}
      <div className="absolute top-20 right-4 xl:right-8 2xl:right-12 hidden xl:block">
        <TelemetryCard
          location="LONDON"
          status="In Transit"
          icon={Ship}
        />
      </div>

      {/* 3. DUBAI — Delayed (Status indicator icon, Red, Bottom-Left Perimeter away from feature cards) */}
      <div className="absolute bottom-12 left-4 xl:left-8 2xl:left-12 hidden xl:block">
        <TelemetryCard
          location="DUBAI"
          status="Delayed"
          icon={AlertCircle}
        />
      </div>

      {/* 4. MUMBAI — On Time (Truck icon, Bottom-Right Perimeter away from login card) */}
      <div className="absolute bottom-12 right-4 xl:right-8 2xl:right-12 hidden xl:block animate-pulse duration-1000 delay-300">
        <TelemetryCard
          location="MUMBAI"
          status="On Time"
          icon={Truck}
        />
      </div>
    </div>
  );
};
