import { signSession, verifyPassword } from '../../_lib/crypto.js';
import { sessionCookie } from '../../_lib/auth.js';
import { error } from '../../_lib/response.js';
import { getEffectiveModules, getRolPorModulo } from '../../_lib/access.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return error('DB binding no configurado', 500);
  if (!env.SESSION_SECRET) return error('SESSION_SECRET no configurado', 500);
  let body;
  try { body = await request.json(); } catch { return error('JSON invalido', 400); }
  const usuario = String(body.usuario || body.email || '').trim().toLowerCase();
  const clave = String(body.clave || body.password || '');
  if (!usuario || !clave) return error('Usuario y clave requeridos', 400);
  const row = await env.DB.prepare('SELECT id, nombre, usuario, clave, rol, activo FROM usuarios WHERE lower(usuario)=? LIMIT 1').bind(usuario).first();
  if (!row || !row.activo) return error('Credenciales invalidas', 401);
  const valid = await verifyPassword(clave, row.clave);
  if (!valid) return error('Credenciales invalidas', 401);
  const now = Date.now();
  const payload = { sub: row.id, usuario: row.usuario, nombre: row.nombre || row.usuario, rol: row.rol || 'consulta', iat: now, exp: now + 1000 * 60 * 60 * 8 };
  const token = await signSession(payload, env.SESSION_SECRET);
  const secure = new URL(request.url).protocol === 'https:';
  const modulos = await getEffectiveModules(env, { id: row.id, rol: row.rol || 'consulta' });
  return new Response(JSON.stringify({ ok: true, user: { ...payload, id: row.id, modulos } }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': sessionCookie(token, 60 * 60 * 8, secure) },
  });
}
