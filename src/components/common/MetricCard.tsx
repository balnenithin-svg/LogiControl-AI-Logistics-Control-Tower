import React from 'react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: {
    value: string;
    isPositive?: boolean;
    isNeutral?: boolean;
  };
  icon?: React.ReactNode;
  dataSource?: 'DataCo' | 'Orders' | 'Monitors' | 'Train';
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  trend,
  icon,
  dataSource
}) => {
  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs hover:border-slate-300 transition-colors">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">{title}</span>
            {dataSource && (
              <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                {dataSource}
              </span>
            )}
          </div>
          <div className="text-2xl font-bold tracking-tight text-slate-900 font-sans">
            {value}
          </div>
        </div>
        {icon && (
          <div className="p-2.5 rounded-lg bg-blue-50/80 text-blue-600 border border-blue-100/60">
            {icon}
          </div>
        )}
      </div>

      {(trend || subtitle) && (
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
          {trend && (
            <div className="flex items-center gap-1.5">
              <span
                className={`font-medium ${
                  trend.isNeutral
                    ? 'text-slate-500'
                    : trend.isPositive
                    ? 'text-emerald-600'
                    : 'text-rose-600'
                }`}
              >
                {trend.value}
              </span>
              <span className="text-slate-400">vs target</span>
            </div>
          )}
          {subtitle && (
            <span className="text-slate-400 text-right truncate ml-auto">{subtitle}</span>
          )}
        </div>
      )}
    </div>
  );
};
