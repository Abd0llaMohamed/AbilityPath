const getCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_FRESH_MS = 4000; // 4 seconds instant cache for rapid tab switching

export function clearApiCache() {
  getCache.clear();
}

export async function apiFetch(endpoint: string, options: RequestInit = {}) {
  const token = localStorage.getItem('token') || '';
  const method = (options.method || 'GET').toUpperCase();
  const cacheKey = `${token.slice(-16)}:${endpoint}`;

  if (method !== 'GET') {
    // Any mutation invalidates GET cache so fresh data is fetched next
    getCache.clear();
  } else {
    const cached = getCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_FRESH_MS) {
      return cached.data;
    }
  }

  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`/api${endpoint}`, {
    ...options,
    headers
  });

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      getCache.clear();
      window.location.href = '/auth';
    }
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || `Request failed with status ${response.status}`);
  }

  const data = await response.json();
  if (method === 'GET') {
    getCache.set(cacheKey, { data, timestamp: Date.now() });
  }
  return data;
}
