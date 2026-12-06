import React from 'react';

export type LogisticsStatus = 'On Time' | 'In Transit' | 'Delayed' | 'Dispatched' | 'Customs Clear';

interface StatusIndicatorProps {
  location: string;
  status: LogisticsStatus;
  eta?: string;
  className?: string;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  location,
  status,
  eta,
  className = ''
}) => {
  const getStatusConfig = () => {
    switch (status) {
      case 'On Time':
        return {
          dotColor: 'bg-emerald-400',
          pingColor: 'bg-emerald-500',
          textColor: 'text-emerald-300',
          badgeBg: 'bg-emerald-950/40 border-emerald-500/30'
        };
      case 'In Transit':
        return {
          dotColor: 'bg-cyan-400',
          pingColor: 'bg-cyan-500',
          textColor: 'text-cyan-300',
          badgeBg: 'bg-cyan-950/40 border-cyan-500/30'
        };
      case 'Delayed':
        return {
          dotColor: 'bg-amber-400',
          pingColor: 'bg-amber-500',
          textColor: 'text-amber-300',
          badgeBg: 'bg-amber-950/40 border-amber-500/30'
        };
      default:
        return {
          dotColor: 'bg-blue-400',
          pingColor: 'bg-blue-500',
          textColor: 'text-blue-300',
          badgeBg: 'bg-blue-950/40 border-blue-500/30'
        };
    }
  };

  const config = getStatusConfig();

  return (
    <div
      className={`inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full border backdrop-blur-md shadow-lg shadow-black/30 transition-all hover:scale-105 duration-300 ${config.badgeBg} ${className}`}
    >
      <span className="relative flex h-2 w-2">
        <span
          className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${config.pingColor}`}
        />
        <span
          className={`relative inline-flex rounded-full h-2 w-2 ${config.dotColor}`}
        />
      </span>
      <div className="flex items-center gap-1.5 text-xs font-mono">
        <span className="font-semibold text-slate-200">{location}</span>
        <span className="text-slate-500">—</span>
        <span className={`font-medium ${config.textColor}`}>{status}</span>
        {eta && <span className="text-[10px] text-slate-400 font-sans ml-1">({eta})</span>}
      </div>
    </div>
  );
};
