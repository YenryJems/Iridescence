import React, { useState } from 'react';
import { Check, ListChecks } from 'lucide-react';
import { getUiStrings } from '../utils/i18n.js';

const URGENCY_BADGE = {
  now: {
    key: 'urgencyNow',
    classes: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
  },
  today: {
    key: 'urgencyToday',
    classes: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  },
  monitor: {
    key: 'urgencyMonitor',
    classes: 'bg-[#ECFDF3] text-[#15803D] border-[#BBF7D0]',
  },
};

export default function ActionChecklist({ items, language = 'en' }) {
  const [checkedMap, setCheckedMap] = useState({});
  const t = getUiStrings(language);

  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  const toggleItem = (idx) => {
    setCheckedMap((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div className="rounded-xl border border-[#DCE5DE] bg-white overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-[#DCE5DE] bg-[#F7FAF7] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#0F1F16]">
          <ListChecks className="h-3.5 w-3.5 text-[#15803D]" />
          <span>{t.actionChecklistTitle}</span>
        </div>
        <span className="text-[11px] text-[#5B7063] tabular-nums">
          {Object.values(checkedMap).filter(Boolean).length}/{items.length} {t.doneWord}
        </span>
      </div>

      <ul className="divide-y divide-[#DCE5DE]/70">
        {items.map((item, idx) => {
          const isChecked = Boolean(checkedMap[idx]);
          const badge = URGENCY_BADGE[String(item.urgency || 'monitor').toLowerCase()] || URGENCY_BADGE.monitor;

          return (
            <li key={`${item.title}-${idx}`}>
              <button
                type="button"
                onClick={() => toggleItem(idx)}
                className="w-full text-left px-3.5 py-2.5 flex items-start gap-3 hover:bg-[#F7FAF7] transition-colors"
              >
                <span
                  className={`mt-0.5 h-4 w-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                    isChecked
                      ? 'bg-[#15803D] border-[#15803D] text-white'
                      : 'bg-white border-[#B9C9BD] text-transparent'
                  }`}
                >
                  <Check className="h-3 w-3 stroke-[2.5]" />
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide border ${badge.classes}`}
                    >
                      {t[badge.key]}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        isChecked ? 'line-through text-[#5B7063]' : 'text-[#0F1F16]'
                      }`}
                    >
                      {item.title}
                    </span>
                  </div>
                  {item.detail && (
                    <p
                      className={`mt-1 text-xs leading-relaxed ${
                        isChecked ? 'text-[#5B7063]/80 line-through' : 'text-[#42584B]'
                      }`}
                    >
                      {item.detail}
                    </p>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
