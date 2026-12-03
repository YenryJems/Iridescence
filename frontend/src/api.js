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

export async function sendChat({ message, language = 'en', persona = 'field_operator', history = [] }) {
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
