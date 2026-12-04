import { error, ok } from '../../_lib/response.js';
import { PRODUCT_MODULES } from '../../_lib/access.js';

function isMaster(session) { return session && session.rol === 'master'; }

export async function onRequestGet(context) {
  const { env } = context;
  const session = context.data.session;
  if (!isMaster(session)) return error('No autorizado', 403);
  const usersR = await env.DB.prepare('SELECT id, nombre, usuario, rol, activo FROM usuarios ORDER BY id').all();
  const users = (usersR?.results || []).map(u => ({ ...u, clave: undefined }));
  let rows = [];
  try {
    const r = await env.DB.prepare("SELECT id, usuario_id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar FROM roles_permisos WHERE modulo LIKE 'mod_%'").all();
    rows = r?.results || [];
  } catch (e) { rows = []; }
  return ok({ users, modules: PRODUCT_MODULES, rows });
}

export async function onRequestPost(context) {
  const { env, request } = context;
  const session = context.data.session;
  if (!isMaster(session)) return error('No autorizado', 403);
  let body; try { body = await request.json(); } catch { return error('JSON invalido', 400); }
  const usuarioId = Number(body.usuario_id);
  const modulo = String(body.modulo || '');
  if (!usuarioId || !PRODUCT_MODULES.find(m => m.key === modulo)) return error('Datos inválidos', 400);
  const ver = body.ver ? 1 : 0;
  const escribir = body.escribir ? 1 : 0;
  const puede_ver = ver ? 1 : 0;
  const puede_crear = escribir ? 1 : 0;
  const puede_editar = escribir ? 1 : 0;
  const puede_borrar = escribir ? 1 : 0;
  const puede_imprimir = ver ? 1 : 0;
  const puede_firmar = escribir ? 1 : 0;
  const rolR = await env.DB.prepare('SELECT rol FROM usuarios WHERE id = ? LIMIT 1').bind(usuarioId).first();
  const rol = rolR?.rol || 'consulta';
  const existing = await env.DB.prepare("SELECT id FROM roles_permisos WHERE usuario_id = ? AND modulo = ? LIMIT 1").bind(usuarioId, modulo).first();
  if (existing?.id) {
    await env.DB.prepare("UPDATE roles_permisos SET rol=?, puede_ver=?, puede_crear=?, puede_editar=?, puede_borrar=?, puede_imprimir=?, puede_firmar=? WHERE id=?")
      .bind(rol, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, existing.id).run();
  } else {
    const id = `usr-${usuarioId}-${modulo}`;
    await env.DB.prepare("INSERT INTO roles_permisos (id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, usuario_id) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .bind(id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, usuarioId).run();
  }
  return ok({ ok: true, usuario_id: usuarioId, modulo, ver: !!puede_ver, escribir: !!puede_crear });
}
