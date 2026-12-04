import React from 'react';
import { Award, ArrowUpRight } from 'lucide-react';

export default function RankedFieldsCard({ rankedList, onAskItem }) {
  if (!rankedList || !Array.isArray(rankedList.items) || rankedList.items.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-[#DCE5DE] bg-white p-3.5 shadow-float-sm">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-6 w-6 rounded-lg bg-[#E8F5EC] border border-[#C6E7D0] text-[#15803D] flex items-center justify-center shrink-0">
            <Award className="h-3.5 w-3.5" />
          </span>
          <h4 className="text-sm font-bold text-[#0F1F16] truncate">
            {rankedList.title || 'Top Ranked'}
          </h4>
        </div>
        {rankedList.subtitle && (
          <span className="text-xs text-[#5B7063] shrink-0">{rankedList.subtitle}</span>
        )}
      </div>

      <div className="divide-y divide-[#F0F4F1]">
        {rankedList.items.slice(0, 5).map((item, idx) => (
          <div
            key={`${item.label}-${idx}`}
            className="py-2 flex items-center justify-between gap-3 text-sm"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-6 w-6 rounded-full bg-[#F4F7F5] border border-[#DCE5DE] text-[#14532D] text-xs font-bold flex items-center justify-center shrink-0">
                #{idx + 1}
              </span>
              <div className="min-w-0">
                <div className="font-semibold text-[#0F1F16] truncate">{item.label}</div>
                {item.detail && (
                  <div className="text-xs text-[#5B7063] truncate">{item.detail}</div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="font-semibold text-[#14532D] text-sm">{item.value}</span>
              {onAskItem && item.follow_up && (
                <button
                  type="button"
                  onClick={() => onAskItem(item.follow_up)}
                  title={`Ask about ${item.label}`}
                  className="p-1 rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] hover:bg-[#E8F5EC] text-[#15803D] transition-colors"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
