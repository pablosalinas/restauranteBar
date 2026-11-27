const buildUrl = (route: string) => {
  const clean = route.startsWith('/') ? route : `/${route}`;
  if (import.meta.env.PROD) {
    const [path, qs] = clean.split('?');
    return `./api/index.php?route=${encodeURIComponent(path)}${qs ? '&' + qs : ''}`;
  }
  return `/api${clean}`;
};

async function request<T>(route: string, options?: RequestInit): Promise<T> {
  const res = await fetch(buildUrl(route), {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Error HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  get: <T>(route: string) => request<T>(route),
  post: <T>(route: string, body: unknown) =>
    request<T>(route, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(route: string, body: unknown) =>
    request<T>(route, { method: 'PUT', body: JSON.stringify(body) }),
  // Borrado lógico estricto (activo = 0), nunca DELETE SQL
  softDelete: <T>(route: string) =>
    request<T>(route, { method: 'POST', body: JSON.stringify({ _action: 'delete' }) }),
};
