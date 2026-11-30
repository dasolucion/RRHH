import { verifySession } from './crypto.js';

const COOKIE_NAME = 'rrhh_session';

export function getCookie(request) {
  const cookie = request.headers.get('Cookie') || '';
  for (const part of cookie.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === COOKIE_NAME) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function sessionCookie(token, maxAge = 28800, secure = true) {
  const parts = [`${COOKIE_NAME}=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearSessionCookie(secure = true) {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
}

export async function getSession(request, env) {
  if (!env.SESSION_SECRET) return null;
  const token = getCookie(request);
  return token ? verifySession(token, env.SESSION_SECRET) : null;
}
