import { error, ok } from '../../_lib/response.js';

function canManage(session) { return session && (session.rol === 'master' || session.rol === 'administrador'); }
function nombreValido(n) { return typeof n === 'string' && n.trim().length >= 2 && n.trim().length <= 60; }
function fijoNombre(n) { return ['master','administrador','consulta'].includes(String(n||'').toLowerCase()); }

export async function onRequestGet(context) {
  const { env } = context;
  const session = context.data.session;
  if (!canManage(session)) return error('No autorizado', 403);
  const r = await env.DB.prepare('SELECT id,nombre,empresa_id,fijo FROM roles ORDER BY fijo DESC,nombre').all();
  const um = await env.DB.prepare('SELECT usuario_id,modulo,rol FROM usuario_rol_modulo').all();
  return ok({ roles: r?.results || [], usuarioRolModulo: um?.results || [] });
}

export async function onRequestPost(context) {
  const { env, request } = context;
  const session = context.data.session;
  if (!canManage(session)) return error('No autorizado', 403);
  let body; try { body = await request.json(); } catch { return error('JSON invalido', 400); }
  const nombre = String(body.nombre || '').trim().toLowerCase();
  if (!nombreValido(nombre) || fijoNombre(nombre)) return error('Nombre de rol invalido o reservado', 400);
  const dup = await env.DB.prepare('SELECT id FROM roles WHERE lower(nombre)=? LIMIT 1').bind(nombre).first();
  if (dup) return error('Ya existe un rol con ese nombre', 400);
  const id = 'rol_' + crypto.randomUUID().replace(/-/g,'').slice(0,12);
  await env.DB.prepare('INSERT INTO roles (id,nombre,empresa_id,fijo) VALUES (?,?,?,0)')
    .bind(id, nombre, session.empresaId || null).run();
  return ok({ id, nombre, fijo: 0 });
}

export async function onRequestPatch(context) {
  const { env, request } = context;
  const session = context.data.session;
  if (!canManage(session)) return error('No autorizado', 403);
  let body; try { body = await request.json(); } catch { return error('JSON invalido', 400); }
  const id = String(body.id || '');
  const nombre = String(body.nombre || '').trim().toLowerCase();
  if (!id || !nombreValido(nombre) || fijoNombre(nombre)) return error('Datos invalidos o nombre reservado', 400);
  const row = await env.DB.prepare('SELECT id,nombre,fijo FROM roles WHERE id=? LIMIT 1').bind(id).first();
  if (!row) return error('Rol no encontrado', 404);
  if (Number(row.fijo) === 1) return error('Los roles fijos (master, administrador, consulta) no se pueden renombrar', 403);
  const dup = await env.DB.prepare('SELECT id FROM roles WHERE lower(nombre)=? AND id<>? LIMIT 1').bind(nombre, id).first();
  if (dup) return error('Ya existe un rol con ese nombre', 400);
  const old = String(row.nombre||'').toLowerCase();
  await env.DB.prepare('UPDATE roles SET nombre=? WHERE id=?').bind(nombre, id).run();
  await env.DB.prepare('UPDATE usuarios SET rol=? WHERE lower(rol)=?').bind(nombre, old).run();
  await env.DB.prepare('UPDATE roles_permisos SET rol=? WHERE lower(rol)=?').bind(nombre, old).run();
  await env.DB.prepare('UPDATE usuario_rol_modulo SET rol=? WHERE lower(rol)=?').bind(nombre, old).run();
  return ok({ id, nombre, fijo: 0 });
}

export async function onRequestDelete(context) {
  const { env, request } = context;
  const session = context.data.session;
  if (!canManage(session)) return error('No autorizado', 403);
  let body; try { body = await request.json(); } catch { return error('JSON invalido', 400); }
  const id = String(body.id || '');
  if (!id) return error('Datos invalidos', 400);
  const row = await env.DB.prepare('SELECT id,nombre,fijo FROM roles WHERE id=? LIMIT 1').bind(id).first();
  if (!row) return error('Rol no encontrado', 404);
  if (Number(row.fijo) === 1) return error('Los roles fijos no se pueden eliminar', 403);
  const nombre = String(row.nombre||'').toLowerCase();
  const usuarios = await env.DB.prepare('SELECT COUNT(*) as n FROM usuarios WHERE lower(rol)=?').bind(nombre).first();
  if (Number(usuarios?.n || 0) > 0) return error('No se puede eliminar: hay usuarios asignados a este rol', 409);
  await env.DB.prepare('DELETE FROM roles_permisos WHERE lower(rol)=?').bind(nombre).run();
  await env.DB.prepare('DELETE FROM usuario_rol_modulo WHERE lower(rol)=?').bind(nombre).run();
  await env.DB.prepare('DELETE FROM roles WHERE id=?').bind(id).run();
  return ok({ ok: true, id });
}
