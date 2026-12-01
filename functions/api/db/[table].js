import { error, ok } from '../../_lib/response.js';
import {
  ALLOWED_TABLES, canWrite, CREATED_AT_TABLES, sanitizeSelect, SENSITIVE_COLUMNS,
  TEXT_ID_TABLES, TOKEN_TABLES, UPDATED_AT_TABLES, UPSERT_KEYS,
} from '../../_lib/db.js';
import { filterFields, isPortal, portalReadScope, portalWriteScope } from '../../_lib/portal.js';
import { hashPassword } from '../../_lib/crypto.js';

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

function canWriteClave(table, session) {
  return table === 'usuarios' && session?.rol === 'master';
}

function cleanEntries(table, row, session, allowedFields = null) {
  const allowed = allowedFields ? new Set(allowedFields) : null;
  const entries = [];
  if (!row || typeof row !== 'object') return entries;
  for (const [k, v] of Object.entries(row)) {
    if (!isIdent(k)) continue;
    if (k === 'clave' && table !== 'usuarios' && table !== 'admin_usuarios') {
      // Allow clave for non-user tables (empleados, prenomina_borrador, etc.)
    } else if (k === 'clave') {
      if (!canWriteClave(table, session)) continue;
    }
    if (allowed && !allowed.has(k)) continue;
    entries.push([k, normalizeValue(v)]);
  }
  return entries;
}

async function safePreparePassword(table, entries) {
  try {
    const idx = entries.findIndex(([k]) => k === 'clave');
    if (idx < 0) return;
    const value = String(entries[idx][1] || '');
    if (!value || value.startsWith('pbkdf2$')) return;
    entries[idx][1] = await hashPassword(value);
  } catch (e) {
    // If hashing fails, keep plain text for compatibility
  }
}

export async function onRequestGet(context) {
  const { env, params, request, data } = context;
  const table = params.table;
  if (!ALLOWED_TABLES.has(table)) return error('Tabla no permitida', 400);
  if (!env.DB) return error('DB binding no configurado', 500);

  const url = new URL(request.url);
  const parsed = parseFilters(url, table);
  if (parsed.error) return parsed.error;
  const { filters, values } = parsed;

  if (isPortal(data.session)) {
    const scope = portalReadScope(data.session, table);
    if (!scope || scope.denied) return error('No autorizado', 403);
    for (const [column, value] of scope.filters) {
      filters.push({ column, op: '=', value });
      values.push(value);
    }
  }

  const select = sanitizeSelect(table, url.searchParams.get('select'));
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 500), 1), 1000);
  const offset = Math.max(Number(url.searchParams.get('offset') || 0), 0);
  const order = url.searchParams.get('order');

  const where = filters.map(f => {
    if (f.op === 'IN') {
      const arr = Array.isArray(f.value) ? f.value : [f.value];
      if (!arr.length) return '1=0';
      return `${f.column} IN (${arr.map(() => '?').join(',')})`;
    }
    return `${f.column} ${f.op} ?`;
  });
  let sql = `SELECT ${select === '*' ? '*' : select.split(',').map(c => `${c.trim()}`).join(', ')} FROM "${table}"`;
  if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
  if (order && isIdent(order.replace(/^-/, ''))) {
    sql += ` ORDER BY "${order.replace(/^-/, '')}" ${order.startsWith('-') ? 'DESC' : 'ASC'}`;
  }
  sql += ' LIMIT ? OFFSET ?';
  values.push(limit, offset);

  const { results } = await env.DB.prepare(sql).bind(...values).all();
  const safe = (results || []).map(r => stripSensitive(table, r));
  return ok({ data: safe });
}

export async function onRequestPost(context) {
  try {
  const { env, params, request, data } = context;
  const table = params.table;
  if (!ALLOWED_TABLES.has(table)) return error('Tabla no permitida', 400);
  if (!env.DB) return error('DB binding no configurado', 500);

  const session = data.session;
  let policy = null;
  if (isPortal(session)) {
    policy = portalWriteScope(session, table);
    if (!policy || policy.denied || !policy.insert) return error('No autorizado', 403);
  } else if (!canWrite(session, table)) {
    return error('No autorizado', 403);
  }

  let body;
  try { body = await request.json(); } catch { return error('JSON inválido', 400); }
  const row = Array.isArray(body) ? body[0] : body;
  if (!row || typeof row !== 'object') return error('Body inválido', 400);

  let entries = cleanEntries(table, row, session, policy ? policy.fields : null);
  if (policy && policy.fixed) {
    for (const [k, v] of Object.entries(policy.fixed)) {
      entries = entries.filter(([col]) => col !== k);
      entries.push([k, normalizeValue(v)]);
    }
  }
  safePreparePassword(table, entries);

  if (TEXT_ID_TABLES.has(table) && !entries.some(([k]) => k === 'id')) {
    entries.push(['id', crypto.randomUUID()]);
  }
  if (TOKEN_TABLES.has(table) && !entries.some(([k]) => k === 'token')) {
    entries.push(['token', crypto.randomUUID()]);
  }
  if (CREATED_AT_TABLES.has(table) && !entries.some(([k]) => k === 'created_at')) {
    entries.push(['created_at', new Date().toISOString()]);
  }
  if (UPDATED_AT_TABLES.has(table) && !entries.some(([k]) => k === 'updated_at')) {
    entries.push(['updated_at', new Date().toISOString()]);
  }

  if (!entries.length) return error('Sin campos válidos', 400);

  const cols = entries.map(([k]) => `${k}`);
  const vals = entries.map(([, v]) => v);
  try {
    const res = await env.DB.prepare(
      `INSERT INTO "${table}" (${cols.join(', ')}) VALUES (${entries.map(() => '?').join(',')}) RETURNING *`
    ).bind(...vals).first();
    return ok({ data: stripSensitive(table, res) }, 201);
  } catch (e) {
    return error('DB insert: ' + (e && e.message ? e.message : String(e)), 500);
  }
  } catch (e) {
    return error('POST: ' + (e && e.message ? e.message : String(e)), 500);
  }
}

// Upsert
export async function onRequestPut(context) {
  const { env, params, request, data } = context;
  const table = params.table;
  if (!ALLOWED_TABLES.has(table)) return error('Tabla no permitida', 400);
  if (!env.DB) return error('DB binding no configurado', 500);
  if (isPortal(data.session) || !canWrite(data.session, table)) return error('No autorizado', 403);

  let body;
  try { body = await request.json(); } catch { return error('JSON inválido', 400); }
  const rows = Array.isArray(body) ? body : [body];
  if (!rows.length) return error('Body inválido', 400);

  const url = new URL(request.url);
  const requestedKeys = String(url.searchParams.get('onConflict') || '').split(',').map(s => s.trim()).filter(Boolean);
  const defaultKeys = UPSERT_KEYS[table] || ['id'];
  const out = [];

  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const entries = cleanEntries(table, row, data.session);
    if (!entries.length) continue;
    safePreparePassword(table, entries);

    let keyCols = requestedKeys.length ? requestedKeys : null;
    if (!keyCols) {
      const hasId = row.id !== undefined && row.id !== null && row.id !== '';
      keyCols = hasId ? ['id'] : defaultKeys;
    }
    if (!keyCols.every(k => isIdent(k))) return error('Clave de conflicto inválida', 400);

    const keyValues = keyCols.map(k => row[k]);
    const hasKey = keyValues.every(v => v !== undefined && v !== null && v !== '');

    let existing = null;
    if (hasKey) {
      const where = keyCols.map(k => `${k} = ?`).join(' AND ');
      existing = await env.DB.prepare(`SELECT "id" FROM "${table}" WHERE ${where} LIMIT 1`)
        .bind(...keyValues).first().catch(() => null);
      if (!existing) {
        existing = await env.DB.prepare(`SELECT * FROM "${table}" WHERE ${where} LIMIT 1`)
          .bind(...keyValues).first().catch(() => null);
      }
    }

    let saved = null;
    if (existing) {
      const updates = entries.filter(([k]) => !keyCols.includes(k) && k !== 'id');
      if (UPDATED_AT_TABLES.has(table) && !updates.some(([k]) => k === 'updated_at')) {
        updates.push(['updated_at', new Date().toISOString()]);
      }
      if (!updates.length) continue;
      const sets = updates.map(([k]) => `${k} = ?`);
      const vals = updates.map(([, v]) => v);
      if (keyCols.includes('id')) {
        vals.push(row.id);
        saved = await env.DB.prepare(`UPDATE "${table}" SET ${sets.join(', ')} WHERE "id" = ? RETURNING *`)
          .bind(...vals).first();
      } else {
        const where = keyCols.map(k => `${k} = ?`).join(' AND ');
        saved = await env.DB.prepare(`UPDATE "${table}" SET ${sets.join(', ')} WHERE ${where} RETURNING *`)
          .bind(...vals, ...keyValues).first();
      }
    } else {
      let insertEntries = entries;
      if (TEXT_ID_TABLES.has(table) && !insertEntries.some(([k]) => k === 'id')) {
        insertEntries = [...insertEntries, ['id', crypto.randomUUID()]];
      }
      if (TOKEN_TABLES.has(table) && !insertEntries.some(([k]) => k === 'token')) {
        insertEntries = [...insertEntries, ['token', crypto.randomUUID()]];
      }
      if (CREATED_AT_TABLES.has(table) && !insertEntries.some(([k]) => k === 'created_at')) {
        insertEntries = [...insertEntries, ['created_at', new Date().toISOString()]];
      }
      if (!insertEntries.length) continue;
      const cols = insertEntries.map(([k]) => `${k}`);
      const vals = insertEntries.map(([, v]) => v);
      saved = await env.DB.prepare(
        `INSERT INTO "${table}" (${cols.join(', ')}) VALUES (${insertEntries.map(() => '?').join(',')}) RETURNING *`
      ).bind(...vals).first();
    }
    if (saved) out.push(stripSensitive(table, saved));
  }

  return ok({ data: out });
}

// PATCH
export async function onRequestPatch(context) {
  const { env, params, request, data } = context;
  const table = params.table;
  if (!ALLOWED_TABLES.has(table)) return error('Tabla no permitida', 400);
  if (!env.DB) return error('DB binding no configurado', 500);

  const session = data.session;
  let policy = null;
  if (isPortal(session)) {
    policy = portalWriteScope(session, table);
    if (!policy || policy.denied) return error('No autorizado', 403);
  } else if (!canWrite(session, table)) {
    return error('No autorizado', 403);
  }

  const url = new URL(request.url);
  const parsed = parseFilters(url, table);
  if (parsed.error) return parsed.error;
  const { filters, values } = parsed;

  if (policy) {
    for (const [column, value] of policy.filters) {
      filters.push({ column, op: '=', value });
      values.push(value);
    }
  }
  if (!filters.length) return error('Se requiere al menos un filtro para actualizar', 400);

  let body;
  try { body = await request.json(); } catch { return error('JSON inválido', 400); }
  const entries = cleanEntries(table, body, session, policy ? policy.fields : null);
  safePreparePassword(table, entries);
  if (UPDATED_AT_TABLES.has(table) && !entries.some(([k]) => k === 'updated_at')) {
    entries.push(['updated_at', new Date().toISOString()]);
  }
  if (!entries.length) return error('Sin campos válidos', 400);

  const sets = entries.map(([k]) => `${k} = ?`);
  const vals = entries.map(([, v]) => v);
  const where = filters.map(f => {
    if (f.op === 'IN') {
      const arr = Array.isArray(f.value) ? f.value : [f.value];
      if (!arr.length) return '1=0';
      return `${f.column} IN (${arr.map(() => '?').join(',')})`;
    }
    return `${f.column} ${f.op} ?`;
  });
  const { results } = await env.DB.prepare(
    `UPDATE "${table}" SET ${sets.join(', ')} WHERE ${where.join(' AND ')} RETURNING *`
  ).bind(...vals, ...values).all();

  return ok({ data: (results || []).map(r => stripSensitive(table, r)) });
}

// DELETE
export async function onRequestDelete(context) {
  const { env, params, request, data } = context;
  const table = params.table;
  if (!ALLOWED_TABLES.has(table)) return error('Tabla no permitida', 400);
  if (!env.DB) return error('DB binding no configurado', 500);
  if (isPortal(data.session) || !canWrite(data.session, table)) return error('No autorizado', 403);

  const url = new URL(request.url);
  const parsed = parseFilters(url, table);
  if (parsed.error) return parsed.error;
  if (!parsed.filters.length) return error('Se requiere al menos un filtro para borrar', 400);

  const where = parsed.filters.map(f => {
    if (f.op === 'IN') {
      const arr = Array.isArray(f.value) ? f.value : [f.value];
      if (!arr.length) return '1=0';
      return `${f.column} IN (${arr.map(() => '?').join(',')})`;
    }
    return `${f.column} ${f.op} ?`;
  });
  const res = await env.DB.prepare(`DELETE FROM "${table}" WHERE ${where.join(' AND ')}`).bind(...parsed.values).run();
  return ok({ deleted: res.meta?.changes || 0 });
}