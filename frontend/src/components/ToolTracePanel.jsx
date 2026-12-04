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
  X,
} from 'lucide-react';
import RawVsCleanCard from './RawVsCleanCard.jsx';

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
        container: 'bg-[#ECFDF3] border-[#BBF7D0] text-[#14532D]',
        pill: 'bg-white text-[#15803D] border-[#BBF7D0]',
        Icon: ShieldCheck,
        iconColor: 'text-[#15803D]',
      };
    case 'warning':
      return {
        container: 'bg-[#FFFBEB] border-[#FDE68A] text-[#78350F]',
        pill: 'bg-white text-[#B45309] border-[#FDE68A]',
        Icon: AlertTriangle,
        iconColor: 'text-[#B45309]',
      };
    case 'critical':
      return {
        container: 'bg-[#FFF1F2] border-[#FECDD3] text-[#881337]',
        pill: 'bg-white text-[#BE123C] border-[#FECDD3]',
        Icon: ShieldAlert,
        iconColor: 'text-[#BE123C]',
      };
    default:
      return {
        container: 'bg-[#F7FAF7] border-[#DCE5DE] text-[#0F1F16]',
        pill: 'bg-white text-[#42584B] border-[#DCE5DE]',
        Icon: ShieldCheck,
        iconColor: 'text-[#5B7063]',
      };
  }
}

function TraceCard({ trace, index }) {
  const [viewMode, setViewMode] = useState('table');
  const [flagsExpanded, setFlagsExpanded] = useState(true);

  const summary = trace.summary || trace.comparison || null;
  const pagination = trace.pagination || summary?.pagination || null;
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
    <article className="rounded-xl border border-[#DCE5DE] bg-white overflow-hidden">
      {/* Trace Header Metadata */}
      <div className="px-3.5 py-2.5 bg-[#F7FAF7] border-b border-[#DCE5DE] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#14532D] text-white font-mono text-[11px] font-medium">
              <Terminal className="h-3 w-3 text-[#86EFAC]" />
              {trace.tool || `tool_${index + 1}`}
            </span>

            {trace.source_mode && (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                  trace.source_mode === 'live'
                    ? 'bg-[#E8F5EC] text-[#14532D] border-[#C6E7D0]'
                    : 'bg-white text-[#42584B] border-[#DCE5DE]'
                }`}
              >
                {trace.source_mode}
              </span>
            )}

            {trace.status !== undefined && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                  isStatusOk
                    ? 'bg-[#ECFDF3] text-[#15803D] border-[#BBF7D0]'
                    : 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {String(trace.status)}
              </span>
            )}
          </div>

          {typeof trace.latency_ms === 'number' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-[#42584B]">
              <Clock className="h-3 w-3 text-[#5B7063]" />
              {trace.latency_ms.toFixed(1)} ms
            </span>
          )}
        </div>

        {(trace.dataset_name || trace.dataset_id || trace.endpoint) && (
          <div className="space-y-1">
            {(trace.dataset_name || trace.dataset_id) && (
              <div className="text-xs font-semibold text-[#0F1F16]">
                {trace.dataset_name || trace.dataset_id}
                {trace.dataset_name && trace.dataset_id && (
                  <span className="ml-1.5 font-mono font-normal text-[#5B7063]">
                    ({trace.dataset_id})
                  </span>
                )}
              </div>
            )}
            {trace.endpoint && (
              <div className="font-mono text-[11px] text-[#14532D] bg-white border border-[#DCE5DE] rounded-lg px-2 py-1 break-all">
                {trace.endpoint}
              </div>
            )}
            {pagination && (
              <div className="font-mono tabular-nums text-[11px] text-[#5B7063]">
                Page {pagination.page ?? 1} · Size {pagination.pageSize ?? '—'}
                {typeof pagination.total === 'number' ? ` · Total ${pagination.total.toLocaleString()}` : ''}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-3.5 space-y-3">
        {/* Data Quality Badge */}
        {quality && (
          <div className={`rounded-xl border p-3 ${qualityStyle.container}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <QualityIcon className={`h-4 w-4 ${qualityStyle.iconColor}`} />
                <span className="text-xs font-bold">Data Quality</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-semibold border ${qualityStyle.pill}`}
                >
                  {quality.score ?? '—'}/100
                </span>
              </div>

              {Array.isArray(quality.flags) && quality.flags.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFlagsExpanded((prev) => !prev)}
                  className="text-[11px] font-semibold underline underline-offset-2 opacity-85 hover:opacity-100"
                >
                  {flagsExpanded ? 'Hide flags' : `Show flags (${quality.flags.length})`}
                </button>
              )}
            </div>

            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] tabular-nums">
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
              <ul className="mt-2 pt-2 border-t border-current/15 space-y-1 text-[11px] list-disc list-inside">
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
          <span className="text-[11px] font-semibold text-[#5B7063]">
            Normalized Data Preview
          </span>
          <div className="inline-flex rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                viewMode === 'table'
                  ? 'bg-white text-[#14532D] shadow-float-sm'
                  : 'text-[#42584B] hover:text-[#0F1F16]'
              }`}
            >
              <TableIcon className="h-3 w-3" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('json')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                viewMode === 'json'
                  ? 'bg-white text-[#14532D] shadow-float-sm'
                  : 'text-[#42584B] hover:text-[#0F1F16]'
              }`}
            >
              <Code2 className="h-3 w-3" />
              <span>JSON</span>
            </button>
          </div>
        </div>

        {/* Preview Body */}
        {viewMode === 'json' ? (
          <pre className="rounded-xl bg-[#0F1F16] text-[#D1FAE5] p-3 text-[11px] font-mono overflow-x-auto max-h-64 leading-relaxed">
            {JSON.stringify(jsonPayload, null, 2)}
          </pre>
        ) : (
          <div className="space-y-3">
            {numericStats && Object.keys(numericStats).length > 0 && (
              <div>
                <div className="text-[11px] font-semibold text-[#42584B] mb-1.5">
                  Numeric Telemetry Summary
                </div>
                <div className="overflow-x-auto rounded-lg border border-[#DCE5DE]">
                  <table className="min-w-full text-[11px] text-left">
                    <thead className="bg-[#F7FAF7] text-[#42584B] border-b border-[#DCE5DE]">
                      <tr>
                        <th className="px-2.5 py-1.5 font-semibold">Metric</th>
                        <th className="px-2.5 py-1.5 font-semibold text-right">Min</th>
                        <th className="px-2.5 py-1.5 font-semibold text-right">Mean</th>
                        <th className="px-2.5 py-1.5 font-semibold text-right">Max</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE5DE]/60">
                      {Object.entries(numericStats).map(([metric, stats]) => (
                        <tr key={metric} className="hover:bg-[#F7FAF7]/70">
                          <td className="px-2.5 py-1.5 font-mono text-[#0F1F16]">{metric}</td>
                          <td className="px-2.5 py-1.5 text-right font-mono tabular-nums text-[#42584B]">
                            {formatStatNumber(stats?.min)}
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-mono tabular-nums font-semibold text-[#15803D]">
                            {formatStatNumber(stats?.mean)}
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-mono tabular-nums text-[#42584B]">
                            {formatStatNumber(stats?.max)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {sampleRows.length > 0 && sampleColumns.length > 0 && (
              <div>
                <div className="text-[11px] font-semibold text-[#42584B] mb-1.5">
                  Sample Records ({sampleRows.length})
                </div>
                <div className="overflow-x-auto rounded-lg border border-[#DCE5DE] max-h-52">
                  <table className="min-w-full text-[11px] text-left">
                    <thead className="bg-[#F7FAF7] text-[#42584B] border-b border-[#DCE5DE] sticky top-0">
                      <tr>
                        {sampleColumns.map((col) => (
                          <th key={col} className="px-2.5 py-1.5 font-semibold font-mono whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE5DE]/60">
                      {sampleRows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-[#F7FAF7]/70">
                          {sampleColumns.map((col) => (
                            <td
                              key={col}
                              className="px-2.5 py-1.5 font-mono tabular-nums text-[#42584B] whitespace-nowrap"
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

            {comparisonItems && comparisonItems.length > 0 && (
              <div>
                <div className="text-[11px] font-semibold text-[#42584B] mb-1.5">
                  Offers ({comparisonItems.length})
                </div>
                <div className="overflow-x-auto rounded-lg border border-[#DCE5DE] max-h-52">
                  <table className="min-w-full text-[11px] text-left">
                    <thead className="bg-[#F7FAF7] text-[#42584B] border-b border-[#DCE5DE]">
                      <tr>
                        {Object.keys(comparisonItems[0] || {}).map((col) => (
                          <th key={col} className="px-2.5 py-1.5 font-semibold font-mono whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE5DE]/60">
                      {comparisonItems.map((item, iIdx) => (
                        <tr key={iIdx} className="hover:bg-[#F7FAF7]/70">
                          {Object.keys(comparisonItems[0] || {}).map((col) => (
                            <td
                              key={col}
                              className="px-2.5 py-1.5 font-mono tabular-nums text-[#42584B] whitespace-nowrap"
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

            {(!numericStats || Object.keys(numericStats).length === 0) &&
              sampleRows.length === 0 &&
              (!comparisonItems || comparisonItems.length === 0) && (
                <div className="rounded-lg border border-dashed border-[#DCE5DE] bg-[#F7FAF7] px-3 py-2.5 text-xs text-[#5B7063]">
                  No tabular preview returned. Switch to{' '}
                  <button
                    type="button"
                    onClick={() => setViewMode('json')}
                    className="font-semibold text-[#15803D] underline"
                  >
                    JSON
                  </button>{' '}
                  to inspect raw data.
                </div>
              )}
          </div>
        )}
      </div>
    </article>
  );
}

export default function ToolTracePanel({
  toolTrace,
  rawVsClean = null,
  title = 'Sources & Data Audit',
  onClose,
}) {
  const traces = Array.isArray(toolTrace) ? toolTrace : [];

  return (
    <aside className="flex flex-col bg-white border-l border-[#E3EAE5] overflow-hidden h-full min-h-[420px]">
      <div className="px-4 py-3 border-b border-[#E3EAE5] bg-[#F4F7F5]/70 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Cpu className="h-4 w-4 text-[#15803D] shrink-0" />
          <h2 className="text-sm font-semibold text-[#0F1F16] truncate">
            {title}
          </h2>
          {traces.length > 0 && (
            <span className="font-mono tabular-nums px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E8F5EC] text-[#14532D] border border-[#C6E7D0]">
              {traces.length}
            </span>
          )}
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit panel"
            className="h-7 w-7 rounded-full flex items-center justify-center text-[#42584B] hover:bg-white hover:text-[#0F1F16] transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 bg-[#F4F7F5]/35">
        {rawVsClean && <RawVsCleanCard preview={rawVsClean} />}

        {traces.length === 0 && !rawVsClean ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-xs mx-auto py-8">
            <div className="h-11 w-11 rounded-2xl bg-[#E8F5EC] border border-[#C6E7D0] flex items-center justify-center mb-3">
              <Terminal className="h-5 w-5 text-[#15803D]" />
            </div>
            <h3 className="text-sm font-semibold text-[#0F1F16]">
              Connector Telemetry &amp; Audit
            </h3>
            <p className="text-xs text-[#5B7063] mt-1.5 leading-relaxed">
              DS2 Local Catalog endpoints, latency, data quality scores, and normalized
              Table/JSON previews will appear here when you inspect a reply.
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
