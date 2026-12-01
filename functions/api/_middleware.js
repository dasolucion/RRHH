import { getSession } from '../_lib/auth.js';
import { error } from '../_lib/response.js';

// Rutas que no requieren sesión. /api/storage/ resuelve sus propios permisos
// (las descargas del expediente siguen siendo accesibles por enlace).
const PUBLIC_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/logout',
  '/api/health',
  '/api/portal/session',
]);

export async function onRequest(context) {
  const { request, env } = context;
  const path = new URL(request.url).pathname;

  if (PUBLIC_PATHS.has(path) || path.startsWith('/api/rpc/')) return context.next();

  const isStorage = path.startsWith('/api/storage/');
  if (!env.SESSION_SECRET) {
    if (isStorage) return context.next();
    return error('SESSION_SECRET no configurado', 500);
  }

  const session = await getSession(request, env);
  if (session) context.data.session = session;

  if (isStorage) return context.next();
  if (!session) return error('No autenticado', 401);
  return context.next();
}
