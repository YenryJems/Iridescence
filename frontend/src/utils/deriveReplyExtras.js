// Derives structured Geo-Map, Cross-Offer Comparison Matrix, Action Checklist,
// and Follow-Up Prompts from POST /api/chat payloads with a schema-agnostic
// fallback over live tool_trace metadata when backend fields are omitted.

const COORD_KEY_PAIRS = [
  ['lat', 'lon'],
  ['lat', 'lng'],
  ['latitude', 'longitude'],
  ['location.lat', 'location.lon'],
  ['location.lat', 'location.lng'],
  ['location.latitude', 'location.longitude'],
  ['geo.lat', 'geo.lon'],
  ['geo.y', 'geo.x'],
  ['coords.lat', 'coords.lon'],
];

function toFiniteNumber(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function extractCoordinatesFromRow(row) {
  if (!row || typeof row !== 'object') return null;

  for (const [latKey, lonKey] of COORD_KEY_PAIRS) {
    const lat = toFiniteNumber(row[latKey]);
    const lon = toFiniteNumber(row[lonKey]);
    if (
      lat !== null &&
      lon !== null &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180
    ) {
      return { lat, lon, latKey, lonKey };
    }
  }

  // Case-insensitive fallback scan over flattened keys
  const entries = Object.entries(row);
  let foundLat = null;
  let foundLon = null;
  let foundLatKey = null;
  let foundLonKey = null;

  for (const [key, value] of entries) {
    const lower = key.toLowerCase();
    const num = toFiniteNumber(value);
    if (num === null) continue;
    if (
      foundLat === null &&
      (lower === 'lat' || lower === 'latitude' || lower.endsWith('.lat') || lower.endsWith('.latitude')) &&
      num >= -90 &&
      num <= 90
    ) {
      foundLat = num;
      foundLatKey = key;
    } else if (
      foundLon === null &&
      (lower === 'lon' ||
        lower === 'lng' ||
        lower === 'longitude' ||
        lower.endsWith('.lon') ||
        lower.endsWith('.lng') ||
        lower.endsWith('.longitude')) &&
      num >= -180 &&
      num <= 180
    ) {
      foundLon = num;
      foundLonKey = key;
    }
  }

  if (foundLat !== null && foundLon !== null) {
    return { lat: foundLat, lon: foundLon, latKey: foundLatKey, lonKey: foundLonKey };
  }
  return null;
}

function pickRowLabel(row, fallbackLabel) {
  if (!row || typeof row !== 'object') return fallbackLabel;
  const candidateKeys = Object.keys(row).filter((k) => {
    const lower = k.toLowerCase();
    return (
      lower.includes('sensor') ||
      lower.includes('station') ||
      lower.includes('plot') ||
      lower.includes('zone') ||
      lower.includes('name') ||
      lower === 'id'
    );
  });
  for (const k of candidateKeys) {
    const v = row[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return fallbackLabel;
}

function pickRowMetrics(row, excludedKeys) {
  if (!row || typeof row !== 'object') return {};
  const metrics = {};
  for (const [k, v] of Object.entries(row)) {
    if (excludedKeys.has(k)) continue;
    const num = toFiniteNumber(v);
    if (num !== null) {
      metrics[k] = Number.isInteger(num) ? num : Number(num.toFixed(2));
    }
    if (Object.keys(metrics).length >= 4) break;
  }
  return metrics;
}

function deriveGeoMap(responseData, traces, datasets) {
  if (responseData?.visuals && Object.prototype.hasOwnProperty.call(responseData.visuals, 'geo_map')) {
    return responseData.visuals.geo_map;
  }

  const markers = [];
  const fallbackZones = [];
  let centroidCenter = null;

  traces.forEach((trace) => {
    const summary = trace?.summary || trace?.comparison || {};
    const rows = Array.isArray(summary?.sample_rows) ? summary.sample_rows : [];
    const status = trace?.quality?.status || 'good';
    const matchedDs = (datasets || []).find((d) => d.id === trace.dataset_id);

    let traceHadCoords = false;
    rows.forEach((row, idx) => {
      const coords = extractCoordinatesFromRow(row);
      if (coords) {
        traceHadCoords = true;
        const excluded = new Set([coords.latKey, coords.lonKey]);
        markers.push({
          id: `${trace.dataset_id || 'ds'}-${idx}`,
          label: pickRowLabel(row, `${trace.dataset_name || trace.dataset_id || 'Station'} #${idx + 1}`),
          lat: coords.lat,
          lon: coords.lon,
          status,
          metrics: pickRowMetrics(row, excluded),
        });
      }
    });

    if (
      !traceHadCoords &&
      Array.isArray(matchedDs?.region_centroid) &&
      matchedDs.region_centroid.length === 2
    ) {
      const cLat = toFiniteNumber(matchedDs.region_centroid[0]);
      const cLon = toFiniteNumber(matchedDs.region_centroid[1]);
      if (cLat !== null && cLon !== null) {
        if (!centroidCenter) centroidCenter = [cLat, cLon];
        markers.push({
          id: `${matchedDs.id}-centroid`,
          label: matchedDs.name || matchedDs.id,
          lat: cLat,
          lon: cLon,
          status,
          metrics: {
            records: summary?.record_count ?? rows.length,
            ...(trace?.quality?.score !== undefined ? { quality_score: trace.quality.score } : {}),
          },
        });
        rows.slice(0, 4).forEach((row, idx) => {
          fallbackZones.push({
            id: `${matchedDs.id}-zone-${idx}`,
            label: pickRowLabel(row, `Record ${idx + 1}`),
            status,
            metrics: pickRowMetrics(row, new Set()),
          });
        });
      }
    }
  });

  if (markers.length === 0) return null;

  const avgLat = markers.reduce((acc, m) => acc + m.lat, 0) / markers.length;
  const avgLon = markers.reduce((acc, m) => acc + m.lon, 0) / markers.length;

  return {
    coordinate_source: fallbackZones.length > 0 ? 'region_centroid_fallback' : 'detected_columns',
    center: centroidCenter || [avgLat, avgLon],
    zoom: markers.length > 1 ? 8 : 10,
    markers,
    fallback_zones: fallbackZones,
  };
}

export function buildOverviewGeoMap(datasets = [], inspectedById = {}) {
  const markers = [];
  const fallbackZones = [];
  let hasCentroidOnly = false;
  let hasDetected = false;

  (datasets || []).forEach((ds) => {
    if (!ds?.id) return;
    const inspected = inspectedById?.[ds.id] || null;
    const summary = inspected?.summary || {};
    const rows = Array.isArray(summary?.sample_rows) ? summary.sample_rows : [];
    const status = inspected?.quality?.status || 'good';

    let dsHadCoords = false;
    let dsMarkerCount = 0;

    rows.forEach((row, idx) => {
      if (dsMarkerCount >= 8) return;
      const coords = extractCoordinatesFromRow(row);
      if (coords) {
        dsHadCoords = true;
        hasDetected = true;
        dsMarkerCount += 1;
        const excluded = new Set([coords.latKey, coords.lonKey]);
        markers.push({
          id: `${ds.id}-m-${idx}`,
          label: pickRowLabel(row, `${ds.name || ds.id} #${idx + 1}`),
          lat: coords.lat,
          lon: coords.lon,
          status,
          metrics: pickRowMetrics(row, excluded),
        });
      }
    });

    if (!dsHadCoords && Array.isArray(ds.region_centroid) && ds.region_centroid.length === 2) {
      const cLat = toFiniteNumber(ds.region_centroid[0]);
      const cLon = toFiniteNumber(ds.region_centroid[1]);
      if (cLat !== null && cLon !== null) {
        hasCentroidOnly = true;
        const metrics = {};
        if (inspected?.quality?.score !== undefined) {
          metrics.quality_score = inspected.quality.score;
        }
        const numStats = summary?.numeric_stats || {};
        Object.entries(numStats)
          .slice(0, 3)
          .forEach(([k, stat]) => {
            if (typeof stat?.mean === 'number') {
              metrics[k] = Number.isInteger(stat.mean) ? stat.mean : Number(stat.mean.toFixed(2));
            }
          });
        if (Object.keys(metrics).length === 0 && ds.domain) {
          metrics.domain = ds.domain;
        }
        markers.push({
          id: `${ds.id}-centroid`,
          label: ds.name || ds.id,
          lat: cLat,
          lon: cLon,
          status,
          metrics,
        });
      }
    } else if (!dsHadCoords) {
      fallbackZones.push({
        id: `${ds.id}-zone`,
        label: ds.name || ds.id,
        status,
        metrics: {
          ...(ds.region ? { region: ds.region } : {}),
          ...(inspected?.quality?.score !== undefined ? { quality: `${inspected.quality.score}/100` } : {}),
        },
      });
    }
  });

  if (markers.length === 0) return null;

  const avgLat = markers.reduce((acc, m) => acc + m.lat, 0) / markers.length;
  const avgLon = markers.reduce((acc, m) => acc + m.lon, 0) / markers.length;

  return {
    coordinate_source: hasCentroidOnly && !hasDetected ? 'region_centroid_fallback' : 'detected_columns',
    center: [avgLat, avgLon],
    zoom: markers.length > 1 ? 6 : 10,
    markers,
    fallback_zones: fallbackZones,
  };
}

function formatDelta(valA, valB) {
  if (typeof valA !== 'number' || typeof valB !== 'number') return '—';
  const diff = valB - valA;
  const sign = diff > 0 ? '+' : '';
  const rounded = Math.abs(diff) >= 10 ? diff.toFixed(1) : diff.toFixed(2);
  return `${sign}${rounded}`;
}

function deriveComparisonMatrix(responseData, traces) {
  if (responseData?.visuals && Object.prototype.hasOwnProperty.call(responseData.visuals, 'comparison_matrix')) {
    return responseData.visuals.comparison_matrix;
  }

  // Path 1: compare_datasets tool trace output
  const compareTrace = traces.find(
    (t) =>
      Array.isArray(t?.comparison?.datasets) ||
      Array.isArray(t?.summary?.datasets) ||
      Array.isArray(t?.datasets)
  );
  const compList =
    compareTrace?.comparison?.datasets ||
    compareTrace?.summary?.datasets ||
    compareTrace?.datasets ||
    null;

  if (Array.isArray(compList) && compList.length >= 2) {
    const entities = compList.map((item) => item.dataset_id || item.id || item.name);
    const rows = [];

    const hasQuality = compList.every((item) => typeof (item.quality_score ?? item.quality?.score) === 'number');
    if (hasQuality) {
      const values = {};
      compList.forEach((item, idx) => {
        values[entities[idx]] = item.quality_score ?? item.quality?.score;
      });
      rows.push({
        metric: 'Data Quality Score',
        values,
        delta_label: formatDelta(values[entities[0]], values[entities[1]]),
      });
    }

    const hasRecords = compList.every((item) => typeof item.record_count === 'number');
    if (hasRecords) {
      const values = {};
      compList.forEach((item, idx) => {
        values[entities[idx]] = item.record_count;
      });
      rows.push({
        metric: 'Record Count',
        values,
        delta_label: formatDelta(values[entities[0]], values[entities[1]]),
      });
    }

    if (rows.length > 0) {
      return {
        title: 'Cross-Offer Comparison',
        entities,
        rows,
      };
    }
  }

  // Path 2: 2+ fetch/quality traces in the same turn
  const datasetTraces = traces.filter((t) => t?.dataset_id && (t?.summary || t?.quality));
  const uniqueMap = new Map();
  datasetTraces.forEach((t) => {
    if (!uniqueMap.has(t.dataset_id)) uniqueMap.set(t.dataset_id, t);
  });

  if (uniqueMap.size < 2) return null;

  const selected = Array.from(uniqueMap.values()).slice(0, 4);
  const entities = selected.map((t) => t.dataset_id);
  const rows = [];

  if (selected.every((t) => typeof t?.quality?.score === 'number')) {
    const values = {};
    selected.forEach((t) => {
      values[t.dataset_id] = t.quality.score;
    });
    rows.push({
      metric: 'Data Quality Score',
      values,
      delta_label: formatDelta(values[entities[0]], values[entities[1]]),
    });
  }

  if (selected.every((t) => typeof (t?.summary?.record_count ?? t?.quality?.record_count) === 'number')) {
    const values = {};
    selected.forEach((t) => {
      values[t.dataset_id] = t?.summary?.record_count ?? t?.quality?.record_count;
    });
    rows.push({
      metric: 'Sampled Records',
      values,
      delta_label: formatDelta(values[entities[0]], values[entities[1]]),
    });
  }

  // Shared numeric_stats means
  const firstStats = selected[0]?.summary?.numeric_stats || {};
  Object.keys(firstStats).forEach((metricKey) => {
    const allHave = selected.every(
      (t) => typeof t?.summary?.numeric_stats?.[metricKey]?.mean === 'number'
    );
    if (allHave) {
      const values = {};
      selected.forEach((t) => {
        const mean = t.summary.numeric_stats[metricKey].mean;
        values[t.dataset_id] = Number.isInteger(mean) ? mean : Number(mean.toFixed(2));
      });
      rows.push({
        metric: `${metricKey} (mean)`,
        values,
        delta_label: formatDelta(values[entities[0]], values[entities[1]]),
      });
    }
  });

  if (rows.length === 0) return null;

  return {
    title: 'Cross-Offer Comparison',
    entities,
    rows: rows.slice(0, 6),
  };
}

function deriveActionChecklist(responseData, traces) {
  if (Array.isArray(responseData?.action_checklist)) {
    return responseData.action_checklist;
  }

  const items = [];
  traces.forEach((trace) => {
    const q = trace?.quality;
    if (!q) return;
    const targetLabel = trace.dataset_name || trace.dataset_id || 'connected offer';

    if ((q.outlier_count ?? 0) > 0 || q.status === 'critical') {
      items.push({
        urgency: 'now',
        title: `Inspect flagged anomaly in ${targetLabel}`,
        detail:
          Array.isArray(q.flags) && q.flags.length > 0
            ? q.flags[0]
            : `${q.outlier_count ?? 1} statistical outlier(s) detected in latest batch.`,
      });
    }

    if ((q.missing_count ?? 0) > 0 || (q.stale_count ?? 0) > 0) {
      items.push({
        urgency: 'today',
        title: `Verify sensor continuity for ${targetLabel}`,
        detail: `${q.missing_count ?? 0} missing reading(s) and ${q.stale_count ?? 0} stale timestamp(s) reported.`,
      });
    }

    if (q.status === 'good' && items.length < 3) {
      items.push({
        urgency: 'monitor',
        title: `Continue routine monitoring on ${targetLabel}`,
        detail: `Quality score ${q.score ?? 100}/100 across ${q.record_count ?? 'sampled'} records.`,
      });
    }
  });

  return items.slice(0, 4);
}

function deriveFollowUpPrompts(responseData, traces, datasets) {
  if (Array.isArray(responseData?.follow_up_prompts) && responseData.follow_up_prompts.length > 0) {
    return responseData.follow_up_prompts;
  }

  const prompts = [];
  const queriedIds = Array.from(
    new Set(traces.map((t) => t?.dataset_id).filter(Boolean))
  );
  const allDatasets = Array.isArray(datasets) ? datasets : [];

  if (queriedIds.length === 1) {
    const currentId = queriedIds[0];
    prompts.push(`Run a full data quality audit on ${currentId}`);
    const other = allDatasets.find((d) => d?.id && d.id !== currentId);
    if (other) {
      prompts.push(`Compare ${currentId} vs ${other.id}`);
    }
  } else if (queriedIds.length >= 2) {
    prompts.push(`Check anomalies and outliers in ${queriedIds[0]}`);
    prompts.push(`Check anomalies and outliers in ${queriedIds[1]}`);
  } else if (allDatasets.length > 0 && allDatasets[0]?.id) {
    prompts.push(`Summarize ${allDatasets[0].name || allDatasets[0].id}`);
  }

  if (allDatasets.length > 0 && prompts.length < 3) {
    prompts.push('List all registered DS2 data offers and status');
  }

  return prompts.slice(0, 3);
}

export function enrichAssistantMessage(responseData, datasets = []) {
  const traces = Array.isArray(responseData?.tool_trace) ? responseData.tool_trace : [];

  const geoMap = deriveGeoMap(responseData, traces, datasets);
  const comparisonMatrix = deriveComparisonMatrix(responseData, traces);
  const actionChecklist = deriveActionChecklist(responseData, traces);
  const followUpPrompts = deriveFollowUpPrompts(responseData, traces, datasets);

  return {
    role: 'assistant',
    content: responseData?.reply || 'No response received.',
    mode: responseData?.mode,
    persona: responseData?.persona,
    language: responseData?.language,
    tool_trace: traces,
    visuals: {
      geo_map: geoMap,
      farm_map: responseData?.visuals?.farm_map || null,
      kpi_cards: Array.isArray(responseData?.visuals?.kpi_cards)
        ? responseData.visuals.kpi_cards
        : [],
      ranked_list: responseData?.visuals?.ranked_list || null,
      comparison_matrix: comparisonMatrix,
      chart: responseData?.visuals?.chart || null,
      raw_vs_clean: responseData?.visuals?.raw_vs_clean || null,
    },
    action_checklist: actionChecklist,
    follow_up_prompts: followUpPrompts,
    timestamp: new Date().toISOString(),
  };
}
