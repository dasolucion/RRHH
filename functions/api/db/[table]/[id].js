import { error, ok } from '../../../_lib/response.js';
import { ALLOWED_TABLES, canWrite, SENSITIVE_COLUMNS, UPDATED_AT_TABLES } from '../../../_lib/db.js';
import { filterFields, isPortal, portalWriteScope } from '../../../_lib/portal.js';
import { hashPassword } from '../../../_lib/crypto.js';
import { canAccessTable, canDeleteTable } from '../../../_lib/access.js';

function canManageUsers(session) { return !!session && (session.rol === 'master' || session.rol === 'administrador'); }
async function assertNotTouchingMasterUser(env, session, targetUserId, nextRole) {
  if (!session || session.rol === 'master') return null;
  if (session.rol !== 'administrador') return 'No autorizado';
  if (String(nextRole || '').toLowerCase() === 'master') return 'Un administrador no puede crear ni asignar rol master';
  if (!targetUserId) return null;
  const row = await env.DB.prepare('SELECT id, rol FROM usuarios WHERE id = ? LIMIT 1').bind(targetUserId).first();
  if (row && String(row.rol || '').toLowerCase() === 'master') return 'Un administrador no puede modificar un usuario master';
  return null;
}

function isIdent(name) { return /^[a-zA-Z0-9_]+$/.test(name); }

function stripSensitive(table, row) {
  const blocked = SENSITIVE_COLUMNS[table];
  if (!blocked || !row || typeof row !== 'object') return row;
  const out = { ...row };
  for (const c of blocked) delete out[c];
  return out;
}

function normalizeValue(v) {
  return typeof v === 'object' && v !== null ? JSON.stringify(v) : v;
}

export async function onRequestGet(context) {
  const { env, params, data } = context;
  const table = params.table, id = params.id;
  if (!ALLOWED_TABLES.has(table)) return error('Tabla no permitida', 400);
  if (!env.DB) return error('DB binding no configurado', 500);
  if (!isPortal(data.session)) {
    const access = await canAccessTable(env, data.session, table, 'read');
    if (!access.ok) return error(access.reason || 'No autorizado', 403);
  }

  if (isPortal(data.session)) {
    const policy = portalWriteScope(data.session, table);
    // Reutiliza los filtros de escritura como alcance de lectura por id.
    const portal = data.session;
    const allowed =
      (portal.scope === 'expediente' && table === 'empleados') ||
      (portal.scope === 'firma' && ['empleados', 'nominas', 'vacaciones', 'utilidades', 'antiguedad', 'prestaciones', 'firmas_recibos'].includes(table)) ||
      (portal.scope === 'ari' && ['empleados', 'solicitudes_ari'].includes(table));
    if (!allowed) return error('No autorizado', 403);
    if (table === 'empleados' && String(id) !== String(portal.empleado_id)) return error('No autorizado', 403);
    if (table === 'firmas_recibos') {
      const row = await env.DB.prepare('SELECT token FROM "firmas_recibos" WHERE "id" = ? LIMIT 1').bind(id).first();
      if (!row || row.token !== portal.token) return error('No autorizado', 403);
    }
    if (table !== 'empleados' && table !== 'firmas_recibos' && String(id) !== String(portal.documento_id)) {
      return error('No autorizado', 403);
    }
  }

  const res = await env.DB.prepare(`SELECT * FROM "${table}" WHERE "id" = ? LIMIT 1`).bind(id).first();
  if (!res) return error('No encontrado', 404);
  return ok({ data: stripSensitive(table, res) });
}

export async function onRequestPatch(context) {
  const { env, params, request, data } = context;
  const table = params.table, id = params.id;
  if (!ALLOWED_TABLES.has(table)) return error('Tabla no permitida', 400);
  if (!env.DB) return error('DB binding no configurado', 500);
  if (!isPortal(data.session)) {
    const access = await canAccessTable(env, data.session, table, 'write');
    if (!access.ok) return error(access.reason || 'No autorizado', 403);
  }

  const session = data.session;
  let policy = null;
  if (isPortal(session)) {
    policy = portalWriteScope(session, table);
    if (!policy || policy.denied || policy.insert) return error('No autorizado', 403);
    const idFilter = policy.filters.find(([col]) => col === 'id');
    if (!idFilter || String(idFilter[1]) !== String(id)) return error('No autorizado', 403);
  } else if (!canWrite(session, table)) {
    return error('No autorizado', 403);
  }

  let body;
  try { body = await request.json(); } catch { return error('JSON inválido', 400); }
  if (!body || typeof body !== 'object') return error('Body inválido', 400);

  const allowed = policy ? policy.fields : null;
  if (table === 'usuarios') {
    const msg = await assertNotTouchingMasterUser(env, session, id, body.rol);
    if (msg) return error(msg, 403);
  }

  const entries = [];
  for (const [k, v] of Object.entries(body)) {
    if (!isIdent(k) || k === 'id') continue;
    if (allowed && !allowed.includes(k)) continue;
    if (k === 'clave') {
      if (!(table === 'usuarios' && canManageUsers(session))) continue;
    }
    entries.push([k, normalizeValue(v)]);
  }
  if (table === 'usuarios') {
    const idx = entries.findIndex(([k]) => k === 'clave');
    if (idx >= 0) {
      const value = String(entries[idx][1] || '');
      if (value && !value.startsWith('pbkdf2$')) entries[idx][1] = await hashPassword(value);
    }
  }
  if (UPDATED_AT_TABLES.has(table) && !entries.some(([k]) => k === 'updated_at')) {
    entries.push(['updated_at', new Date().toISOString()]);
  }
  if (!entries.length) return error('Sin campos válidos', 400);

  const sets = entries.map(([k]) => `"${k}" = ?`);
  const vals = entries.map(([, v]) => v);
  vals.push(id);

  let sql = `UPDATE "${table}" SET ${sets.join(', ')} WHERE "id" = ?`;
  if (policy) {
    const extra = policy.filters.filter(([col]) => col !== 'id');
    if (extra.length) {
      sql += ' AND ' + extra.map(([col]) => `"${col}" = ?`).join(' AND ');
      for (const [, v] of extra) vals.push(v);
    }
  }
  const res = await env.DB.prepare(sql + ' RETURNING *').bind(...vals).first();
  if (!res) return error('No encontrado', 404);
  return ok({ data: stripSensitive(table, res) });
}

// Borrado físico permitido solo si el rol tiene BORRAR explícito en mod_ventas.
// Solo la tabla de secuencias queda protegida; los maestros se pueden borrar
// siempre que no estén en uso (validado abajo).
const NO_PHYSICAL_DELETE = new Set(['ventas_secuencias']);

// Un maestro no se borra si todavía lo usa algún producto/cliente.
const MAESTRO_USO = {
  ventas_categorias: [['ventas_productos','categoria']],
  ventas_grupos: [['ventas_productos','grupo_id']],
  ventas_tipos_cliente: [['ventas_clientes','tipo_cliente']]
};
// Documentos con dependencias: no se borran físicamente, se anulan (cambio de status).
const DOC_USO = {
  ventas_pedidos: [['ventas_pedido_items','pedido_id'], ['ventas_entregas','pedido_id']],
  ventas_entregas: [['ventas_entrega_items','entrega_id'], ['ventas_facturas','entrega_id']],
  ventas_facturas: [['ventas_factura_items','factura_id'], ['ventas_cobros','factura_id']],
  ventas_cobros: [['ventas_cobro_items','cobro_id']]
};
async function maestroEnUso(env, table, nombre) {
  const checks = MAESTRO_USO[table] || [];
  for (const [tabla, col] of checks) {
    const row = await env.DB.prepare(`SELECT COUNT(*) AS n FROM "${tabla}" WHERE "${col}" = ?`).bind(nombre).first();
    if (row && row.n > 0) return row.n;
  }
  return 0;
}

export async function onRequestDelete(context) {
  const { env, params, data } = context;
  const table = params.table, id = params.id;
  if (!ALLOWED_TABLES.has(table)) return error('Tabla no permitida', 400);
  if (!env.DB) return error('DB binding no configurado', 500);
  if (isPortal(data.session) || !canWrite(data.session, table)) return error('No autorizado', 403);
  if (!isPortal(data.session)) {
    const access = await canDeleteTable(env, data.session, table);
    if (!access.ok) return error(access.reason || 'No autorizado', 403);
  }
  if (table === 'usuarios') {
    const msg = await assertNotTouchingMasterUser(env, data.session, id, null);
    if (msg) return error(msg, 403);
  }
  if (NO_PHYSICAL_DELETE.has(table)) return error('Borrado físico no permitido; use desactivación', 403);
  if (DOC_USO[table]) {
    let n = 0;
    for (const [tabla, col] of DOC_USO[table]) {
      const row = await env.DB.prepare(`SELECT COUNT(*) AS n FROM "${tabla}" WHERE "${col}" = ?`).bind(id).first();
      if (row && row.n > 0) n += row.n;
    }
    if (n > 0) return error(`En uso por ${n} registro(s); anule el documento en vez de borrarlo`, 409);
  }
  if (MAESTRO_USO[table]) {
    const fila = await env.DB.prepare(`SELECT nombre FROM "${table}" WHERE "id" = ?`).bind(id).first();
    if (!fila) return error('No encontrado', 404);
    const n = await maestroEnUso(env, table, fila.nombre);
    if (n > 0) return error(`En uso por ${n} registro(s); no se puede eliminar`, 409);
  }

  const res = await env.DB.prepare(`DELETE FROM "${table}" WHERE "id" = ? RETURNING "id"`).bind(id).first();
  if (!res) return error('No encontrado', 404);
  return ok({ deleted: res.id });
}
