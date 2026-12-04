import React from 'react';

const TONE_STYLES = {
  good: 'border-[#C6E7D0] bg-[#E8F5EC]/60 text-[#14532D]',
  warning: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  critical: 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]',
  neutral: 'border-[#DCE5DE] bg-[#F7FAF7] text-[#0F1F16]',
};

export default function QuickMetricsStrip({ cards }) {
  if (!Array.isArray(cards) || cards.length === 0) return null;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {cards.slice(0, 4).map((card, idx) => {
        const tone = TONE_STYLES[card.tone] || TONE_STYLES.neutral;
        return (
          <div
            key={`${card.label}-${idx}`}
            className={`rounded-xl border px-3 py-2.5 ${tone}`}
          >
            <div className="text-[11px] font-medium opacity-80 truncate" title={card.label}>
              {card.label}
            </div>
            <div className="mt-0.5 text-sm font-bold leading-snug truncate" title={String(card.value)}>
              {card.value}
            </div>
            {card.hint && (
              <div className="mt-0.5 text-[11px] opacity-75 truncate" title={card.hint}>
                {card.hint}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
