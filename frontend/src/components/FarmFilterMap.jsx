import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Filter,
  Layers,
  Loader2,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { fetchMapFields } from '../api.js';
import { getUiStrings } from '../utils/i18n.js';
import MultiSelectDropdown, { formatOptionLabel } from './MultiSelectDropdown.jsx';

const LAYERS = [
  { id: 'water_status', label: 'Water status', desc: 'Soil moisture & irrigation need', mode: 'live' },
  { id: 'frost_heat', label: 'Frost / Heat', desc: 'Cold frost & extreme heat stress', mode: 'live' },
  { id: 'disease_risk', label: 'Disease risk', desc: 'Leaf wetness, humidity & fungal risk', mode: 'live' },
  { id: 'spray_window', label: 'Spray window', desc: 'Wind & rain safety for spraying', mode: 'live' },
  { id: 'yield', label: 'Yield', desc: 'Annual harvest output per hectare', mode: 'annual' },
  { id: 'irrigation_use', label: 'Irrigation use', desc: 'Seasonal water volume & efficiency', mode: 'annual' },
  { id: 'chill_hours', label: 'Chill hours', desc: 'Winter chill hours for orchards', mode: 'live' },
];

const PREFECTURES = [
  'Agio Oros',
  'Drama',
  'Evvia',
  'Florina',
  'Fthiotida',
  'Imathia',
  'Karditsa',
  'Kozani',
  'Lakonia',
  'Larisa',
  'Magnisia',
  'Pella',
  'Pieria',
  'Thessaloniki',
];

const TIME_WINDOWS = [
  { id: '24h', label: 'Last 24h' },
  { id: '3d', label: '3 days' },
  { id: '7d', label: '7 days' },
];

const YEARS = [2025, 2024, 2023, 2022, 2021, 2020];

const STATUS_COLORS = {
  green: { fill: '#16A34A', badgeBg: '#ECFDF3', badgeText: '#15803D', label: 'Green' },
  yellow: { fill: '#D97706', badgeBg: '#FFFBEB', badgeText: '#B45309', label: 'Yellow' },
  red: { fill: '#E11D48', badgeBg: '#FFF1F2', badgeText: '#BE123C', label: 'Red' },
  gray: { fill: '#94A3B8', badgeBg: '#F1F5F9', badgeText: '#475569', label: 'No recent data' },
};

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toggleInList(list, value) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export default function FarmFilterMap({
  title = 'Field & Station Geo-Map',
  language = 'en',
  initialLayer = 'water_status',
  initialStatuses = [],
  initialPrefectures = [],
  initialCrops = [],
  compact = false,
}) {
  const t = useMemo(() => getUiStrings(language), [language]);
  const [layer, setLayer] = useState(initialLayer);
  const [timeWindow, setTimeWindow] = useState('24h');
  const [year, setYear] = useState(2024);
  const [selectedPrefectures, setSelectedPrefectures] = useState(initialPrefectures);
  const [selectedCrops, setSelectedCrops] = useState(initialCrops);
  const [selectedStatuses, setSelectedStatuses] = useState(initialStatuses);
  const [searchId, setSearchId] = useState('');
  const [showLayerModal, setShowLayerModal] = useState(false);
  const [barMinimized, setBarMinimized] = useState(compact);

  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  const localizedLayerLabel = (id, fallback) => {
    const map = {
      water_status: t.layerWater,
      frost_heat: t.layerFrost,
      disease_risk: t.layerDisease,
      spray_window: t.layerSpray,
      yield: t.layerYield,
      irrigation_use: t.layerIrrigation,
      chill_hours: t.layerChill,
    };
    return map[id] || fallback;
  };

  const localizedWindowLabel = (id, fallback) => {
    const map = { '24h': t.last24h, '3d': t.days3, '7d': t.days7 };
    return map[id] || fallback;
  };

  const localizedStatusLabel = (st, fallback) => {
    const map = { green: t.statusGreen, yellow: t.statusYellow, red: t.statusRed };
    return map[st] || fallback;
  };

  const activeLayerMeta = useMemo(
    () => LAYERS.find((l) => l.id === layer) || LAYERS[0],
    [layer]
  );
  const isAnnual = activeLayerMeta.mode === 'annual';

  // Lazy load only the dataset fields needed for the selected layer
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchMapFields({ layer, timeWindow, year })
      .then((data) => {
        if (!cancelled) {
          setPayload(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || 'Unable to load map layer');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [layer, timeWindow, year]);

  const allFields = useMemo(() => payload?.fields || [], [payload]);
  const availableCrops = useMemo(() => payload?.available_crops || [], [payload]);
  const legendItems = useMemo(() => payload?.layer?.legend || [], [payload]);

  const filteredFields = useMemo(() => {
    const q = searchId.trim().toLowerCase();
    return allFields.filter((f) => {
      if (
        selectedPrefectures.length > 0 &&
        !selectedPrefectures.includes(f.prefecture || '')
      ) {
        return false;
      }
      if (selectedCrops.length > 0 && !selectedCrops.includes(f.crop || '')) {
        return false;
      }
      if (selectedStatuses.length > 0 && !selectedStatuses.includes(f.status)) {
        return false;
      }
      if (q && !(f.field_uuid || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allFields, selectedPrefectures, selectedCrops, selectedStatuses, searchId]);

  const activeFilterCount =
    selectedPrefectures.length +
    selectedCrops.length +
    selectedStatuses.length +
    (searchId.trim() ? 1 : 0);

  const clearFilters = () => {
    setSelectedPrefectures([]);
    setSelectedCrops([]);
    setSelectedStatuses([]);
    setSearchId('');
  };

  // Initialize Leaflet map once
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return undefined;

    const map = L.map(el, {
      center: [39.639, 22.419],
      zoom: 7,
      minZoom: 2,
      zoomControl: false,
      scrollWheelZoom: true,
      worldCopyJump: true,
      attributionControl: true,
    });
    L.control.zoom({ position: 'bottomleft' }).addTo(map);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri',
      maxZoom: 18,
    }).addTo(map);

    mapRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Render markers & lock map bounds to fields with data
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds = [];

    filteredFields.forEach((f) => {
      if (typeof f.lat !== 'number' || typeof f.lon !== 'number') return;
      const st = STATUS_COLORS[f.status] || STATUS_COLORS.gray;

      const icon = L.divIcon({
        className: 'iridescence-field-marker',
        html: `<div style="width:14px;height:14px;border-radius:9999px;background:${st.fill};border:2.5px solid #FFFFFF;box-shadow:0 1px 5px rgba(15,35,22,0.35);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
        popupAnchor: [0, -8],
      });

      const whyRows = Array.isArray(f.why) ? f.why : [];
      const whyHtml =
        whyRows.length > 0
          ? `<details style="margin-top:8px;border-top:1px solid #E3EAE5;padding-top:6px;">
              <summary style="cursor:pointer;font-size:11.5px;font-weight:600;color:#15803D;user-select:none;">Why?</summary>
              <div style="margin-top:5px;display:grid;gap:4px;font-size:11.5px;color:#42584B;">
                ${whyRows
                  .map(
                    (w) =>
                      `<div style="display:flex;justify-content:space-between;gap:10px;">
                        <span>${escapeHtml(w.label)}</span>
                        <strong style="color:#0F1F16;">${escapeHtml(w.value)}</strong>
                      </div>
                      <div style="font-size:10px;color:#7A8F82;margin-top:-3px;">${escapeHtml(w.date)}</div>`
                  )
                  .join('')}
              </div>
            </details>`
          : '';

      const popupHtml = `
        <div style="min-width:225px;max-width:260px;padding:2px 4px;font-family:Figtree,system-ui,sans-serif;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:13.5px;color:#0F1F16;">${escapeHtml(formatOptionLabel(f.crop || 'Field'))}</strong>
            <span style="padding:2px 8px;border-radius:9999px;font-size:11px;font-weight:600;background:${st.badgeBg};color:${st.badgeText};">
              ${escapeHtml(f.status_label || st.label)}
            </span>
          </div>
          <div style="font-size:11px;color:#5B7063;margin-top:2px;">
            ${escapeHtml(f.prefecture || 'Region')} · <span style="font-family:monospace;">${escapeHtml((f.field_uuid || '').slice(0, 8))}</span>
          </div>
          <p style="margin:7px 0 4px;font-size:12.5px;color:#0F1F16;line-height:1.4;">
            ${escapeHtml(f.reason)}
          </p>
          <p style="margin:0;font-size:12px;color:#14532D;font-weight:600;line-height:1.35;">
            Action: ${escapeHtml(f.action)}
          </p>
          ${whyHtml}
        </div>
      `;

      L.marker([f.lat, f.lon], { icon })
        .addTo(group)
        .bindPopup(popupHtml, {
          autoPan: true,
          keepInView: true,
          autoPanPaddingTopLeft: L.point(24, 24),
          autoPanPaddingBottomRight: L.point(24, 24),
          maxHeight: 280,
        });
      bounds.push([f.lat, f.lon]);
    });

    if (bounds.length > 1) {
      const dataBounds = L.latLngBounds(bounds);
      map.fitBounds(dataBounds, {
        paddingTopLeft: [36, 150],
        paddingBottomRight: [36, 48],
        maxZoom: 11,
      });
    } else if (bounds.length === 1) {
      const [lat, lon] = bounds[0];
      map.setView([lat, lon], 10);
    }
  }, [filteredFields]);

  return (
    <div className="relative isolate rounded-2xl border border-[#DCE5DE] bg-white overflow-hidden shadow-float-sm">
      {/* Full-Bleed Map Canvas */}
      <div
        ref={mapContainerRef}
        className={`w-full z-0 ${compact ? 'h-[390px] sm:h-[440px]' : 'h-[560px] sm:h-[640px]'}`}
      />

      {/* Floating Solid White Top Bar Over Map (Minimizable) */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-[500]">
        {barMinimized ? (
          <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#DCE5DE] bg-white px-3.5 py-2 shadow-md">
            <MapPin className="h-4 w-4 text-[#15803D] shrink-0" />
            <span className="text-xs font-bold text-[#0F1F16]">{title}</span>
            <span className="px-2 py-0.5 rounded-full bg-[#E8F5EC] text-[#14532D] border border-[#C6E7D0] text-[11px] font-semibold">
              {loading
                ? 'Loading…'
                : `${filteredFields.length} of ${payload?.total_fields ?? allFields.length}`}
            </span>
            <button
              type="button"
              onClick={() => setBarMinimized(false)}
              title="Expand map controls"
              aria-label="Expand map controls"
              className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F4F7F5] hover:bg-[#E8F5EC] text-[#14532D] text-[11px] font-semibold transition-colors"
            >
              <span>{t.controls}</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
        <div className="pointer-events-auto rounded-2xl border border-[#DCE5DE] bg-white shadow-md">
          {/* Header Row: Title, Match Count, Status Pills, Layer Modal & Minimize */}
          <div className={`${compact ? 'px-3 py-2' : 'px-4 py-2.5'} flex flex-wrap items-center justify-between gap-2`}>
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="h-4 w-4 text-[#15803D] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[#0F1F16] truncate">{title}</span>
              <span className="px-2 py-0.5 rounded-full bg-[#E8F5EC] text-[#14532D] border border-[#C6E7D0] text-[11px] font-semibold shrink-0">
                {loading
                  ? 'Loading…'
                  : `${filteredFields.length}/${payload?.total_fields ?? allFields.length}`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Status Quick-Filter Pills */}
              <div className="inline-flex items-center rounded-full border border-[#DCE5DE] bg-[#F7FAF7] p-0.5">
                {(['green', 'yellow', 'red']).map((st) => {
                  const active = selectedStatuses.includes(st);
                  const cfg = STATUS_COLORS[st];
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setSelectedStatuses((prev) => toggleInList(prev, st))}
                      title={`Filter ${cfg.label}`}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#0F1F16] shadow-sm border border-[#C6E7D0]'
                          : 'text-[#5B7063] hover:text-[#0F1F16] border border-transparent'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cfg.fill }}
                      />
                      {!compact && <span>{localizedStatusLabel(st, cfg.label)}</span>}
                    </button>
                  );
                })}
              </div>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  title="Clear filters"
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full text-[11px] font-medium text-[#5B7063] hover:text-[#0F1F16] hover:bg-[#F4F7F5] whitespace-nowrap"
                >
                  <X className="h-3 w-3" />
                  <span>{compact ? activeFilterCount : `${t.clear} (${activeFilterCount})`}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowLayerModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#15803D] bg-[#15803D] hover:bg-[#14532D] text-white text-[11px] sm:text-xs font-semibold shadow-sm transition-colors whitespace-nowrap"
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span>{localizedLayerLabel(activeLayerMeta.id, activeLayerMeta.label)}</span>
              </button>
              <button
                type="button"
                onClick={() => setBarMinimized(true)}
                title="Minimize map controls"
                aria-label="Minimize map controls"
                className="p-1.5 rounded-full border border-[#DCE5DE] bg-[#F7FAF7] hover:bg-[#E8F5EC] text-[#42584B] hover:text-[#14532D] transition-colors shrink-0"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Filter Toolbar inside Floating Card */}
          <div className={`${compact ? 'px-3 py-2' : 'px-4 py-2.5'} border-t border-[#E3EAE5]/80 space-y-2 text-[13px]`}>
            <div className={compact ? 'grid grid-cols-1 sm:grid-cols-3 gap-2 items-center' : 'flex flex-wrap items-center gap-2'}>
              {/* Search by field ID (full map only; compact uses dropdowns to stay 2 rows) */}
              {!compact && (
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="h-3.5 w-3.5 text-[#5B7063] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchId}
                    onChange={(e) => setSearchId(e.target.value)}
                    placeholder={t.searchFieldId}
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#DCE5DE] text-[13px] text-[#0F1F16] placeholder:text-[#7A8F82] focus:outline-none focus:border-[#15803D]"
                  />
                </div>
              )}

              {/* Prefecture Multi-Select Dropdown */}
              <div className={compact ? 'w-full' : 'w-full sm:w-auto sm:min-w-[180px]'}>
                <MultiSelectDropdown
                  label={t.prefecture}
                  options={PREFECTURES}
                  selected={selectedPrefectures}
                  onChange={setSelectedPrefectures}
                  placeholder={`${t.allWord} (${PREFECTURES.length})`}
                  searchable
                  formatLabel={(p) => p}
                />
              </div>

              {/* Crop Multi-Select Dropdown */}
              {availableCrops.length > 0 && (
                <div className={compact ? 'w-full' : 'w-full sm:w-auto sm:min-w-[155px]'}>
                  <MultiSelectDropdown
                    label={t.crop}
                    options={availableCrops}
                    selected={selectedCrops}
                    onChange={setSelectedCrops}
                    placeholder={t.allCrops}
                    searchable={availableCrops.length > 6}
                    formatLabel={formatOptionLabel}
                  />
                </div>
              )}

              {/* Time window (live) OR Year (annual) */}
              <div className={compact ? 'w-full' : 'shrink-0'}>
                {isAnnual ? (
                  <select
                    aria-label="Select year"
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE5DE] bg-white text-xs font-medium text-[#0F1F16] focus:outline-none focus:border-[#15803D]"
                  >
                    {YEARS.map((yr) => (
                      <option key={yr} value={yr}>
                        Year: {yr}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className={`${compact ? 'w-full' : ''} inline-flex rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] p-0.5`}>
                    {TIME_WINDOWS.map((tw) => (
                      <button
                        key={tw.id}
                        type="button"
                        onClick={() => setTimeWindow(tw.id)}
                        className={`${compact ? 'flex-1' : ''} px-2 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                          timeWindow === tw.id
                            ? 'bg-white text-[#14532D] shadow-sm border border-[#C6E7D0]'
                            : 'text-[#5B7063] hover:text-[#0F1F16]'
                        }`}
                      >
                        {localizedWindowLabel(tw.id, tw.label)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

          {/* Active Filter Chips (only shown when filters are applied) */}
          {(selectedPrefectures.length > 0 || selectedCrops.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#F0F4F1]">
              {selectedPrefectures.map((pref) => (
                <span
                  key={`pref-${pref}`}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8F5EC] text-[#14532D] border border-[#C6E7D0] text-xs font-medium"
                >
                  {pref}
                  <button
                    type="button"
                    aria-label={`Remove ${pref}`}
                    onClick={() =>
                      setSelectedPrefectures((prev) => prev.filter((p) => p !== pref))
                    }
                    className="hover:text-[#0F1F16]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {selectedCrops.map((crop) => (
                <span
                  key={`crop-${crop}`}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F4F7F5] text-[#14532D] border border-[#DCE5DE] text-xs font-medium"
                >
                  {formatOptionLabel(crop)}
                  <button
                    type="button"
                    aria-label={`Remove ${formatOptionLabel(crop)}`}
                    onClick={() =>
                      setSelectedCrops((prev) => prev.filter((c) => c !== crop))
                    }
                    className="hover:text-[#0F1F16]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
          </div>
        </div>
        )}
      </div>

      {/* Map Layer Picker Modal (Water status, Frost/Heat, Disease risk, Spray window, etc.) */}
      {showLayerModal && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-[#0F1F16]/40"
          onClick={() => setShowLayerModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#DCE5DE] bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#E3EAE5] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#15803D]" />
                <h3 className="text-base font-bold text-[#0F1F16]">{t.chooseMapLayer}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowLayerModal(false)}
                aria-label="Close layer picker"
                className="p-1 rounded-lg text-[#5B7063] hover:text-[#0F1F16] hover:bg-[#F4F7F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-3 space-y-1.5 max-h-[70vh] overflow-y-auto">
              {LAYERS.map((item) => {
                const active = item.id === layer;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setLayer(item.id);
                      setShowLayerModal(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                      active
                        ? 'border-[#15803D] bg-[#E8F5EC] text-[#14532D]'
                        : 'border-[#E3EAE5] bg-white hover:bg-[#F7FAF7] text-[#0F1F16]'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold">{localizedLayerLabel(item.id, item.label)}</div>
                      <div className="text-xs text-[#5B7063] mt-0.5">{item.desc}</div>
                    </div>
                    {active && <Check className="h-4 w-4 text-[#15803D] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div className="absolute inset-0 bg-white/55 backdrop-blur-[1px] flex items-center justify-center z-[450]">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-[#DCE5DE] shadow-sm text-xs font-semibold text-[#14532D]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D]" />
            <span>{t.loadingWord} {localizedLayerLabel(activeLayerMeta.id, activeLayerMeta.label).toLowerCase()}…</span>
          </div>
        </div>
      )}

      {error && !loading && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[450] px-3 py-1.5 rounded-full bg-[#FFF1F2] border border-[#FECDD3] text-xs font-medium text-[#BE123C]">
          {error}
        </div>
      )}

      {/* Active Layer Legend in Map Corner */}
      {legendItems.length > 0 && (
        <div className="absolute bottom-3 right-3 z-[400] rounded-xl bg-white border border-[#DCE5DE] shadow-sm px-3 py-2 text-xs">
          <div className="font-semibold text-[#0F1F16] mb-1 flex items-center gap-1">
            <Filter className="h-3 w-3 text-[#15803D]" />
            <span>{localizedLayerLabel(activeLayerMeta.id, activeLayerMeta.label)}</span>
          </div>
          <div className="space-y-1">
            {legendItems.map((item) => {
              const st = STATUS_COLORS[item.status] || STATUS_COLORS.gray;
              return (
                <div key={item.status} className="flex items-center gap-2 text-[#42584B]">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: st.fill }}
                  />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
