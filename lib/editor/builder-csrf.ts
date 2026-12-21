let cachedCsrfToken = '';

async function getBuilderCsrfToken(forceRefresh = false): Promise<string> {
  if (typeof window === 'undefined') return '';
  if (!forceRefresh && cachedCsrfToken) return cachedCsrfToken;
  try {
    const res = await fetch(forceRefresh ? '/api/csrf-token?refresh=1' : '/api/csrf-token', {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
    });
    const json = await res.json().catch(() => null);
    if (json?.token && typeof json.token === 'string') {
      cachedCsrfToken = json.token;
      return cachedCsrfToken;
    }
  } catch {}
  return cachedCsrfToken;
}

export async function fetchWithCsrf(input: string, init: RequestInit = {}): Promise<Response> {
  const token = await getBuilderCsrfToken(false);
  const headers = new Headers(init.headers || undefined);
  if (token) headers.set('X-CSRF-Token', token);

  let res = await fetch(input, {
    ...init,
    credentials: init.credentials || 'same-origin',
    headers,
  });

  if (res.status === 403) {
    const body = await res.clone().json().catch(() => null);
    const code = body?.error?.code || body?.code;
    if (code === 'CSRF_INVALID') {
      const freshToken = await getBuilderCsrfToken(true);
      if (freshToken) {
        const retryHeaders = new Headers(init.headers || undefined);
        retryHeaders.set('X-CSRF-Token', freshToken);
        res = await fetch(input, {
          ...init,
          credentials: init.credentials || 'same-origin',
          headers: retryHeaders,
        });
      }
    }
  }

  return res;
}
