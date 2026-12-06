import React from 'react';
import { LucideIcon } from 'lucide-react';

interface FeatureCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  badge?: string;
  className?: string;
}

export const FeatureCard: React.FC<FeatureCardProps> = ({
  icon: Icon,
  title,
  description,
  badge,
  className = ''
}) => {
  return (
    <div
      className={`group relative p-2.5 sm:p-3 rounded-xl bg-[#07132e]/75 hover:bg-[#0b1a3d]/90 border border-cyan-500/25 hover:border-cyan-400/50 backdrop-blur-md transition-all duration-300 hover:shadow-xl hover:shadow-cyan-950/40 hover:-translate-y-0.5 flex flex-col justify-between min-h-[102px] ${className}`}
    >
      {/* Subtle glowing highlight */}
      <div className="absolute top-0 right-0 w-12 h-12 bg-gradient-to-bl from-cyan-400/10 via-transparent to-transparent rounded-tr-xl pointer-events-none group-hover:from-cyan-400/20 transition-all" />

      <div>
        {/* Cyan Glowing Icon */}
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-cyan-500/20 via-blue-500/20 to-transparent border border-cyan-400/30 text-cyan-400 group-hover:text-cyan-300 group-hover:scale-105 group-hover:border-cyan-400/60 transition-all flex items-center justify-center shadow-md shadow-cyan-950/30">
          <Icon className="w-3.5 h-3.5 drop-shadow-[0_0_6px_rgba(6,182,212,0.6)]" />
        </div>

        {/* Card Title */}
        <h4 className="text-xs font-bold text-white group-hover:text-cyan-200 transition-colors tracking-tight leading-snug mt-2">
          {title}
        </h4>

        {/* Description */}
        <p className="text-[11px] text-slate-300/85 leading-snug font-normal mt-0.5">
          {description}
        </p>
      </div>

      {badge && (
        <div className="mt-2">
          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30">
            {badge}
          </span>
        </div>
      )}
    </div>
  );
};
