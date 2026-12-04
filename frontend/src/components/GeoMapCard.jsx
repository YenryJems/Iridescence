import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { MapPin } from 'lucide-react';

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
  title = 'Field & Station Geo-Map',
  heightClass = 'h-[220px]',
  showFallbackZones = true,
}) {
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
      scrollWheelZoom: false,
      attributionControl: true,
    });
    mapInstanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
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

      const popupHtml = `
        <div style="min-width:170px;padding:2px 4px;">
          <div style="font-weight:600;font-size:12px;color:#0F1F16;">${escapePopupHtml(
            m.label || m.id
          )}</div>
          <div style="font-size:11px;color:#5B7063;margin-top:2px;">Status: ${escapePopupHtml(
            m.status || 'good'
          )}</div>
          ${metricsHtml}
        </div>
      `;

      L.marker([m.lat, m.lon], { icon }).addTo(map).bindPopup(popupHtml);
      bounds.push([m.lat, m.lon]);
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 13 });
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
      <div className="px-3.5 py-2.5 border-b border-[#DCE5DE] bg-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#0F1F16]">
          <MapPin className="h-3.5 w-3.5 text-[#15803D]" />
          <span>{title}</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#5B7063]">
          <span>
            {isFallback ? 'Region centroid fallback' : `${markers.length} mapped stations`}
          </span>
        </div>
      </div>

      <div ref={containerRef} className={`w-full ${heightClass} z-0`} />

      {showFallbackZones && fallbackZones.length > 0 && (
        <div className="p-3 border-t border-[#DCE5DE] bg-white grid grid-cols-1 sm:grid-cols-2 gap-2">
          {fallbackZones.map((zone) => {
            const st = STATUS_STYLE[zone.status] || STATUS_STYLE.good;
            return (
              <div
                key={zone.id}
                className="rounded-lg border border-[#DCE5DE] bg-[#F7FAF7] px-2.5 py-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0F1F16] truncate">{zone.label}</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${st.badge}`}>
                    {zone.status || 'good'}
                  </span>
                </div>
                {zone.metrics && Object.keys(zone.metrics).length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono tabular-nums text-[11px] text-[#42584B]">
                    {Object.entries(zone.metrics).map(([k, v]) => (
                      <span key={k}>
                        {k}: <strong className="text-[#0F1F16]">{v}</strong>
                      </span>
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
