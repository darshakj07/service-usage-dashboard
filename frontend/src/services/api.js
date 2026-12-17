const normalizedRoot = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

const API_BASE = normalizedRoot ? `${normalizedRoot}/api` : '/api';

async function parseResponse(response) {
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const message =
      data?.error || `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

export async function fetchServices(signal) {
  const response = await fetch(`${API_BASE}/services`, { signal });
  return parseResponse(response);
}

export async function fetchUsage(
  { service, startDate, endDate, search } = {},
  signal
) {
  const params = new URLSearchParams();
  if (service && service !== 'all') {
    params.set('service', service);
  }
  if (startDate) {
    params.set('startDate', startDate);
  }
  if (endDate) {
    params.set('endDate', endDate);
  }
  if (search && search.trim()) {
    params.set('search', search.trim());
  }

  const query = params.toString();
  const url = query ? `${API_BASE}/usage?${query}` : `${API_BASE}/usage`;
  const response = await fetch(url, { signal });
  return parseResponse(response);
}
