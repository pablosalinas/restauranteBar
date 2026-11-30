const buildUrl = (route: string) => {
  const clean = route.startsWith('/') ? route : `/${route}`;
  if (import.meta.env.PROD) {
    const [path, qs] = clean.split('?');
    return `./api/index.php?route=${encodeURIComponent(path)}${qs ? '&' + qs : ''}`;
  }
  return `/api${clean}`;
};

async function request<T>(route: string, options?: RequestInit): Promise<T> {
  const empresaId = localStorage.getItem('rb_empresa_id') || '1';
  const ejercicioId = localStorage.getItem('rb_ejercicio_id') || '1';
  let userRole = '';
  try {
    const empRaw = localStorage.getItem('rb_empleado');
    if (empRaw) userRole = JSON.parse(empRaw).rol || '';
  } catch {}
  const res = await fetch(buildUrl(route), {
    headers: {
      'Content-Type': 'application/json',
      'X-Empresa-Id': empresaId,
      'X-Ejercicio-Id': ejercicioId,
      ...(userRole ? { 'X-User-Role': userRole } : {}),
      ...(options?.headers || {}),
    },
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
