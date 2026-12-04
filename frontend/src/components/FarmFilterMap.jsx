import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Filter,
  Loader2,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { fetchMapFields } from '../api.js';

const LAYERS = [
  { id: 'water_status', label: 'Water status', mode: 'live' },
  { id: 'frost_heat', label: 'Frost / Heat', mode: 'live' },
  { id: 'disease_risk', label: 'Disease risk', mode: 'live' },
  { id: 'spray_window', label: 'Spray window', mode: 'live' },
  { id: 'yield', label: 'Yield', mode: 'annual' },
  { id: 'irrigation_use', label: 'Irrigation use', mode: 'annual' },
  { id: 'chill_hours', label: 'Chill hours', mode: 'live' },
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

export default function FarmFilterMap({ title = 'Field & Station Geo-Map' }) {
  const [layer, setLayer] = useState('water_status');
  const [timeWindow, setTimeWindow] = useState('24h');
  const [year, setYear] = useState(2024);
  const [selectedPrefectures, setSelectedPrefectures] = useState([]);
  const [selectedCrops, setSelectedCrops] = useState([]);
  const [selectedStatuses, setSelectedStatuses] = useState([]);
  const [searchId, setSearchId] = useState('');
  const [showFilters, setShowFilters] = useState(true);

  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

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
      scrollWheelZoom: false,
      attributionControl: true,
      maxBoundsViscosity: 1.0,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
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
            <strong style="font-size:13.5px;color:#0F1F16;">${escapeHtml(f.crop || 'Field')}</strong>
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

      L.marker([f.lat, f.lon], { icon }).addTo(group).bindPopup(popupHtml);
      bounds.push([f.lat, f.lon]);
    });

    if (bounds.length > 1) {
      const dataBounds = L.latLngBounds(bounds);
      map.setMaxBounds(null);
      map.setMinZoom(1);
      map.fitBounds(dataBounds, { padding: [28, 28], maxZoom: 12 });
      map.setMaxBounds(dataBounds.pad(0.2));
      map.setMinZoom(Math.max(map.getZoom(), 6));
    } else if (bounds.length === 1) {
      const [lat, lon] = bounds[0];
      map.setMaxBounds(null);
      map.setMinZoom(1);
      map.setView([lat, lon], 10);
      map.setMaxBounds(
        L.latLngBounds([
          [lat - 0.25, lon - 0.25],
          [lat + 0.25, lon + 0.25],
        ])
      );
      map.setMinZoom(8);
    }
  }, [filteredFields]);

  return (
    <div className="rounded-2xl border border-[#DCE5DE] bg-white overflow-hidden">
      {/* Top Bar: Title, Match Count, Filter Toggle */}
      <div className="px-4 py-3 border-b border-[#E3EAE5] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[#15803D]" />
          <span className="text-sm font-semibold text-[#0F1F16]">{title}</span>
          <span className="ml-1 px-2.5 py-0.5 rounded-full bg-[#F4F7F5] text-[#14532D] text-xs font-semibold">
            {loading
              ? 'Loading…'
              : `${filteredFields.length} of ${payload?.total_fields ?? allFields.length} fields match`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-[#5B7063] hover:text-[#0F1F16] hover:bg-[#F4F7F5]"
            >
              <X className="h-3 w-3" />
              Clear ({activeFilterCount})
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#DCE5DE] bg-[#F7FAF7] hover:bg-[#E8F5EC] text-xs font-semibold text-[#14532D] transition-colors"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{showFilters ? 'Hide filters' : 'Filters'}</span>
          </button>
        </div>
      </div>

      {/* Layer Selector Strip (A) */}
      <div className="px-4 py-2.5 border-b border-[#E3EAE5] bg-[#F7FAF7] flex flex-wrap items-center gap-1.5">
        {LAYERS.map((item) => {
          const active = item.id === layer;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setLayer(item.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#15803D] text-white shadow-sm'
                  : 'bg-white text-[#42584B] border border-[#DCE5DE] hover:border-[#15803D]/50 hover:text-[#14532D]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Filter Panel (B) */}
      {showFilters && (
        <div className="px-4 py-3 border-b border-[#E3EAE5] bg-white space-y-3 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Search by field ID */}
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[#5B7063] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="Search by field ID…"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#DCE5DE] text-xs text-[#0F1F16] placeholder:text-[#7A8F82] focus:outline-none focus:border-[#15803D]"
              />
            </div>

            {/* Time window (live layers) OR Year (yield & irrigation layers) */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[#5B7063] font-medium mr-1">
                {isAnnual ? 'Year:' : 'Window:'}
              </span>
              {isAnnual
                ? YEARS.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setYear(yr)}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        year === yr
                          ? 'bg-[#E8F5EC] text-[#14532D] border border-[#15803D]/40'
                          : 'bg-[#F4F7F5] text-[#42584B] hover:bg-[#E8F5EC]'
                      }`}
                    >
                      {yr}
                    </button>
                  ))
                : TIME_WINDOWS.map((tw) => (
                    <button
                      key={tw.id}
                      type="button"
                      onClick={() => setTimeWindow(tw.id)}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        timeWindow === tw.id
                          ? 'bg-[#E8F5EC] text-[#14532D] border border-[#15803D]/40'
                          : 'bg-[#F4F7F5] text-[#42584B] hover:bg-[#E8F5EC]'
                      }`}
                    >
                      {tw.label}
                    </button>
                  ))}
            </div>

            {/* Status multi-select (Green / Yellow / Red) */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[#5B7063] font-medium mr-1">Status:</span>
              {(['green', 'yellow', 'red']).map((st) => {
                const active = selectedStatuses.includes(st);
                const cfg = STATUS_COLORS[st];
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSelectedStatuses((prev) => toggleInList(prev, st))}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold border transition-colors ${
                      active
                        ? 'border-[#0F1F16] bg-[#F4F7F5] text-[#0F1F16]'
                        : 'border-[#DCE5DE] bg-white text-[#42584B] hover:bg-[#F7FAF7]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: cfg.fill }}
                    />
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Prefecture multi-select */}
          <div className="flex items-start gap-2">
            <span className="text-[#5B7063] font-medium pt-1 shrink-0">Prefecture:</span>
            <div className="flex flex-wrap gap-1.5">
              {PREFECTURES.map((pref) => {
                const active = selectedPrefectures.includes(pref);
                return (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => setSelectedPrefectures((prev) => toggleInList(prev, pref))}
                    className={`px-2.5 py-0.5 rounded-full font-medium border transition-colors ${
                      active
                        ? 'bg-[#15803D] text-white border-[#15803D]'
                        : 'bg-[#F7FAF7] text-[#42584B] border-[#E3EAE5] hover:border-[#15803D]/40'
                    }`}
                  >
                    {pref}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Crop multi-select (from normalizedCrop) */}
          {availableCrops.length > 0 && (
            <div className="flex items-start gap-2">
              <span className="text-[#5B7063] font-medium pt-1 shrink-0">Crop:</span>
              <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                {availableCrops.map((crop) => {
                  const active = selectedCrops.includes(crop);
                  return (
                    <button
                      key={crop}
                      type="button"
                      onClick={() => setSelectedCrops((prev) => toggleInList(prev, crop))}
                      className={`px-2.5 py-0.5 rounded-full font-medium border capitalize transition-colors ${
                        active
                          ? 'bg-[#14532D] text-white border-[#14532D]'
                          : 'bg-white text-[#42584B] border-[#E3EAE5] hover:border-[#15803D]/40'
                      }`}
                    >
                      {crop}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Map Canvas + Corner Legend */}
      <div className="relative">
        <div ref={mapContainerRef} className="w-full h-[380px] sm:h-[420px] z-0" />

        {loading && (
          <div className="absolute inset-0 bg-white/65 backdrop-blur-[1px] flex items-center justify-center z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-[#DCE5DE] shadow-sm text-xs font-semibold text-[#14532D]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D]" />
              <span>Loading {activeLayerMeta.label.toLowerCase()}…</span>
            </div>
          </div>
        )}

        {error && !loading && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1.5 rounded-full bg-[#FFF1F2] border border-[#FECDD3] text-xs font-medium text-[#BE123C]">
            {error}
          </div>
        )}

        {/* Active Layer Legend in Map Corner */}
        {legendItems.length > 0 && (
          <div className="absolute bottom-3 right-3 z-[400] rounded-xl bg-white/95 backdrop-blur-sm border border-[#DCE5DE] shadow-sm px-3 py-2 text-[11px]">
            <div className="font-semibold text-[#0F1F16] mb-1 flex items-center gap-1">
              <Filter className="h-3 w-3 text-[#15803D]" />
              <span>{activeLayerMeta.label}</span>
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
    </div>
  );
}
