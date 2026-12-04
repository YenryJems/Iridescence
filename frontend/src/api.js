const JSON_HEADERS = {
  'Content-Type': 'application/json',
};

async function parseResponse(response) {
  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const detail =
      typeof payload === 'object' && payload !== null
        ? payload.detail || payload.error || JSON.stringify(payload)
        : payload;
    throw new Error(detail || `Request failed with status ${response.status}`);
  }

  return payload;
}

export async function fetchHealth() {
  const response = await fetch('/api/health');
  return parseResponse(response);
}

export async function fetchDatasets() {
  const response = await fetch('/api/datasets');
  return parseResponse(response);
}

export async function createDataset(payload) {
  const response = await fetch('/api/datasets', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function inspectDataset(
  datasetId,
  { page = 1, pageSize = 25, fromTime = '', toTime = '' } = {}
) {
  const params = new URLSearchParams();
  if (page) params.set('page', String(page));
  if (pageSize) params.set('pageSize', String(pageSize));
  if (fromTime && fromTime.trim()) params.set('fromTime', fromTime.trim());
  if (toTime && toTime.trim()) params.set('toTime', toTime.trim());

  const query = params.toString();
  const url = `/api/datasets/${encodeURIComponent(datasetId)}/inspect${query ? `?${query}` : ''}`;
  const response = await fetch(url);
  return parseResponse(response);
}

export async function fetchMapFields({
  layer = 'water_status',
  timeWindow = '24h',
  year = 2024,
} = {}) {
  const params = new URLSearchParams();
  params.set('layer', layer);
  if (layer === 'yield' || layer === 'irrigation_use') {
    params.set('year', String(year));
  } else {
    params.set('time_window', timeWindow);
  }
  const response = await fetch(`/api/map/fields?${params.toString()}`);
  return parseResponse(response);
}

export async function translateTexts({ texts = [], targetLanguage = 'en' }) {
  const response = await fetch('/api/translate', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({
      texts,
      target_language: targetLanguage,
    }),
  });
  return parseResponse(response);
}

export async function sendChat({ message, language = 'en', persona = 'general', history = [] }) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({
      message,
      language,
      persona,
      history,
    }),
  });
  return parseResponse(response);
}
