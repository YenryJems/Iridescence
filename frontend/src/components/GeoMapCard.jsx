import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { MapPin } from 'lucide-react';
import { getUiStrings, translateMetricLabel } from '../utils/i18n.js';

const STATUS_STYLE = {
  good: {
    fill: '#16A34A',
    ring: '#BBF7D0',
    badge: 'bg-[#ECFDF3] text-[#15803D] border-[#BBF7D0]',
  },
  warning: {
    fill: '#D97706',
    ring: '#FDE68A',
    badge: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  },
  critical: {
    fill: '#E11D48',
    ring: '#FECDD3',
    badge: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
  },
};

function escapePopupHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function GeoMapCard({
  geoMap,
  title,
  heightClass = 'h-[220px]',
  showFallbackZones = true,
  language = 'en',
}) {
  const t = getUiStrings(language);
  const resolvedTitle = title || t.fieldMapTitle;
  const containerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const markers = Array.isArray(geoMap?.markers) ? geoMap.markers : [];
  const fallbackZones = Array.isArray(geoMap?.fallback_zones) ? geoMap.fallback_zones : [];
  const markersKey = markers
    .map((m) => `${m.id}:${m.lat}:${m.lon}:${m.status}:${m.label}`)
    .join('|');
  const center =
    Array.isArray(geoMap?.center) && geoMap.center.length === 2
      ? geoMap.center
      : markers[0]
        ? [markers[0].lat, markers[0].lon]
        : [39.639, 22.419];
  const zoom = typeof geoMap?.zoom === 'number' ? geoMap.zoom : 9;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || markers.length === 0) return undefined;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(el, {
      center,
      zoom,
      scrollWheelZoom: true,
      attributionControl: true,
      maxBoundsViscosity: 1.0,
    });
    mapInstanceRef.current = map;

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri',
      maxZoom: 18,
    }).addTo(map);

    const bounds = [];

    markers.forEach((m) => {
      if (typeof m.lat !== 'number' || typeof m.lon !== 'number') return;
      const style = STATUS_STYLE[m.status] || STATUS_STYLE.good;
      const icon = L.divIcon({
        className: 'iridescence-map-marker',
        html: `<div style="width:16px;height:16px;border-radius:9999px;background:${style.fill};border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,35,22,0.35);"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
        popupAnchor: [0, -10],
      });

      const metricsEntries = Object.entries(m.metrics || {});
      const metricsHtml =
        metricsEntries.length > 0
          ? `<div style="margin-top:6px;display:grid;gap:3px;font-family:'JetBrains Mono',monospace;font-size:11px;">
              ${metricsEntries
                .map(
                  ([k, v]) =>
                    `<div style="display:flex;justify-content:space-between;gap:12px;">
                      <span style="color:#42584B;">${escapePopupHtml(k)}</span>
                      <strong style="color:#0F1F16;">${escapePopupHtml(v)}</strong>
                    </div>`
                )
                .join('')}
            </div>`
          : '';

      const friendlyStatus =
        m.status === 'critical'
          ? 'Needs attention'
          : m.status === 'warning'
          ? 'Check first'
          : 'Healthy';

      const popupHtml = `
        <div style="min-width:210px;padding:4px 6px;font-family:Figtree,system-ui,sans-serif;">
          <div style="font-weight:700;font-size:13.5px;color:#0F1F16;line-height:1.35;">${escapePopupHtml(
            m.label || m.id
          )}</div>
          <div style="font-size:12px;color:#5B7063;margin-top:3px;">${escapePopupHtml(
            friendlyStatus
          )}</div>
          ${metricsHtml}
        </div>
      `;

      L.marker([m.lat, m.lon], { icon }).addTo(map).bindPopup(popupHtml);
      bounds.push([m.lat, m.lon]);
    });

    if (bounds.length > 1) {
      const dataBounds = L.latLngBounds(bounds);
      map.fitBounds(dataBounds, { padding: [24, 24], maxZoom: 13 });
      const lockedBounds = dataBounds.pad(0.2);
      map.setMaxBounds(lockedBounds);
      map.setMinZoom(Math.max(map.getZoom(), 6));
    } else if (bounds.length === 1) {
      const [lat, lon] = bounds[0];
      const focusZoom = Math.max(zoom, 10);
      map.setView([lat, lon], focusZoom);
      const lockedBounds = L.latLngBounds([
        [lat - 0.25, lon - 0.25],
        [lat + 0.25, lon + 0.25],
      ]);
      map.setMaxBounds(lockedBounds);
      map.setMinZoom(Math.max(focusZoom - 1, 8));
    }

    const resizeObserver = new ResizeObserver(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [markersKey]);

  if (!geoMap || markers.length === 0) return null;

  const isFallback = geoMap.coordinate_source === 'region_centroid_fallback';

  return (
    <div className="rounded-xl border border-[#DCE5DE] bg-[#F7FAF7] overflow-hidden">
      <div className="px-4 py-2.5 border-b border-[#DCE5DE] bg-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#0F1F16]">
          <MapPin className="h-4 w-4 text-[#15803D]" />
          <span>{resolvedTitle}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#5B7063]">
          <span>
            {isFallback ? t.regionalOverview : `${markers.length} ${t.mappedStations}`}
          </span>
        </div>
      </div>

      <div ref={containerRef} className={`w-full ${heightClass} z-0`} />

      {showFallbackZones && fallbackZones.length > 0 && (
        <div className="p-3.5 border-t border-[#DCE5DE] bg-white grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {fallbackZones.map((zone) => {
            const st = STATUS_STYLE[zone.status] || STATUS_STYLE.good;
            const statusText =
              zone.status === 'critical'
                ? t.statusAlert
                : zone.status === 'warning'
                ? t.statusCheck
                : t.statusGood;
            return (
              <div
                key={zone.id}
                className="rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] px-3 py-2.5 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0F1F16] truncate">{zone.label}</span>
                  <span className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${st.badge}`}>
                    {statusText}
                  </span>
                </div>
                {zone.metrics && Object.keys(zone.metrics).length > 0 && (
                  <div className="mt-2 grid grid-cols-1 gap-1 text-[13px] leading-snug text-[#42584B]">
                    {Object.entries(zone.metrics).map(([k, v]) => (
                      <div key={k} className="flex items-baseline justify-between gap-2">
                        <span className="text-[#5B7063]">{translateMetricLabel(k, language)}</span>
                        <strong className="text-[#0F1F16] font-semibold text-right">{v}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
