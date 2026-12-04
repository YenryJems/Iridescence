import React from 'react';
import { BarChart3 } from 'lucide-react';

export default function InlineChartCard({ chart }) {
  if (!chart || !Array.isArray(chart.items) || chart.items.length < 2) {
    return null;
  }

  const numericValues = chart.items
    .map((item) => Number(item?.value))
    .filter((n) => Number.isFinite(n));
  const maxVal = Math.max(...numericValues, 1);

  return (
    <div className="rounded-xl border border-[#DCE5DE] bg-white p-3.5 shadow-float-sm">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-6 w-6 rounded-lg bg-[#E8F5EC] border border-[#C6E7D0] text-[#15803D] flex items-center justify-center shrink-0">
            <BarChart3 className="h-3.5 w-3.5" />
          </span>
          <h4 className="text-sm font-bold text-[#0F1F16] truncate leading-snug">
            {chart.title || 'Visual Breakdown'}
          </h4>
        </div>
        {chart.metric_label && (
          <span className="shrink-0 text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#F7FAF7] text-[#42584B] border border-[#DCE5DE]">
            {chart.metric_label}
          </span>
        )}
      </div>

      <div className="space-y-3">
        {chart.items.map((item, idx) => {
          const val = Number(item?.value ?? 0);
          const pct = Math.max(4, Math.min(100, (Math.abs(val) / maxVal) * 100));
          const formatted = Number.isInteger(val)
            ? val.toLocaleString()
            : val.toLocaleString(undefined, { maximumFractionDigits: 2 });

          return (
            <div key={`${item.label}-${idx}`} className="group">
              <div className="flex items-center justify-between gap-2 text-sm leading-snug mb-1.5">
                <span className="font-medium text-[#0F1F16] truncate" title={item.label}>
                  {item.label}
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#14532D] shrink-0">
                  {formatted}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#EEF4EF] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#16A34A] group-hover:bg-[#15803D] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
