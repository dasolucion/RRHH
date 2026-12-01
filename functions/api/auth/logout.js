import { clearPortalCookie, clearSessionCookie } from '../../_lib/auth.js';

export async function onRequestPost(context) {
  const secure = new URL(context.request.url).protocol === 'https:';
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8' });
  headers.append('Set-Cookie', clearSessionCookie(secure));
  headers.append('Set-Cookie', clearPortalCookie(secure));
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
}
