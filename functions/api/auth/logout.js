import { clearSessionCookie } from '../../_lib/auth.js';

export async function onRequestPost(context) {
  const secure = new URL(context.request.url).protocol === 'https:';
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': clearSessionCookie(secure) },
  });
}
