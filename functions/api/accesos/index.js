import { error, ok } from '../../_lib/response.js';
import { PRODUCT_MODULES, MODULE_FUNCTIONS, allAccessModuleKeys } from '../../_lib/access.js';

function canManageAccess(session) { return session && (session.rol === 'master' || session.rol === 'administrador'); }
async function assertNotMasterTarget(env, session, usuarioId) {
  if (!session || session.rol === 'master') return null;
  const row = await env.DB.prepare('SELECT rol FROM usuarios WHERE id = ? LIMIT 1').bind(Number(usuarioId)).first();
  if (row && String(row.rol || '').toLowerCase() === 'master') return 'Un administrador no puede modificar accesos de un usuario master';
  return null;
}

export async function onRequestGet(context) {
  const { env } = context;
  const session = context.data.session;
  if (!canManageAccess(session)) return error('No autorizado', 403);
  const usersR = await env.DB.prepare('SELECT id, nombre, usuario, rol, activo FROM usuarios ORDER BY id').all();
  const users = (usersR?.results || []).map(u => ({ ...u, clave: undefined }));
  let roles = []; let usuarioRolModulo = [];
  try { roles = (await env.DB.prepare('SELECT id,nombre,fijo FROM roles ORDER BY fijo DESC,nombre').all())?.results || []; } catch(e) { roles = [{id:'rol_master',nombre:'master',fijo:1},{id:'rol_administrador',nombre:'administrador',fijo:1},{id:'rol_consulta',nombre:'consulta',fijo:1}]; }
  try { usuarioRolModulo = (await env.DB.prepare('SELECT usuario_id,modulo,rol FROM usuario_rol_modulo').all())?.results || []; } catch(e) {}
  let rows = [];
  try {
    const r = await env.DB.prepare("SELECT id, usuario_id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, puede_sensorial, puede_documento FROM roles_permisos WHERE modulo LIKE 'mod_%' OR modulo LIKE 'prod_fn_%' OR modulo LIKE 'ventas_fn_%' OR modulo NOT LIKE 'mod_%'").all();
    rows = r?.results || [];
  } catch (e) { rows = []; }
  return ok({ users, roles, usuarioRolModulo, MODULES: PRODUCT_MODULES, rows, moduleFunctions: MODULE_FUNCTIONS });
}

async function upsertPermiso(env, usuarioId, modulo, fields) {
  const rolR = await env.DB.prepare('SELECT rol FROM usuarios WHERE id = ? LIMIT 1').bind(usuarioId).first();
  const rol = rolR?.rol || 'consulta';
  if (rol === 'master') return { skipped: true, reason: 'master' }; // master no se restringe
  const puede_ver = fields.puede_ver ? 1 : 0;
  const puede_crear = fields.puede_crear ? 1 : 0;
  const puede_editar = fields.puede_editar ? 1 : 0;
  const puede_borrar = fields.puede_borrar ? 1 : 0;
  const puede_imprimir = fields.puede_imprimir ? 1 : 0;
  const puede_firmar = fields.puede_firmar ? 1 : 0;
  const puede_sensorial = fields.puede_sensorial ? 1 : 0;
  const puede_documento = fields.puede_documento ? 1 : 0;
  const existing = await env.DB.prepare("SELECT id FROM roles_permisos WHERE usuario_id = ? AND modulo = ? LIMIT 1").bind(usuarioId, modulo).first();
  if (existing?.id) {
    await env.DB.prepare("UPDATE roles_permisos SET rol=?, puede_ver=?, puede_crear=?, puede_editar=?, puede_borrar=?, puede_imprimir=?, puede_firmar=?, puede_sensorial=?, puede_documento=? WHERE id=?")
      .bind(rol, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, puede_sensorial, puede_documento, existing.id).run();
  } else {
    const id = `usr-${usuarioId}-${modulo}`;
    await env.DB.prepare("INSERT INTO roles_permisos (id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, puede_sensorial, puede_documento, usuario_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, puede_sensorial, puede_documento, usuarioId).run();
  }
  return { ok: true, usuario_id: usuarioId, modulo, rol };
}

export async function onRequestPost(context) {
  const { env, request } = context;
  const session = context.data.session;
  if (!canManageAccess(session)) return error('No autorizado', 403);
  let body; try { body = await request.json(); } catch { return error('JSON invalido', 400); }
  const modulo = String(body.modulo || '');
  if (Array.isArray(body.usuarioRolModulo)) {
    for (const row of body.usuarioRolModulo) {
      const denied = await assertNotMasterTarget(env, session, row.usuario_id);
      if (denied) return error(denied, 403);
      await env.DB.prepare('INSERT INTO usuario_rol_modulo (usuario_id,modulo,rol) VALUES (?,?,?) ON CONFLICT(usuario_id,modulo) DO UPDATE SET rol=excluded.rol').bind(Number(row.usuario_id), String(row.modulo), String(row.rol)).run();
    }
    return ok({ ok: true, saved: body.usuarioRolModulo.length });
  }
  const allowedKeys = new Set(allAccessModuleKeys());
  try { const mf = await env.DB.prepare('SELECT modulo,key FROM modulos_funciones').all(); (mf?.results||[]).forEach(x=>allowedKeys.add(x.key)); } catch(e) {}
  if (!allowedKeys.has(modulo)) return error('Datos invalidos', 400);

  // Bulk por modulo: { modulo, rows: [{usuario_id, puede_ver..puede_firmar}] }
  if (Array.isArray(body.rows)) {
    const results = [];
    for (const row of body.rows) {
      const usuarioId = Number(row.usuario_id);
      if (!usuarioId) continue;
      const denied = await assertNotMasterTarget(env, session, usuarioId);
      if (denied) return error(denied, 403);
      results.push(await upsertPermiso(env, usuarioId, modulo, row));
    }
    return ok({ ok: true, modulo, saved: results.filter(r=>r && r.ok).length });
  }

  // Compat: fila individual (legacy ver/escribir o campos explicitos)
  const usuarioId = Number(body.usuario_id);
  if (!usuarioId) return error('Datos invalidos', 400);
  const denied = await assertNotMasterTarget(env, session, usuarioId);
  if (denied) return error(denied, 403);
  let fields;
  if ('puede_ver' in body || 'puede_crear' in body) {
    fields = body;
  } else {
    const ver = body.ver ? 1 : 0;
    const escribir = body.escribir ? 1 : 0;
    fields = { puede_ver:ver, puede_crear:escribir, puede_editar:escribir, puede_borrar:escribir, puede_imprimir:ver, puede_firmar:escribir };
  }
  const r = await upsertPermiso(env, usuarioId, modulo, fields);
  return ok({ ok: true, usuario_id: usuarioId, modulo, ver: !!fields.puede_ver, escribir: !!(fields.puede_crear||fields.puede_editar||fields.puede_borrar) });
}
