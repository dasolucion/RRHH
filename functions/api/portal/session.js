import { error } from '../../_lib/response.js';
import { PORTAL_MAX_AGE, resolvePortalToken, signPortalSession } from '../../_lib/portal.js';
import { portalCookie } from '../../_lib/auth.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return error('DB binding no configurado', 500);
  if (!env.SESSION_SECRET) return error('SESSION_SECRET no configurado', 500);

  let body;
  try { body = await request.json(); } catch { return error('JSON invalido', 400); }
  const token = String(body.token || '');
  const tipo = String(body.tipo || '');
  if (!token || !tipo) return error('Token y tipo requeridos', 400);

  const payload = await resolvePortalToken(env, token, tipo);
  if (!payload) return error('Token invalido o desactivado', 401);

  const signed = await signPortalSession(env, payload);
  const secure = new URL(request.url).protocol === 'https:';
  return new Response(JSON.stringify({ ok: true, scope: payload.scope }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Set-Cookie': portalCookie(signed, PORTAL_MAX_AGE, secure),
      'Cache-Control': 'no-store',
    },
  });
}
