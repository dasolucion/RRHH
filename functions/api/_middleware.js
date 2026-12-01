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

const RATE_LIMITS = new Map();
const RATE_RULES = [
  { prefix: '/api/auth/login', limit: 10, windowMs: 10 * 60 * 1000 },
  { prefix: '/api/portal/session', limit: 30, windowMs: 10 * 60 * 1000 },
];

function getClientIp(request) {
  return request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'unknown';
}

function checkRateLimit(request, path) {
  const rule = RATE_RULES.find(r => path.startsWith(r.prefix));
  if (!rule) return null;
  const ip = getClientIp(request);
  const key = `${ip}:${rule.prefix}`;
  const now = Date.now();
  const entry = RATE_LIMITS.get(key);
  if (!entry || now > entry.resetAt) {
    RATE_LIMITS.set(key, { count: 1, resetAt: now + rule.windowMs });
  } else {
    entry.count += 1;
    if (entry.count > rule.limit) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      return { retryAfter };
    }
  }
  if (RATE_LIMITS.size > 5000) {
    for (const [k, v] of RATE_LIMITS.entries()) { if (now > v.resetAt) RATE_LIMITS.delete(k); }
  }
  return null;
}

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export async function onRequest(context) {
  const { request, env } = context;
  const path = new URL(request.url).pathname;

  const limited = checkRateLimit(request, path);
  if (limited) {
    return withSecurityHeaders(error('Demasiadas solicitudes. Intente más tarde.', 429, { retryAfter: limited.retryAfter }));
  }

  let response;
  if (PUBLIC_PATHS.has(path) || path.startsWith('/api/rpc/')) {
    response = await context.next();
  } else {
    const isStorage = path.startsWith('/api/storage/');
    if (!env.SESSION_SECRET) {
      response = isStorage ? await context.next() : error('SESSION_SECRET no configurado', 500);
    } else {
      const session = await getSession(request, env);
      if (session) context.data.session = session;
      if (isStorage) response = await context.next();
      else if (!session) response = error('No autenticado', 401);
      else response = await context.next();
    }
  }

  return withSecurityHeaders(response);
}
