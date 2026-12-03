import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  ShieldAlert,
  ShieldCheck,
  Table as TableIcon,
  Terminal,
} from 'lucide-react';

function formatCellValue(value) {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

function formatStatNumber(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—';
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function getQualityBadgeStyle(status) {
  switch (status) {
    case 'good':
      return {
        container: 'bg-emerald-50 border-emerald-200 text-emerald-900',
        pill: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        Icon: ShieldCheck,
        iconColor: 'text-emerald-600',
      };
    case 'warning':
      return {
        container: 'bg-amber-50 border-amber-200 text-amber-900',
        pill: 'bg-amber-100 text-amber-800 border-amber-300',
        Icon: AlertTriangle,
        iconColor: 'text-amber-600',
      };
    case 'critical':
      return {
        container: 'bg-rose-50 border-rose-200 text-rose-900',
        pill: 'bg-rose-100 text-rose-800 border-rose-300',
        Icon: ShieldAlert,
        iconColor: 'text-rose-600',
      };
    default:
      return {
        container: 'bg-slate-50 border-slate-200 text-slate-800',
        pill: 'bg-slate-100 text-slate-700 border-slate-300',
        Icon: ShieldCheck,
        iconColor: 'text-slate-600',
      };
  }
}

function TraceCard({ trace, index }) {
  const [viewMode, setViewMode] = useState('table');
  const [flagsExpanded, setFlagsExpanded] = useState(true);

  const summary = trace.summary || trace.comparison || null;
  const numericStats = summary?.numeric_stats || null;
  const sampleRows = Array.isArray(summary?.sample_rows) ? summary.sample_rows : [];
  const comparisonItems = Array.isArray(summary?.datasets)
    ? summary.datasets
    : Array.isArray(trace.datasets)
      ? trace.datasets
      : null;

  const sampleColumns = (() => {
    if (sampleRows.length === 0) return [];
    const seen = new Set();
    const cols = [];
    if (Array.isArray(summary?.columns)) {
      summary.columns.forEach((col) => {
        if (!seen.has(col)) {
          seen.add(col);
          cols.push(col);
        }
      });
    }
    sampleRows.forEach((row) => {
      if (row && typeof row === 'object') {
        Object.keys(row).forEach((key) => {
          if (!seen.has(key)) {
            seen.add(key);
            cols.push(key);
          }
        });
      }
    });
    return cols;
  })();

  const quality = trace.quality || null;
  const qualityStyle = getQualityBadgeStyle(quality?.status);
  const QualityIcon = qualityStyle.Icon;

  const isStatusOk = String(trace.status || '').toLowerCase() === 'ok' || trace.status === 200;
  const jsonPayload = summary || trace;

  return (
    <article className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Trace Header Metadata */}
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 text-white font-mono text-xs font-medium">
              <Terminal className="h-3 w-3 text-emerald-400" />
              {trace.tool || `tool_${index + 1}`}
            </span>

            {trace.source_mode && (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                  trace.source_mode === 'live'
                    ? 'bg-teal-50 text-teal-800 border-teal-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {trace.source_mode}
              </span>
            )}

            {trace.status !== undefined && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                  isStatusOk
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {String(trace.status)}
              </span>
            )}
          </div>

          {typeof trace.latency_ms === 'number' && (
            <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-600">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              {trace.latency_ms.toFixed(1)} ms
            </span>
          )}
        </div>

        {(trace.dataset_name || trace.dataset_id || trace.endpoint) && (
          <div className="space-y-0.5">
            {(trace.dataset_name || trace.dataset_id) && (
              <div className="text-sm font-semibold text-slate-900">
                {trace.dataset_name || trace.dataset_id}
                {trace.dataset_name && trace.dataset_id && (
                  <span className="ml-2 text-xs font-mono font-normal text-slate-500">
                    ({trace.dataset_id})
                  </span>
                )}
              </div>
            )}
            {trace.endpoint && (
              <div className="font-mono text-xs text-teal-800 bg-teal-50/70 border border-teal-200/70 rounded px-2 py-1 break-all">
                {trace.endpoint}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-4 space-y-3.5">
        {/* Data Quality Badge */}
        {quality && (
          <div className={`rounded-xl border p-3 ${qualityStyle.container}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QualityIcon className={`h-4 w-4 ${qualityStyle.iconColor}`} />
                <span className="text-xs font-bold uppercase tracking-wide">
                  Data Quality
                </span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${qualityStyle.pill}`}>
                  Score: {quality.score ?? '—'}/100
                </span>
              </div>

              {Array.isArray(quality.flags) && quality.flags.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFlagsExpanded((prev) => !prev)}
                  className="text-xs font-medium underline underline-offset-2 opacity-80 hover:opacity-100"
                >
                  {flagsExpanded ? 'Hide flags' : `Show flags (${quality.flags.length})`}
                </button>
              )}
            </div>

            <div className="mt-2 flex flex-wrap gap-3 text-xs">
              <span>
                Missing: <strong>{quality.missing_count ?? 0}</strong>
              </span>
              <span>
                Stale: <strong>{quality.stale_count ?? 0}</strong>
              </span>
              <span>
                Outliers: <strong>{quality.outlier_count ?? 0}</strong>
              </span>
              {typeof quality.record_count === 'number' && (
                <span>
                  Records: <strong>{quality.record_count}</strong>
                </span>
              )}
            </div>

            {flagsExpanded && Array.isArray(quality.flags) && quality.flags.length > 0 && (
              <ul className="mt-2 pt-2 border-t border-current/15 space-y-1 text-xs list-disc list-inside">
                {quality.flags.map((flag, fIdx) => (
                  <li key={fIdx} className="leading-snug">
                    {flag}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Preview Header with Table | JSON Toggle */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Normalized Data Preview
          </span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('json')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                viewMode === 'json'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>JSON</span>
            </button>
          </div>
        </div>

        {/* Preview Body */}
        {viewMode === 'json' ? (
          <pre className="rounded-xl bg-slate-950 text-emerald-100 p-3 text-xs font-mono overflow-x-auto max-h-72 leading-relaxed">
            {JSON.stringify(jsonPayload, null, 2)}
          </pre>
        ) : (
          <div className="space-y-3">
            {/* Numeric Stats Table */}
            {numericStats && Object.keys(numericStats).length > 0 && (
              <div>
                <div className="text-xs font-medium text-slate-600 mb-1.5">
                  Numeric Telemetry Summary
                </div>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="min-w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Metric</th>
                        <th className="px-3 py-2 font-semibold text-right">Min</th>
                        <th className="px-3 py-2 font-semibold text-right">Mean</th>
                        <th className="px-3 py-2 font-semibold text-right">Max</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {Object.entries(numericStats).map(([metric, stats]) => (
                        <tr key={metric} className="hover:bg-slate-50/70">
                          <td className="px-3 py-1.5 font-mono text-slate-800">{metric}</td>
                          <td className="px-3 py-1.5 text-right font-mono text-slate-700">
                            {formatStatNumber(stats?.min)}
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono font-semibold text-emerald-700">
                            {formatStatNumber(stats?.mean)}
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono text-slate-700">
                            {formatStatNumber(stats?.max)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Dynamic Sample Rows Table */}
            {sampleRows.length > 0 && sampleColumns.length > 0 && (
              <div>
                <div className="text-xs font-medium text-slate-600 mb-1.5">
                  Sample Records ({sampleRows.length})
                </div>
                <div className="overflow-x-auto rounded-lg border border-slate-200 max-h-60">
                  <table className="min-w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
                      <tr>
                        {sampleColumns.map((col) => (
                          <th key={col} className="px-3 py-2 font-semibold font-mono whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sampleRows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50/70">
                          {sampleColumns.map((col) => (
                            <td
                              key={col}
                              className="px-3 py-1.5 font-mono text-slate-700 whitespace-nowrap"
                            >
                              {formatCellValue(row?.[col])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Dynamic Dataset List / Comparison Fallback Table */}
            {comparisonItems && comparisonItems.length > 0 && (
              <div>
                <div className="text-xs font-medium text-slate-600 mb-1.5">
                  Datasets ({comparisonItems.length})
                </div>
                <div className="overflow-x-auto rounded-lg border border-slate-200 max-h-60">
                  <table className="min-w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        {Object.keys(comparisonItems[0] || {}).map((col) => (
                          <th key={col} className="px-3 py-2 font-semibold font-mono whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {comparisonItems.map((item, iIdx) => (
                        <tr key={iIdx} className="hover:bg-slate-50/70">
                          {Object.keys(comparisonItems[0] || {}).map((col) => (
                            <td
                              key={col}
                              className="px-3 py-1.5 font-mono text-slate-700 whitespace-nowrap"
                            >
                              {formatCellValue(item?.[col])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Empty Table Fallback */}
            {(!numericStats || Object.keys(numericStats).length === 0) &&
              sampleRows.length === 0 &&
              (!comparisonItems || comparisonItems.length === 0) && (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-500">
                  No tabular numeric stats or sample rows returned for this tool call. Switch to{' '}
                  <button
                    type="button"
                    onClick={() => setViewMode('json')}
                    className="font-semibold text-teal-700 underline"
                  >
                    JSON
                  </button>{' '}
                  to inspect the raw payload.
                </div>
              )}
          </div>
        )}
      </div>
    </article>
  );
}

export default function ToolTracePanel({ toolTrace }) {
  const traces = Array.isArray(toolTrace) ? toolTrace : [];

  return (
    <aside className="flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden h-full min-h-[540px]">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-teal-600" />
          <h2 className="text-sm font-bold text-slate-900">DS2 Connector Tool Trace</h2>
        </div>
        {traces.length > 0 && (
          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200">
            {traces.length} {traces.length === 1 ? 'Call' : 'Calls'}
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/40">
        {traces.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto py-10">
            <div className="h-12 w-12 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center mb-3">
              <Terminal className="h-6 w-6 text-teal-600" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              Live Connector Telemetry &amp; Quality Audit
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1.5 leading-relaxed">
              DS2 Connector calls, data quality scores and flags, and normalized data
              previews (Table &amp; JSON) from the latest assistant response will appear
              here automatically.
            </p>
          </div>
        ) : (
          traces.map((trace, idx) => (
            <TraceCard
              key={`${trace.tool || 'trace'}-${trace.dataset_id || idx}-${idx}`}
              trace={trace}
              index={idx}
            />
          ))
        )}
      </div>
    </aside>
  );
}
