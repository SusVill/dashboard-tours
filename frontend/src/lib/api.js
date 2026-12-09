// Cliente para hablar con el backend. Agrega el token de sesión a cada petición.
// En desarrollo Vite redirige /api -> http://localhost:3001 (ver vite.config.js)
const BASE = import.meta.env.VITE_API_URL || '';
const TOKEN_KEY = 'mx_token';

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY));

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => (onUnauthorized = fn);

export async function api(path, { method = 'GET', body, formData } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: formData ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new Error('No hay conexión con el servidor. ¿Está corriendo el backend (npm run dev en /backend)?');
  }

  const data = await res.json().catch(() => null);
  if (res.status === 401 && !path.startsWith('/api/auth/login')) {
    setToken(null);
    onUnauthorized();
  }
  if (!res.ok) {
    const sinRespuesta = { 502: 'El servidor no respondió. Intenta de nuevo en un momento.', 503: 'El servidor no está disponible en este momento.', 504: 'El servidor tardó demasiado en responder. Intenta de nuevo.' };
    throw new Error(data?.error || sinRespuesta[res.status] || `Error ${res.status}`);
  }
  return data;
}
