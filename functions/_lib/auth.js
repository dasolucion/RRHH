import { verifySession } from './crypto.js';
import { error } from './response.js';
import { PORTAL_COOKIE } from './portal.js';

const COOKIE_NAME = 'optica_session';

export function getCookie(request, name = COOKIE_NAME) {
  const cookie = request.headers.get('Cookie') || '';
  for (const part of cookie.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function sessionCookie(token, maxAge = 60 * 60 * 8, secure = true) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearSessionCookie(secure = true) {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
}

export function portalCookie(token, maxAge = 60 * 60, secure = true) {
  const parts = [
    `${PORTAL_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearPortalCookie(secure = true) {
  return `${PORTAL_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
}

export async function getSession(request, env) {
  const secret = env.SESSION_SECRET;
  if (!secret) return null;
  const userToken = getCookie(request);
  if (userToken) {
    const session = await verifySession(userToken, secret);
    if (session) return session;
  }
  const portalToken = getCookie(request, PORTAL_COOKIE);
  if (portalToken) {
    const session = await verifySession(portalToken, secret);
    if (session) return session;
  }
  return null;
}

export async function requireSession(request, env) {
  const session = await getSession(request, env);
  if (!session) return { ok: false, response: error('No autenticado', 401) };
  return { ok: true, session };
}

export function requireRole(session, roles = []) {
  if (!session) return error('No autenticado', 401);
  if (roles.length && !roles.includes(session.rol)) return error('No autorizado', 403);
  return null;
}
