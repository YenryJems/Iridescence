// Client-side UI Preview Mode data used ONLY when the user clicks "Preview UI"
// while the FastAPI backend is offline. Uses generic synthetic offers so no
// real pilot names or schemas are hardcoded.

export const PREVIEW_HEALTH = {
  status: 'ok',
  service: 'Iridescence (UI Preview)',
  use_mock_data: true,
  llm_configured: false,
  dataset_count: 3,
  supported_languages: ['en', 'el', 'sl', 'ro'],
  supported_personas: ['field_operator', 'analyst', 'city_officer'],
};

export const PREVIEW_DATASETS = [
  {
    id: 'sample_offer_a',
    name: 'Sample Offer A — Field Irrigation Stream',
    region: 'Region Alpha',
    domain: 'agriculture',
    endpoint_path: '/api/v1/connector/data/sample-offer-a',
    agreement_id: 'urn:ds2:agreement:preview-001',
    region_centroid: [39.639, 22.419],
    description: 'Synthetic preview stream for testing Geo-Map markers, quality flags, and checklists.',
    is_placeholder: true,
  },
  {
    id: 'sample_offer_b',
    name: 'Sample Offer B — Regional Water Grid',
    region: 'Region Beta',
    domain: 'water',
    endpoint_path: '/api/v1/connector/data/sample-offer-b',
    agreement_id: 'urn:ds2:agreement:preview-002',
    region_centroid: [46.0569, 14.5058],
    description: 'Synthetic preview stream for testing cross-offer comparison and tabular traces.',
    is_placeholder: true,
  },
  {
    id: 'sample_offer_c',
    name: 'Sample Offer C — Microclimate & Air Network',
    region: 'Region Gamma',
    domain: 'environment',
    endpoint_path: '/api/v1/connector/data/sample-offer-c',
    agreement_id: 'urn:ds2:agreement:preview-003',
    region_centroid: [46.7712, 23.6236],
    description: 'Synthetic preview stream for testing multi-offer filtering and domain tags.',
    is_placeholder: true,
  },
];

export function buildPreviewChatResponse({ message, language = 'en', persona = 'field_operator' }) {
  const lower = String(message || '').toLowerCase();
  const isCompare = lower.includes('compare') || lower.includes('vs');

  const traceA = {
    tool: 'fetch_dataset',
    dataset_id: 'sample_offer_a',
    dataset_name: 'Sample Offer A — Field Irrigation Stream',
    endpoint: '/api/v1/connector/data/sample-offer-a',
    status: 'ok',
    latency_ms: 14.2,
    source_mode: 'preview',
    pagination: { page: 1, pageSize: 100, total: 1240 },
    quality: {
      score: 82,
      status: 'warning',
      record_count: 4,
      missing_count: 1,
      stale_count: 0,
      outlier_count: 1,
      flags: [
        '1 missing reading detected in soil_moisture_pct',
        '1 statistical outlier detected in irrigation_flow_lpm (148.5 vs 12.8 mean)',
      ],
    },
    summary: {
      record_count: 4,
      columns: ['station_id', 'lat', 'lon', 'soil_moisture_pct', 'irrigation_flow_lpm'],
      numeric_stats: {
        soil_moisture_pct: { count: 3, min: 18.4, max: 31.2, mean: 26.0, median: 28.4, std: 5.4 },
        irrigation_flow_lpm: { count: 4, min: 11.8, max: 148.5, mean: 46.5, median: 12.9, std: 58.9 },
      },
      sample_rows: [
        { station_id: 'ST-01', lat: 39.642, lon: 22.411, soil_moisture_pct: 28.4, irrigation_flow_lpm: 12.4 },
        { station_id: 'ST-02', lat: 39.651, lon: 22.432, soil_moisture_pct: 18.4, irrigation_flow_lpm: 148.5 },
        { station_id: 'ST-03', lat: 39.628, lon: 22.405, soil_moisture_pct: null, irrigation_flow_lpm: 13.1 },
        { station_id: 'ST-04', lat: 39.635, lon: 22.426, soil_moisture_pct: 31.2, irrigation_flow_lpm: 12.0 },
      ],
    },
  };

  const traceB = {
    tool: 'fetch_dataset',
    dataset_id: 'sample_offer_b',
    dataset_name: 'Sample Offer B — Regional Water Grid',
    endpoint: '/api/v1/connector/data/sample-offer-b',
    status: 'ok',
    latency_ms: 18.7,
    source_mode: 'preview',
    pagination: { page: 1, pageSize: 100, total: 860 },
    quality: {
      score: 94,
      status: 'good',
      record_count: 4,
      missing_count: 0,
      stale_count: 0,
      outlier_count: 0,
      flags: [],
    },
    summary: {
      record_count: 4,
      columns: ['station_id', 'soil_moisture_pct', 'irrigation_flow_lpm'],
      numeric_stats: {
        soil_moisture_pct: { count: 4, min: 27.5, max: 34.0, mean: 30.8, median: 30.9, std: 2.3 },
        irrigation_flow_lpm: { count: 4, min: 11.2, max: 14.1, mean: 12.6, median: 12.5, std: 1.1 },
      },
      sample_rows: [
        { station_id: 'WG-10', soil_moisture_pct: 30.2, irrigation_flow_lpm: 12.4 },
        { station_id: 'WG-11', soil_moisture_pct: 34.0, irrigation_flow_lpm: 14.1 },
      ],
    },
  };

  const reply = isCompare
    ? `**UI Preview (${persona} · ${language.toUpperCase()}):** Comparing **Sample Offer A** and **Sample Offer B**.\n\n- **Sample Offer A** shows a quality score of **82/100** with one flow outlier at \`ST-02\` (148.5 L/min) and one missing moisture reading at \`ST-03\`.\n- **Sample Offer B** is healthy at **94/100** with steady flow averaging \`12.6 L/min\`.`
    : `**UI Preview (${persona} · ${language.toUpperCase()}):** Summary for **Sample Offer A**.\n\n- **Station ST-02** reports low soil moisture (**18.4%**) paired with an irrigation flow spike (**148.5 L/min**).\n- **Station ST-03** has 1 missing \`soil_moisture_pct\` reading in the latest batch.`;

  return {
    reply,
    language,
    persona,
    mode: 'mock_agent',
    tool_trace: isCompare ? [traceA, traceB] : [traceA],
  };
}
