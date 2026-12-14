import { error, ok } from '../../_lib/response.js';
import {
  ALLOWED_TABLES, canWrite, CREATED_AT_TABLES, sanitizeSelect, SENSITIVE_COLUMNS,
  TEXT_ID_TABLES, TOKEN_TABLES, UPDATED_AT_TABLES, UPSERT_KEYS,
} from '../../_lib/db.js';
import { filterFields, isPortal, portalReadScope, portalWriteScope } from '../../_lib/portal.js';
import { hashPassword } from '../../_lib/crypto.js';
import { canAccessTable, canDeleteTable } from '../../_lib/access.js';

function isIdent(name) { return /^[a-zA-Z0-9_]+$/.test(name); }

function stripSensitive(table, row) {
  const blocked = SENSITIVE_COLUMNS[table];
  if (!blocked || !row || typeof row !== 'object') return row;
  const out = { ...row };
  for (const c of blocked) delete out[c];
  return out;
}

function normalizeValue(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v;
  if (v === null || v === undefined) return null;
  return typeof v === 'object' && v !== null ? JSON.stringify(v) : v;
}

function parseFilters(url, table) {
  const filters = [];
  const values = [];
  for (const [k, raw] of url.searchParams.entries()) {
    if (['select', 'limit', 'offset', 'order', 'onConflict'].includes(k)) continue;
    if (!isIdent(k)) return { error: error('Columna invalida: ' + k, 400) };
    if ((SENSITIVE_COLUMNS[table] || new Set()).has(k)) return { error: error('Columna no permitida', 400) };
    let op = '=', v = raw;
    if (raw.startsWith('in.(') && raw.endsWith(')')) {
      op = 'IN';
      v = raw.slice(4, -1).split(',').map(x => x.trim()).filter(x => x !== '');
    } else if (raw.startsWith('!')) { op = '!='; v = raw.slice(1); }
    else if (raw.startsWith('>=')) { op = '>='; v = raw.slice(2); }
    else if (raw.startsWith('<=')) { op = '<='; v = raw.slice(2); }
    else if (raw.startsWith('>')) { op = '>'; v = raw.slice(1); }
    else if (raw.startsWith('<')) { op = '<'; v = raw.slice(1); }
    const coerce = (x) => (x === 'true' ? 1 : x === 'false' ? 0 : x);
    const cv = Array.isArray(v) ? v.map(coerce) : coerce(v);
    filters.push({ column: k, op, value: cv });
    if (Array.isArray(cv)) values.push(...cv); else values.push(cv);
  }
  return { filters, values };
}

function canManageUsers(session) {
  return !!session && (session.rol === 'master' || session.rol === 'administrador');
}
function canWriteClave(table, session) {
  if (table === 'admin_usuarios') return !!session && session.rol === 'master';
  return (table === 'usuarios') && canManageUsers(session);
}
async function assertNotTouchingMasterUser(env, session, targetUserId, nextRole) {
  if (!session || session.rol === 'master') return null;
  if (session.rol !== 'administrador') return 'No autorizado';
  if (String(nextRole || '').toLowerCase() === 'master') return 'Un administrador no puede crear ni asignar rol master';
  if (!targetUserId) return null;
  const row = await env.DB.prepare('SELECT id, rol FROM usuarios WHERE id = ? LIMIT 1').bind(targetUserId).first();
  if (row && String(row.rol || '').toLowerCase() === 'master') return 'Un administrador no puede modificar un usuario master';
  return null;
}

async function prepareWriteRow(table, row, session, { forUpdate = false } = {}) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return { error: error('Payload invalido', 400) };
  if (!isPortal(session) && row.empresa_id !== undefined && !forUpdate) {
    const empId = Number(session?.empresa_id || 0) || 1;
    row = { ...row, empresa_id: empId };
  }
  const clean = {};
  for (const [k, v] of Object.entries(row)) {
    if (!isIdent(k)) return { error: error('Columna invalida: ' + k, 400) };
    if ((SENSITIVE_COLUMNS[table] || new Set()).has(k)) {
      if (k === 'clave' && canWriteClave(table, session)) { /* allow hash below */ }
      else return { error: error('Columna no permitida: ' + k, 400) };
    }
    clean[k] = v;
  }
  if (canWriteClave(table, session) && clean.clave !== undefined) {
    const plain = String(clean.clave || '');
    if (plain && !/^$2[aby]$/.test(plain) && !plain.includes(':')) {
      clean.clave = await hashPassword(plain);
    }
  }
  return { row: clean };
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const session = context.data.session;
  const table = params.table;
  if (!ALLOWED_TABLES.has(table)) return error('Tabla no permitida', 400);
  const url = new URL(request.url);
  const write = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method);
  const access = await canAccessTable(env, session, table, write ? 'write' : 'read');
  if (!access.ok) return error(access.reason || 'No autorizado', 403);

  // GET - list/select
  if (request.method === 'GET') {
    const parsed = parseFilters(url, table);
    if (parsed.error) return parsed.error;
    const { filters, values } = parsed;
    if (isPortal(session)) {
      const scope = portalReadScope(table, session);
      if (scope === null) return error('No autorizado', 403);
      if (scope !== 'public' && scope) { filters.push({ column: scope.column, op: '=', value: scope.value }); values.push(scope.value); }
    }
    let where = '';
    if (filters.length) {
      const parts = filters.map(f => {
        if (f.op === 'IN') return `"${f.column}" IN (${f.value.map(() => '?').join(',')})`;
        return `"${f.column}" ${f.op} ?`;
      });
      where = 'WHERE ' + parts.join(' AND ');
    }
    const cols = sanitizeSelect(table, url.searchParams.get('select'));
    let order = '';
    const ord = url.searchParams.get('order');
    if (ord) {
      const [col, dirRaw] = ord.split('.');
      if (col && isIdent(col)) order = ` ORDER BY "${col}" ${(dirRaw || '').toLowerCase() === 'desc' ? 'DESC' : 'ASC'}`;
    }
    const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '500', 10) || 500, 1), 1000);
    const offset = Math.max(parseInt(url.searchParams.get('offset') || '0', 10) || 0, 0);
    const sql = `SELECT ${cols} FROM "${table}" ${where}${order} LIMIT ${limit} OFFSET ${offset}`;
    const res = await env.DB.prepare(sql).bind(...values).all();
    const rows = (res.results || []).map(r => stripSensitive(table, r));
    return ok(rows);
  }

  // POST - insert/upsert
  if (request.method === 'POST' || request.method === 'PUT') {
    if (!canWrite(session, table)) return error('No autorizado', 403);
    let body; try { body = await request.json(); } catch { return error('JSON invalido', 400); }
    const isUpsert = url.searchParams.get('onConflict') !== null || body?.onConflict || !!UPSERT_KEYS[table];
    const rowsIn = Array.isArray(body?.rows) ? body.rows : (Array.isArray(body) ? body : [body]);
    if (!rowsIn.length) return error('Payload vacio', 400);
    if (isPortal(session)) return error('No autorizado', 403);
    const out = [];
    for (const raw of rowsIn) {
      const prepared = await prepareWriteRow(table, { ...raw }, session);
      if (prepared.error) return prepared.error;
      const row = prepared.row;
      if (table === 'usuarios') {
        const targetId = row.id ?? null;
        const msg = await assertNotTouchingMasterUser(env, session, targetId, row.rol);
        if (msg) return error(msg, 403);
      }
      if (TEXT_ID_TABLES.has(table) && !row.id) row.id = crypto.randomUUID();
      if (TOKEN_TABLES.has(table) && !row.token) row.token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0,8);
      if (CREATED_AT_TABLES.has(table) && !row.created_at) row.created_at = new Date().toISOString();
      if (UPDATED_AT_TABLES.has(table)) row.updated_at = new Date().toISOString();
      if (isUpsert) {
        const conflictRaw = url.searchParams.get('onConflict') || body?.onConflict || UPSERT_KEYS[table] || 'id';
        const conflict = (Array.isArray(conflictRaw) ? conflictRaw : String(conflictRaw).split(',')).map(s=>String(s).trim()).filter(Boolean);
        if (!conflict.length || conflict.some(c => !isIdent(c))) return error('onConflict invalido', 400);
        for (const c of conflict) if (row[c] === undefined || row[c] === null) return error('Falta clave de conflicto: ' + c, 400);
        const cols = Object.keys(row).filter(isIdent);
        if (!cols.length) return error('Sin columnas', 400);
        const vals = cols.map(c => normalizeValue(row[c]));
        const updates = cols.filter(c => !conflict.includes(c));
        const setSql = updates.length ? updates.map(c => `"${c}"=excluded."${c}"`).join(', ') : `${conflict.map(c=>`"${c}"=excluded."${c}"`).join(', ')}`;
        const sql = `INSERT INTO "${table}" (${cols.map(c=>`"${c}"`).join(',')}) VALUES (${cols.map(()=>'?').join(',')}) ON CONFLICT(${conflict.map(c=>`"${c}"`).join(',')}) DO UPDATE SET ${setSql} RETURNING *`;
        const res = await env.DB.prepare(sql).bind(...vals).first();
        out.push(stripSensitive(table, res));
      } else {
        const cols = Object.keys(row).filter(isIdent);
        if (!cols.length) return error('Sin columnas', 400);
        const vals = cols.map(c => normalizeValue(row[c]));
        const sql = `INSERT INTO "${table}" (${cols.map(c=>`"${c}"`).join(',')}) VALUES (${cols.map(()=>'?').join(',')}) RETURNING *`;
        const res = await env.DB.prepare(sql).bind(...vals).first();
        out.push(stripSensitive(table, res));
      }
    }
    return ok(Array.isArray(body) || Array.isArray(body?.rows) ? out : out[0]);
  }

  // DELETE - borrado por filtros (shim: delete().eq(col,val))
  if (request.method === 'DELETE') {
    if (isPortal(session)) return error('No autorizado', 403);
    const accessW = await canAccessTable(env, session, table, 'write');
    if (!accessW.ok) return error(accessW.reason || 'No autorizado', 403);
    const delPerm = await canDeleteTable(env, session, table);
    if (!delPerm.ok) return error(delPerm.reason || 'No autorizado', 403);
    if (table === 'usuarios' || table === 'ventas_secuencias') return error('Borrado fisico no permitido', 403);

    const parsed = parseFilters(url, table);
    if (parsed.error) return parsed.error;
    const { filters, values } = parsed;
    if (!filters.length) return error('Filtro requerido para borrar', 400);

    const parts = filters.map(f => {
      if (f.op === 'IN') return `"${f.column}" IN (${f.value.map(() => '?').join(',')})`;
      return `"${f.column}" ${f.op} ?`;
    });
    const where = 'WHERE ' + parts.join(' AND ');
    const res = await env.DB.prepare(`DELETE FROM "${table}" ${where} RETURNING id`).bind(...values).all();
    const deleted = (res?.results || []).map(r => r.id);
    return ok({ deleted, count: deleted.length });
  }

  return error('Metodo no permitido', 405);
}
