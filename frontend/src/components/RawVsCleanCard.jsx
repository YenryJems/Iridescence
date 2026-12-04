import React, { useState } from 'react';
import { Code2, Sparkles } from 'lucide-react';

export default function RawVsCleanCard({ preview }) {
  const [mode, setMode] = useState('clean');

  if (!preview || !preview.clean_sample || !preview.raw_sample) {
    return null;
  }

  const cleanEntries = Object.entries(preview.clean_sample);

  return (
    <div className="rounded-xl border border-[#DCE5DE] bg-white p-3.5 shadow-float-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-6 w-6 rounded-lg bg-[#E8F5EC] border border-[#C6E7D0] text-[#15803D] flex items-center justify-center shrink-0">
            {mode === 'clean' ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <Code2 className="h-3.5 w-3.5" />
            )}
          </span>
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-[#0F1F16] truncate">
              Data Cleanup Preview
            </h4>
            <p className="text-[11px] text-[#5B7063] truncate">
              {preview.dataset_name || 'Connected DS2 Offer'}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setMode('clean')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              mode === 'clean'
                ? 'bg-[#15803D] text-white'
                : 'text-[#42584B] hover:text-[#0F1F16]'
            }`}
          >
            Clean View
          </button>
          <button
            type="button"
            onClick={() => setMode('raw')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              mode === 'raw'
                ? 'bg-[#14532D] text-white'
                : 'text-[#42584B] hover:text-[#0F1F16]'
            }`}
          >
            Raw DS2 JSON
          </button>
        </div>
      </div>

      {mode === 'clean' ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {cleanEntries.map(([label, value]) => (
            <div
              key={label}
              className="rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] px-2.5 py-2"
            >
              <div className="text-[10px] font-medium text-[#5B7063] truncate" title={label}>
                {label}
              </div>
              <div
                className="mt-0.5 text-xs font-semibold text-[#0F1F16] font-mono tabular-nums truncate"
                title={String(value ?? '—')}
              >
                {value === null || value === undefined || value === ''
                  ? '—'
                  : Array.isArray(value)
                  ? value.join(', ')
                  : String(value)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <pre className="rounded-lg border border-[#DCE5DE] bg-[#0F1F16] text-[#E8F5EC] p-3 text-[11px] font-mono overflow-x-auto leading-relaxed">
          {JSON.stringify(preview.raw_sample, null, 2)}
        </pre>
      )}
    </div>
  );
}
