import React from 'react';
import { GitCompareArrows } from 'lucide-react';

export default function ComparisonMatrixCard({ matrix }) {
  if (!matrix || !Array.isArray(matrix.rows) || matrix.rows.length === 0) {
    return null;
  }

  const entities = Array.isArray(matrix.entities) ? matrix.entities : [];

  return (
    <div className="rounded-xl border border-[#DCE5DE] bg-white overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-[#DCE5DE] bg-[#F7FAF7] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#0F1F16]">
          <GitCompareArrows className="h-3.5 w-3.5 text-[#15803D]" />
          <span>{matrix.title || 'Cross-Offer Comparison'}</span>
        </div>
        <span className="text-[11px] text-[#5B7063] tabular-nums">
          {entities.length} offers compared
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-xs text-left">
          <thead className="border-b border-[#DCE5DE] text-[#42584B] bg-[#F7FAF7]/60">
            <tr>
              <th className="px-3.5 py-2 font-semibold">Metric</th>
              {entities.map((entity) => (
                <th
                  key={entity}
                  className="px-3.5 py-2 font-semibold font-mono text-[#14532D] whitespace-nowrap"
                >
                  {entity}
                </th>
              ))}
              <th className="px-3.5 py-2 font-semibold text-right">Delta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE5DE]/70">
            {matrix.rows.map((row, idx) => {
              const numericValues = entities
                .map((e) => row.values?.[e])
                .filter((v) => typeof v === 'number' && Number.isFinite(v));
              const maxVal = numericValues.length > 0 ? Math.max(...numericValues, 1) : 1;

              return (
                <tr key={`${row.metric}-${idx}`} className="hover:bg-[#F7FAF7]/70">
                  <td className="px-3.5 py-2.5 font-medium text-[#0F1F16] whitespace-nowrap">
                    {row.metric}
                  </td>
                  {entities.map((entity) => {
                    const val = row.values?.[entity];
                    const isNum = typeof val === 'number' && Number.isFinite(val);
                    const pct = isNum && maxVal > 0 ? Math.max(8, Math.round((val / maxVal) * 100)) : 0;

                    return (
                      <td key={entity} className="px-3.5 py-2.5 min-w-[110px]">
                        <div className="font-mono tabular-nums font-semibold text-[#0F1F16]">
                          {val ?? '—'}
                        </div>
                        {isNum && (
                          <div className="mt-1 h-1.5 w-full rounded-full bg-[#E8F5EC] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#16A34A]"
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    {row.delta_label ? (
                      <span className="inline-block font-mono tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E8F5EC] text-[#14532D] border border-[#C6E7D0]">
                        {row.delta_label}
                      </span>
                    ) : (
                      <span className="text-[#5B7063]">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
