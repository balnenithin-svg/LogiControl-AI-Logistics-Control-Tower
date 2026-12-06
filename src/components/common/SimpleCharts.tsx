import React, { useState } from 'react';

// 1. Grouped / Dual Bar Chart (e.g. Total Orders vs Delayed Orders by Shipping Mode)
interface GroupedBarData {
  label: string;
  value1: number;
  value2: number;
  label1: string;
  label2: string;
}

export const GroupedBarChart: React.FC<{
  data: GroupedBarData[];
  height?: number;
}> = ({ data, height = 240 }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return <div className="h-48 flex items-center justify-center text-xs text-slate-400">No chart data available</div>;
  }

  const maxValue = Math.max(...data.map(d => Math.max(d.value1, d.value2, 1)));
  const chartHeight = height - 50;

  return (
    <div className="w-full">
      <div className="flex items-center justify-end gap-4 text-xs mb-3 text-slate-600">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-xs bg-blue-600 inline-block" />
          <span>{data[0]?.label1 || 'Total Orders'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-xs bg-rose-500 inline-block" />
          <span>{data[0]?.label2 || 'Delayed Orders'}</span>
        </div>
      </div>

      <div className="relative" style={{ height: `${height}px` }}>
        {/* Y Axis Guide Lines */}
        <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-8 text-[10px] text-slate-400">
          <div className="border-b border-slate-100 flex justify-between pr-2"><span>{maxValue}</span></div>
          <div className="border-b border-slate-100 flex justify-between pr-2"><span>{Math.round(maxValue * 0.5)}</span></div>
          <div className="border-b border-slate-100 flex justify-between pr-2"><span>0</span></div>
        </div>

        {/* Bars Container */}
        <div className="absolute inset-0 flex items-end justify-around pb-8 pt-4 px-4 gap-4">
          {data.map((item, idx) => {
            const h1 = (item.value1 / maxValue) * chartHeight;
            const h2 = (item.value2 / maxValue) * chartHeight;
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={item.label}
                className="flex-1 flex flex-col items-center justify-end h-full relative cursor-pointer group"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {/* Tooltip */}
                {isHovered && (
                  <div className="absolute -top-10 z-20 bg-slate-900 text-white text-[11px] py-1 px-2.5 rounded shadow-lg whitespace-nowrap pointer-events-none">
                    <span className="font-semibold">{item.label}</span>: {item.label1}: {item.value1} | {item.label2}: {item.value2}
                  </div>
                )}

                <div className="flex items-end gap-1.5 w-full max-w-[64px] justify-center">
                  <div
                    className="w-1/2 bg-blue-600 rounded-t-xs hover:bg-blue-700 transition-all"
                    style={{ height: `${Math.max(h1, 4)}px` }}
                  />
                  <div
                    className="w-1/2 bg-rose-500 rounded-t-xs hover:bg-rose-600 transition-all"
                    style={{ height: `${Math.max(h2, 4)}px` }}
                  />
                </div>

                {/* X Axis Label */}
                <div className="absolute -bottom-6 text-[11px] font-medium text-slate-500 truncate max-w-[85px] text-center">
                  {item.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// 2. Horizontal Bar Chart (e.g. Orders by Country, Delayed Orders by City)
interface HorizontalBarItem {
  label: string;
  value: number;
  secondaryText?: string;
  color?: string;
}

export const HorizontalBarChart: React.FC<{
  data: HorizontalBarItem[];
  valuePrefix?: string;
  valueSuffix?: string;
}> = ({ data, valuePrefix = '', valueSuffix = '' }) => {
  if (!data || data.length === 0) {
    return <div className="h-40 flex items-center justify-center text-xs text-slate-400">No records found</div>;
  }

  const maxValue = Math.max(...data.map(d => d.value), 1);

  return (
    <div className="space-y-3">
      {data.map((item, idx) => {
        const percent = Math.round((item.value / maxValue) * 100);
        return (
          <div key={idx} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 truncate max-w-[200px]" title={item.label}>
                {item.label}
              </span>
              <div className="flex items-center gap-2">
                {item.secondaryText && <span className="text-slate-400 text-[11px]">{item.secondaryText}</span>}
                <span className="font-semibold text-slate-900 font-mono">
                  {valuePrefix}{item.value.toLocaleString()}{valueSuffix}
                </span>
              </div>
            </div>
            <div className="w-full bg-slate-100 rounded-sm h-2 overflow-hidden">
              <div
                className={`h-full rounded-sm transition-all duration-500 ${item.color || 'bg-blue-600'}`}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

// 3. Status Donut / Distribution Bar (Orders by Delivery Status)
interface StatusDistItem {
  status: string;
  count: number;
  percentage: number;
  colorClass: string;
}

export const DeliveryStatusDistribution: React.FC<{
  data: StatusDistItem[];
}> = ({ data }) => {
  const total = data.reduce((acc, curr) => acc + curr.count, 0);

  return (
    <div className="space-y-4">
      {/* Segmented Bar */}
      <div className="h-4 w-full bg-slate-100 rounded-sm overflow-hidden flex">
        {data.map((item, idx) => {
          if (item.count === 0) return null;
          return (
            <div
              key={idx}
              className={`h-full transition-all duration-300 ${item.colorClass}`}
              style={{ width: `${item.percentage}%` }}
              title={`${item.status}: ${item.count} (${item.percentage}%)`}
            />
          );
        })}
      </div>

      {/* Legend & Breakdown */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        {data.map((item, idx) => (
          <div key={idx} className="flex items-center justify-between p-2 rounded bg-slate-50 border border-slate-100">
            <div className="flex items-center gap-2 truncate">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.colorClass}`} />
              <span className="text-slate-600 truncate">{item.status}</span>
            </div>
            <div className="text-right shrink-0">
              <span className="font-semibold text-slate-900 font-mono">{item.count}</span>
              <span className="text-[10px] text-slate-400 ml-1">({item.percentage}%)</span>
            </div>
          </div>
        ))}
      </div>
      <div className="text-right text-[11px] text-slate-400">
        Total Evaluated Orders: <span className="font-mono font-medium text-slate-600">{total}</span>
      </div>
    </div>
  );
};

// 4. Regional Sales & Profit Comparison (Sales and Profit by Region)
interface RegionMetric {
  region: string;
  sales: number;
  profit: number;
}

export const RegionalSalesProfitChart: React.FC<{
  data: RegionMetric[];
}> = ({ data }) => {
  if (!data || data.length === 0) {
    return <div className="h-44 flex items-center justify-center text-xs text-slate-400">No regional data available</div>;
  }

  const maxSales = Math.max(...data.map(d => d.sales), 1);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-end gap-4 text-xs text-slate-600">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-xs bg-blue-600 inline-block" />
          <span>Sales ($)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-xs bg-emerald-500 inline-block" />
          <span>Profit ($)</span>
        </div>
      </div>

      {data.map((item, idx) => {
        const salesPct = (item.sales / maxSales) * 100;
        const profitPct = Math.max((Math.abs(item.profit) / maxSales) * 100, 2);

        return (
          <div key={idx} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">{item.region}</span>
              <div className="space-x-2 font-mono text-[11px]">
                <span className="text-blue-700 font-medium">${Math.round(item.sales).toLocaleString()}</span>
                <span className="text-slate-300">|</span>
                <span className={item.profit >= 0 ? 'text-emerald-700 font-medium' : 'text-rose-600 font-medium'}>
                  ${Math.round(item.profit).toLocaleString()}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <div className="flex-1 bg-slate-100 rounded-sm h-2 overflow-hidden flex gap-0.5">
                <div
                  className="h-full bg-blue-600 rounded-sm"
                  style={{ width: `${salesPct}%` }}
                />
              </div>
              <div className="w-24 bg-slate-100 rounded-sm h-2 overflow-hidden">
                <div
                  className={`h-full rounded-sm ${item.profit >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                  style={{ width: `${profitPct}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
