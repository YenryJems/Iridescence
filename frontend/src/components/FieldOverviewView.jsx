import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  Eye,
  GitCompareArrows,
  Loader2,
  MapPin,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import GeoMapCard from './GeoMapCard.jsx';
import { buildOverviewGeoMap } from '../utils/deriveReplyExtras.js';
import { buildPersonaOverviewPrompts, getUiStrings } from '../utils/i18n.js';

function formatReadingValue(val) {
  if (typeof val !== 'number' || Number.isNaN(val)) return '—';
  if (Math.abs(val) >= 100) return val.toFixed(0);
  if (Number.isInteger(val)) return String(val);
  return val.toFixed(1);
}

function getHealthBadgeStyle(status) {
  switch (status) {
    case 'critical':
      return {
        badge: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
        Icon: ShieldAlert,
      };
    case 'warning':
      return {
        badge: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
        Icon: AlertTriangle,
      };
    default:
      return {
        badge: 'bg-[#ECFDF3] text-[#15803D] border-[#BBF7D0]',
        Icon: ShieldCheck,
      };
  }
}

function buildPersonaOfferPrompt(persona, ds) {
  const label = ds?.name || ds?.id;
  if (persona === 'analyst') {
    return `Analyze statistical metrics, outliers, and data quality for ${label}`;
  }
  if (persona === 'city_officer') {
    return `Summarize regional status, volume, and DS2 agreement details for ${label}`;
  }
  return `What do the latest readings say for ${label}, and what should I check in the field?`;
}

function buildPersonaAlertPrompt(persona, alert) {
  if (persona === 'analyst') {
    return `Investigate "${alert.detail}" in ${alert.datasetName} (${alert.datasetId}) and check sensor statistics`;
  }
  if (persona === 'city_officer') {
    return `Assess regional impact of "${alert.detail}" in ${alert.datasetName}`;
  }
  return `Explain "${alert.detail}" in ${alert.datasetName} in plain language and tell me what action to take`;
}

export default function FieldOverviewView({
  datasets,
  datasetsLoading,
  inspectedById,
  inspectingIds,
  lastScannedAt,
  onRefreshOverview,
  onScanSingleOffer,
  onSendMessage,
  onInspectOffer,
  onOpenOffersView,
  persona,
  language,
}) {
  const [quickInput, setQuickInput] = useState('');
  const t = useMemo(() => getUiStrings(language), [language]);
  const subtitle = t.personaSubtitles?.[persona] || t.personaSubtitles?.field_operator;
  const isScanning = inspectingIds && inspectingIds.size > 0;

  const overviewGeoMap = useMemo(
    () => buildOverviewGeoMap(datasets, inspectedById),
    [datasets, inspectedById]
  );

  const alerts = useMemo(() => {
    const collected = [];
    (datasets || []).forEach((ds) => {
      const inspected = inspectedById?.[ds.id];
      const quality = inspected?.quality;
      if (!quality) return;

      const severity = quality.status === 'critical' ? 'critical' : quality.status === 'warning' ? 'warning' : null;
      const flags = Array.isArray(quality.flags) ? quality.flags : [];

      if (flags.length > 0) {
        flags.forEach((flag, idx) => {
          collected.push({
            id: `${ds.id}-flag-${idx}`,
            datasetId: ds.id,
            datasetName: ds.name || ds.id,
            severity: severity || 'warning',
            score: quality.score,
            detail: flag,
          });
        });
      } else if (severity) {
        collected.push({
          id: `${ds.id}-status`,
          datasetId: ds.id,
          datasetName: ds.name || ds.id,
          severity,
          score: quality.score,
          detail: `Quality score ${quality.score ?? '—'}/100 requires attention`,
        });
      }
    });

    return collected.sort((a, b) => {
      if (a.severity === b.severity) return 0;
      return a.severity === 'critical' ? -1 : 1;
    });
  }, [datasets, inspectedById]);

  const quickPrompts = useMemo(
    () => buildPersonaOverviewPrompts(persona, language, datasets),
    [persona, language, datasets]
  );

  const handleQuickSubmit = (e) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (!trimmed) return;
    setQuickInput('');
    onSendMessage(trimmed);
  };

  return (
    <section className="flex flex-col bg-white rounded-2xl border border-[#DCE5DE] shadow-float overflow-hidden h-full min-h-[500px]">
      {/* Header Strip */}
      <div className="px-4 sm:px-6 py-4 border-b border-[#DCE5DE] bg-[#F7FAF7] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#0F1F16]">
            {t.overviewHeading}
          </h2>
          <p className="text-xs sm:text-sm text-[#42584B] mt-0.5 leading-snug">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border tabular-nums ${
              datasets.length === 0
                ? 'bg-white text-[#42584B] border-[#DCE5DE]'
                : alerts.length > 0
                  ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                  : 'bg-[#ECFDF3] text-[#15803D] border-[#BBF7D0]'
            }`}
          >
            {datasets.length === 0 ? (
              <Database className="h-3.5 w-3.5 text-[#5B7063]" />
            ) : alerts.length > 0 ? (
              <AlertTriangle className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            <span>
              {datasets.length} {t.offersConnected}
              {datasets.length > 0 && (
                <> · {alerts.length > 0 ? `${alerts.length} ${t.alertsCount}` : t.allSteady}</>
              )}
            </span>
          </span>

          <button
            type="button"
            onClick={onRefreshOverview}
            disabled={isScanning || datasetsLoading || datasets.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#E8F5EC] text-[#14532D] border border-[#DCE5DE] hover:border-[#C6E7D0] text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#15803D] ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? t.scanning : t.refreshData}</span>
          </button>
        </div>
      </div>

      {/* Main Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F3F6F3]/40">
        {datasetsLoading ? (
          <div className="h-48 flex items-center justify-center gap-2 text-sm text-[#42584B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#15803D]" />
            <span>Loading DS2 offer registry...</span>
          </div>
        ) : datasets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DCE5DE] bg-white p-8 text-center max-w-md mx-auto my-6">
            <Database className="h-7 w-7 text-[#5B7063] mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#0F1F16]">{t.noOffersYet}</p>
          </div>
        ) : (
          <>
            {/* Map-First Split: Unified Live Map + Priority Field Alerts */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
              <div className="xl:col-span-7 flex flex-col">
                {overviewGeoMap ? (
                  <GeoMapCard
                    geoMap={overviewGeoMap}
                    title={t.mapTitle}
                    heightClass="h-[280px] sm:h-[340px]"
                    showFallbackZones={false}
                  />
                ) : (
                  <div className="rounded-xl border border-[#DCE5DE] bg-white p-6 h-[280px] sm:h-[340px] flex flex-col items-center justify-center text-center">
                    <MapPin className="h-7 w-7 text-[#15803D] mb-2 opacity-80" />
                    <p className="text-xs sm:text-sm text-[#42584B] max-w-sm leading-relaxed">
                      {t.noGeoData}
                    </p>
                  </div>
                )}
              </div>

              {/* Priority Field Alerts */}
              <div className="xl:col-span-5 rounded-xl border border-[#DCE5DE] bg-white flex flex-col overflow-hidden">
                <div className="px-4 py-3 border-b border-[#DCE5DE] bg-[#F7FAF7] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0F1F16]">
                    <AlertTriangle
                      className={`h-4 w-4 ${alerts.length > 0 ? 'text-[#B45309]' : 'text-[#15803D]'}`}
                    />
                    <span>{t.alertsTitle}</span>
                  </div>
                  {lastScannedAt && (
                    <span className="font-mono tabular-nums text-[11px] text-[#5B7063]">
                      {new Date(lastScannedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2.5 max-h-[340px]">
                  {alerts.length === 0 ? (
                    <div className="h-full flex flex-col justify-between gap-4 p-2">
                      <div className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF3] p-3.5 text-[#14532D]">
                        <div className="flex items-center gap-2 text-xs font-bold">
                          <CheckCircle2 className="h-4 w-4 text-[#15803D] shrink-0" />
                          <span>{t.noAlertsTitle}</span>
                        </div>
                        <p className="mt-1 text-xs text-[#166534] leading-relaxed">
                          {t.noAlertsBody}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() =>
                            onSendMessage(buildPersonaOfferPrompt(persona, datasets[0]))
                          }
                          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-[#DCE5DE] bg-[#F7FAF7] hover:bg-[#E8F5EC] hover:border-[#C6E7D0] text-xs font-semibold text-[#14532D] transition-colors text-left"
                        >
                          <span>{t.checkHealthAction}</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                        </button>

                        {datasets.length >= 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              onSendMessage(
                                `Compare ${datasets[0].id} and ${datasets[1].id} side by side`
                              )
                            }
                            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-[#DCE5DE] bg-[#F7FAF7] hover:bg-[#E8F5EC] hover:border-[#C6E7D0] text-xs font-semibold text-[#14532D] transition-colors text-left"
                          >
                            <span>{t.compareSourcesAction}</span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    alerts.map((alert) => {
                      const isCritical = alert.severity === 'critical';
                      return (
                        <div
                          key={alert.id}
                          className={`rounded-xl border p-3 transition-colors ${
                            isCritical
                              ? 'bg-[#FFF1F2] border-[#FECDD3] text-[#881337]'
                              : 'bg-[#FFFBEB] border-[#FDE68A] text-[#78350F]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold leading-snug">
                              {alert.datasetName}
                            </span>
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border bg-white ${
                                isCritical
                                  ? 'text-[#BE123C] border-[#FECDD3]'
                                  : 'text-[#B45309] border-[#FDE68A]'
                              }`}
                            >
                              {alert.severity}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed">{alert.detail}</p>
                          <div className="mt-2.5 flex justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                onSendMessage(buildPersonaAlertPrompt(persona, alert))
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F7FAF7] text-[#14532D] border border-[#DCE5DE] text-[11px] font-semibold transition-colors"
                            >
                              <Sparkles className="h-3 w-3 text-[#15803D]" />
                              <span>{t.askAboutAlert}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Connected Field Sources Ledger */}
            <div className="rounded-xl border border-[#DCE5DE] bg-white overflow-hidden">
              <div className="px-4 py-3 border-b border-[#DCE5DE] bg-[#F7FAF7] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0F1F16]">
                  <Database className="h-4 w-4 text-[#15803D]" />
                  <span>{t.sourcesTitle}</span>
                </div>

                <div className="flex items-center gap-2">
                  {datasets.length >= 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        onSendMessage(
                          `Compare ${datasets[0].id} and ${datasets[1].id} side by side`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#E8F5EC] hover:bg-[#D5EEDD] text-[#14532D] border border-[#C6E7D0] text-xs font-semibold transition-colors"
                    >
                      <GitCompareArrows className="h-3.5 w-3.5 text-[#15803D]" />
                      <span>{t.compareTopOffers}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenOffersView}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:text-[#14532D] px-2 py-1"
                  >
                    <span>{t.browseAll}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#DCE5DE] bg-white text-[#5B7063]">
                      <th className="px-4 py-2.5 font-semibold">{t.colOffer}</th>
                      <th className="px-4 py-2.5 font-semibold">{t.colHealth}</th>
                      <th className="px-4 py-2.5 font-semibold">{t.colKeyReadings}</th>
                      <th className="px-4 py-2.5 font-semibold text-right">{t.colActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE5DE]">
                    {datasets.map((ds) => {
                      const inspected = inspectedById?.[ds.id];
                      const isRowScanning = inspectingIds?.has(ds.id);
                      const quality = inspected?.quality;
                      const badgeStyle = getHealthBadgeStyle(quality?.status);
                      const HealthIcon = badgeStyle.Icon;
                      const statEntries = Object.entries(
                        inspected?.summary?.numeric_stats || {}
                      ).slice(0, 2);

                      return (
                        <tr key={ds.id} className="hover:bg-[#F7FAF7] transition-colors">
                          <td className="px-4 py-3 align-middle">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#0F1F16]">
                                {ds.name || ds.id}
                              </span>
                              {ds.is_placeholder && (
                                <span className="px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] text-[10px] font-medium">
                                  Mock
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#5B7063]">
                              {ds.region && <span>{ds.region}</span>}
                              {ds.domain && (
                                <span className="px-1.5 py-0.2 rounded bg-[#F7FAF7] border border-[#DCE5DE] text-[#42584B] capitalize">
                                  {ds.domain}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3 align-middle">
                            {isRowScanning ? (
                              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#42584B]">
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D]" />
                                <span>{t.scanning}</span>
                              </span>
                            ) : quality ? (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-semibold border ${badgeStyle.badge}`}
                              >
                                <HealthIcon className="h-3 w-3" />
                                <span>{quality.score ?? '—'}/100</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onScanSingleOffer(ds)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] hover:bg-[#E8F5EC] text-[#14532D] text-[11px] font-semibold"
                              >
                                <RefreshCw className="h-3 w-3" />
                                <span>{t.scanBtn}</span>
                              </button>
                            )}
                          </td>

                          <td className="px-4 py-3 align-middle">
                            {statEntries.length > 0 ? (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-[11px] text-[#42584B]">
                                {statEntries.map(([key, stat]) => (
                                  <span key={key}>
                                    {key}:{' '}
                                    <strong className="text-[#0F1F16]">
                                      {formatReadingValue(stat?.mean)}
                                    </strong>
                                  </span>
                                ))}
                                {typeof inspected?.pagination?.total === 'number' && (
                                  <span className="text-[#5B7063]">
                                    ({inspected.pagination.total.toLocaleString()} rows)
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#5B7063]">
                                {isRowScanning ? t.scanning : t.notScanned}
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3 align-middle text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onSendMessage(buildPersonaOfferPrompt(persona, ds))
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#14532D] text-white text-[11px] font-semibold transition-colors"
                              >
                                <Sparkles className="h-3 w-3" />
                                <span>{t.askBtn}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onInspectOffer(ds)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F7FAF7] text-[#0F1F16] border border-[#DCE5DE] text-[11px] font-semibold transition-colors"
                              >
                                <Eye className="h-3 w-3 text-[#15803D]" />
                                <span>{t.inspectBtn}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Rows */}
              <div className="md:hidden divide-y divide-[#DCE5DE]">
                {datasets.map((ds) => {
                  const inspected = inspectedById?.[ds.id];
                  const isRowScanning = inspectingIds?.has(ds.id);
                  const quality = inspected?.quality;
                  const badgeStyle = getHealthBadgeStyle(quality?.status);
                  const HealthIcon = badgeStyle.Icon;
                  const statEntries = Object.entries(
                    inspected?.summary?.numeric_stats || {}
                  ).slice(0, 2);

                  return (
                    <div key={ds.id} className="p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#0F1F16]">
                            {ds.name || ds.id}
                          </div>
                          {ds.region && (
                            <div className="text-[11px] text-[#5B7063]">{ds.region}</div>
                          )}
                        </div>
                        {isRowScanning ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D] shrink-0" />
                        ) : quality ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-semibold border shrink-0 ${badgeStyle.badge}`}
                          >
                            <HealthIcon className="h-3 w-3" />
                            <span>{quality.score ?? '—'}/100</span>
                          </span>
                        ) : null}
                      </div>

                      {statEntries.length > 0 && (
                        <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono tabular-nums text-[11px] text-[#42584B]">
                          {statEntries.map(([key, stat]) => (
                            <span key={key}>
                              {key}:{' '}
                              <strong className="text-[#0F1F16]">
                                {formatReadingValue(stat?.mean)}
                              </strong>
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onSendMessage(buildPersonaOfferPrompt(persona, ds))}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{t.askBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspectOffer(ds)}
                          className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-[#DCE5DE] bg-white text-[#0F1F16] text-xs font-semibold"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#15803D]" />
                          <span>{t.inspectBtn}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bottom Quick-Ask Bar */}
      <div className="shrink-0 border-t border-[#DCE5DE] bg-[#F7FAF7] px-4 sm:px-5 py-3 space-y-2.5">
        {quickPrompts.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((promptText) => (
              <button
                key={promptText}
                type="button"
                onClick={() => onSendMessage(promptText)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5DE] bg-white hover:bg-[#E8F5EC] hover:border-[#C6E7D0] px-3 py-1 text-[11px] font-medium text-[#0F1F16] transition-colors"
              >
                <Sparkles className="h-3 w-3 text-[#15803D] shrink-0" />
                <span className="truncate max-w-[280px] sm:max-w-none">{promptText}</span>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleQuickSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder={t.quickAskPlaceholder}
            className="flex-1 rounded-xl border border-[#DCE5DE] bg-white px-3.5 py-2.5 text-sm text-[#0F1F16] placeholder:text-[#5B7063] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/30 focus:border-[#16A34A]"
          />
          <button
            type="submit"
            disabled={!quickInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 h-[42px] px-4 rounded-xl bg-[#15803D] hover:bg-[#14532D] text-white text-sm font-semibold shadow-float-sm transition-colors disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
          >
            <Send className="h-4 w-4" />
            <span>{t.sendBtn}</span>
          </button>
        </form>
      </div>
    </section>
  );
}
