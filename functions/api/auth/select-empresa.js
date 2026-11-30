import { signSession } from '../../_lib/crypto.js';
import { sessionCookie } from '../../_lib/auth.js';
import { error, ok } from '../../_lib/response.js';

export async function onRequestPost(context) {
  const { request, env, data } = context;
  if (!env.DB || !env.SESSION_SECRET) return error('DB/SESSION_SECRET no configurado', 500);
  let body;
  try { body = await request.json(); } catch { return error('JSON inválido', 400); }
  const empresaId = Number(body.empresa_id);
  if (!empresaId) return error('empresa_id requerido', 400);
  const session = data.session;
  if (!session) return error('No autenticado', 401);
  if (session.rol !== 'master' && Number(session.empresa_id) !== empresaId) return error('Empresa no autorizada', 403);
  const empresa = await env.DB.prepare('SELECT id, nombre, rif, activo FROM empresas WHERE id=? LIMIT 1').bind(empresaId).first();
  if (!empresa || !empresa.activo) return error('Empresa no encontrada o inactiva', 404);
  const payload = { ...session, empresa_id: empresa.id, iat: Date.now(), exp: Date.now() + 28800000 };
  const token = await signSession(payload, env.SESSION_SECRET);
  const secure = new URL(request.url).protocol === 'https:';
  return new Response(JSON.stringify({ ok: true, empresa: { id: empresa.id, nombre: empresa.nombre, rif: empresa.rif }, user: { ...payload, id: payload.id ?? payload.sub } }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': sessionCookie(token, 28800, secure) },
  });
}
