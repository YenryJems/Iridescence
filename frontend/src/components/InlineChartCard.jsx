import React, { useMemo, useState } from 'react';
import { BarChart3, AlignLeft, TrendingUp } from 'lucide-react';
import { getUiStrings } from '../utils/i18n.js';

function formatVal(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return '—';
  return Number.isInteger(n)
    ? n.toLocaleString()
    : n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export default function InlineChartCard({ chart, language = 'en' }) {
  const t = useMemo(() => getUiStrings(language), [language]);
  const [view, setView] = useState('column');
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const items = useMemo(() => {
    if (!chart || !Array.isArray(chart.items)) return [];
    return [...chart.items]
      .filter((it) => it && Number.isFinite(Number(it.value)))
      .map((it) => ({
        label: String(it.label || 'Item'),
        value: Number(it.value),
      }))
      .sort((a, b) => b.value - a.value);
  }, [chart]);

  const stats = useMemo(() => {
    if (items.length === 0) return null;
    const vals = items.map((i) => i.value);
    const max = Math.max(...vals);
    const min = Math.min(...vals);
    const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
    const topItem = items[0];
    const lowItem = items[items.length - 1];
    return { max, min, avg, topItem, lowItem };
  }, [items]);

  if (!chart || items.length < 2 || !stats) {
    return null;
  }

  const maxScale = Math.max(stats.max * 1.15, 1);
  const avgPct = Math.min(96, Math.max(4, (stats.avg / maxScale) * 100));
  const activeItem = hoveredIdx !== null ? items[hoveredIdx] : null;

  return (
    <div className="rounded-2xl border border-[#DCE5DE] bg-white p-4 shadow-float-sm space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-7 w-7 rounded-xl bg-[#E8F5EC] border border-[#C6E7D0] text-[#15803D] flex items-center justify-center shrink-0">
            <BarChart3 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-[#0F1F16] truncate leading-snug">
              {chart.title || 'Analytics Breakdown'}
            </h4>
            {chart.metric_label && (
              <p className="text-xs text-[#5B7063] truncate">{chart.metric_label}</p>
            )}
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setView('column')}
            title="Column chart"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors ${
              view === 'column'
                ? 'bg-white text-[#14532D] shadow-sm border border-[#C6E7D0]'
                : 'text-[#5B7063] hover:text-[#0F1F16]'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>{t.chartWord}</span>
          </button>
          <button
            type="button"
            onClick={() => setView('horizontal')}
            title="Ranked bars"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors ${
              view === 'horizontal'
                ? 'bg-white text-[#14532D] shadow-sm border border-[#C6E7D0]'
                : 'text-[#5B7063] hover:text-[#0F1F16]'
            }`}
          >
            <AlignLeft className="h-3.5 w-3.5" />
            <span>{t.barsWord}</span>
          </button>
        </div>
      </div>

      {/* Bklit-style Top Statistical Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-[#C6E7D0] bg-[#E8F5EC]/50 px-3 py-2">
          <div className="text-[11px] font-medium text-[#42584B] flex items-center gap-1">
            <TrendingUp className="h-3 w-3 text-[#15803D]" />
            <span>{t.highestWord}</span>
          </div>
          <div className="mt-0.5 text-sm font-bold text-[#14532D] font-mono tabular-nums truncate">
            {formatVal(stats.topItem.value)}
          </div>
          <div className="text-[11px] text-[#42584B] truncate">{stats.topItem.label}</div>
        </div>

        <div className="rounded-xl border border-[#DCE5DE] bg-[#F7FAF7] px-3 py-2">
          <div className="text-[11px] font-medium text-[#5B7063]">{t.averageWord}</div>
          <div className="mt-0.5 text-sm font-bold text-[#0F1F16] font-mono tabular-nums">
            {formatVal(stats.avg)}
          </div>
          <div className="text-[11px] text-[#5B7063]">{items.length} groups</div>
        </div>

        <div className="rounded-xl border border-[#DCE5DE] bg-[#F7FAF7] px-3 py-2">
          <div className="text-[11px] font-medium text-[#5B7063]">{t.lowestWord}</div>
          <div className="mt-0.5 text-sm font-bold text-[#0F1F16] font-mono tabular-nums truncate">
            {formatVal(stats.lowItem.value)}
          </div>
          <div className="text-[11px] text-[#5B7063] truncate">{stats.lowItem.label}</div>
        </div>
      </div>

      {view === 'column' ? (
        /* Bklit-inspired Interactive Vertical Column Chart */
        <div className="relative pt-7 pb-1">
          {/* Floating Interactive Hover Tooltip */}
          {activeItem && (
            <div className="absolute top-0 right-0 inline-flex items-center gap-2 rounded-full bg-[#0F1F16] text-white px-3 py-1 text-xs shadow-sm">
              <span className="font-semibold">{activeItem.label}</span>
              <span className="font-mono tabular-nums text-[#86EFAC] font-bold">
                {formatVal(activeItem.value)}
              </span>
              {stats.avg > 0 && (
                <span className="text-[11px] text-[#CBD5E1]">
                  ({activeItem.value >= stats.avg ? '+' : ''}
                  {Math.round(((activeItem.value - stats.avg) / stats.avg) * 100)}% vs avg)
                </span>
              )}
            </div>
          )}

          {/* Chart Canvas with Dashed Gridlines + Average Benchmark */}
          <div className="relative h-48 flex items-end gap-2.5 sm:gap-4 px-2 pt-2 border-b border-[#DCE5DE]">
            {/* Horizontal subtle gridlines */}
            {[25, 50, 75].map((pct) => (
              <div
                key={pct}
                className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-[#E8EFEA]"
                style={{ bottom: `${pct}%` }}
              />
            ))}

            {/* Average benchmark line */}
            <div
              className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-[#15803D]/45 z-10"
              style={{ bottom: `${avgPct}%` }}
            >
              <span className="absolute right-1 -top-4 text-[10px] font-semibold text-[#15803D] bg-white/90 px-1 rounded">
                Avg {formatVal(stats.avg)}
              </span>
            </div>

            {items.map((item, idx) => {
              const heightPct = Math.max(6, Math.min(100, (Math.abs(item.value) / maxScale) * 100));
              const isHovered = hoveredIdx === idx;
              const isDimmed = hoveredIdx !== null && !isHovered;
              const isLeader = idx === 0;

              return (
                <div
                  key={`${item.label}-${idx}`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="flex-1 min-w-0 h-full flex flex-col justify-end items-center group cursor-pointer z-20"
                >
                  <span
                    className={`mb-1 text-[11px] font-mono tabular-nums font-semibold transition-opacity ${
                      isHovered || isLeader
                        ? 'text-[#14532D] opacity-100'
                        : 'text-[#5B7063] opacity-80'
                    }`}
                  >
                    {formatVal(item.value)}
                  </span>
                  <div
                    className={`w-full max-w-[52px] rounded-t-xl transition-all duration-200 ${
                      isDimmed ? 'opacity-40' : 'opacity-100'
                    }`}
                    style={{
                      height: `${heightPct}%`,
                      background: isHovered
                        ? 'linear-gradient(180deg, #14532D 0%, #16A34A 100%)'
                        : isLeader
                        ? 'linear-gradient(180deg, #15803D 0%, #22C55E 100%)'
                        : 'linear-gradient(180deg, #22C55E 0%, #86EFAC 100%)',
                    }}
                  />
                </div>
              );
            })}
          </div>

          {/* X-Axis Labels */}
          <div className="flex items-start gap-2.5 sm:gap-4 px-2 pt-2">
            {items.map((item, idx) => (
              <div
                key={`lbl-${item.label}-${idx}`}
                className={`flex-1 min-w-0 text-center text-xs truncate transition-colors ${
                  hoveredIdx === idx
                    ? 'font-bold text-[#14532D]'
                    : 'font-medium text-[#42584B]'
                }`}
                title={item.label}
              >
                {item.label}
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Horizontal Ranked Bars View */
        <div className="space-y-3">
          {items.map((item, idx) => {
            const pct = Math.max(5, Math.min(100, (Math.abs(item.value) / Math.max(stats.max, 1)) * 100));
            return (
              <div key={`${item.label}-${idx}`} className="group">
                <div className="flex items-center justify-between gap-2 text-sm leading-snug mb-1.5">
                  <span className="font-medium text-[#0F1F16] truncate" title={item.label}>
                    {item.label}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[#14532D] shrink-0">
                    {formatVal(item.value)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#EEF4EF] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${pct}%`,
                      background:
                        idx === 0
                          ? 'linear-gradient(90deg, #15803D 0%, #22C55E 100%)'
                          : 'linear-gradient(90deg, #22C55E 0%, #86EFAC 100%)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
