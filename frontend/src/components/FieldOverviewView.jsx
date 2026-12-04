import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import GeoMapCard from './GeoMapCard.jsx';
import { buildOverviewGeoMap } from '../utils/deriveReplyExtras.js';
import { getUiStrings } from '../utils/i18n.js';

function cleanDatasetName(ds) {
  return String(ds?.name || ds?.id || 'Farm source')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .trim();
}

function getStatusPill(quality, isScanning, t) {
  if (isScanning) {
    return {
      label: t.statusChecking,
      classes: 'bg-[#F4F7F5] text-[#42584B] border-[#E3EAE5]',
      Icon: Loader2,
      spin: true,
    };
  }
  if (!quality) {
    return {
      label: t.statusNotChecked,
      classes: 'bg-[#F4F7F5] text-[#5B7063] border-[#E3EAE5]',
      Icon: MapPin,
      spin: false,
    };
  }
  if (quality.status === 'critical') {
    return {
      label: t.statusAlert,
      classes: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
      Icon: ShieldAlert,
      spin: false,
    };
  }
  if (quality.status === 'warning') {
    return {
      label: t.statusCheck,
      classes: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
      Icon: AlertTriangle,
      spin: false,
    };
  }
  return {
    label: t.statusGood,
    classes: 'bg-[#ECFDF3] text-[#15803D] border-[#BBF7D0]',
    Icon: CheckCircle2,
    spin: false,
  };
}

export default function FieldOverviewView({
  datasets,
  datasetsLoading,
  inspectedById,
  inspectingIds,
  onRefreshOverview,
  onSendMessage,
  language,
}) {
  const t = useMemo(() => getUiStrings(language), [language]);
  const isScanning = inspectingIds && inspectingIds.size > 0;

  const overviewGeoMap = useMemo(
    () => buildOverviewGeoMap(datasets, inspectedById),
    [datasets, inspectedById]
  );

  return (
    <section className="h-full overflow-y-auto bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 space-y-7">
        {/* Simple Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#42584B]">{t.myFarmSubtitle}</p>

          <button
            type="button"
            onClick={onRefreshOverview}
            disabled={isScanning || datasetsLoading || datasets.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F4F7F5] hover:bg-[#E8F5EC] text-[#14532D] border border-[#E3EAE5] text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#15803D] ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? t.scanning : t.refreshData}</span>
          </button>
        </div>

        {datasetsLoading ? (
          <div className="h-48 flex items-center justify-center gap-2 text-sm text-[#42584B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#15803D]" />
            <span>{t.statusChecking}</span>
          </div>
        ) : datasets.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#E3EAE5] bg-[#F4F7F5]/50 p-10 text-center max-w-md mx-auto my-8">
            <MapPin className="h-7 w-7 text-[#5B7063] mx-auto mb-2" />
            <p className="text-sm font-medium text-[#0F1F16]">{t.noOffersYet}</p>
          </div>
        ) : (
          <>
            {/* Full-Width Interactive Field Map */}
            {overviewGeoMap ? (
              <GeoMapCard
                geoMap={overviewGeoMap}
                title={t.mapTitle}
                heightClass="h-[320px] sm:h-[360px]"
                showFallbackZones={false}
                language={language}
              />
            ) : (
              <div className="rounded-2xl border border-[#E3EAE5] bg-[#F4F7F5]/50 p-6 h-[280px] flex flex-col items-center justify-center text-center">
                <MapPin className="h-7 w-7 text-[#15803D] mb-2 opacity-80" />
                <p className="text-sm text-[#42584B] max-w-sm leading-relaxed">
                  {t.noGeoData}
                </p>
              </div>
            )}

            {/* Simple Field Status Cards */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#0F1F16]">{t.fieldStatusTitle}</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {datasets.map((ds) => {
                  const inspected = inspectedById?.[ds.id];
                  const isRowScanning = Boolean(inspectingIds?.has(ds.id));
                  const status = getStatusPill(inspected?.quality, isRowScanning, t);
                  const StatusIcon = status.Icon;
                  const humanName = cleanDatasetName(ds);

                  return (
                    <div
                      key={ds.id}
                      className="rounded-2xl border border-[#E3EAE5] bg-white p-4 flex items-center justify-between gap-4 hover:border-[#C6E7D0] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#0F1F16] truncate">
                          {humanName}
                        </div>
                        {ds.region && (
                          <div className="text-xs text-[#5B7063] truncate mt-0.5">
                            {ds.region}
                          </div>
                        )}
                        <div className="mt-2.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${status.classes}`}
                          >
                            <StatusIcon
                              className={`h-3 w-3 ${status.spin ? 'animate-spin' : ''}`}
                            />
                            <span>{status.label}</span>
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onSendMessage(
                            `What do the latest readings say for ${ds.name || humanName}, and is there anything I should do?`
                          )
                        }
                        className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F4F7F5] hover:bg-[#E8F5EC] text-[#14532D] border border-[#E3EAE5] text-xs font-semibold transition-colors"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#15803D]" />
                        <span>{t.askAboutThis}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
