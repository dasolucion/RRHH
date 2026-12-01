// Acceso público controlado por token para las pantallas del empleado:
// mi_expediente.html, firma.html y ari.html.
//
// El token se canjea una sola vez por una cookie HttpOnly firmada. A partir de
// ahí el handler genérico de /api/db aplica filtros y campos obligatorios según
// el alcance de la sesión (expediente, firma o ARI).

import { signSession } from './crypto.js';

export const PORTAL_COOKIE = 'optica_portal';
export const PORTAL_MAX_AGE = 60 * 60; // 1 hora

export function isPortal(session) { return session?.kind === 'portal'; }

const DOCUMENT_TABLES = new Set(['nominas', 'vacaciones', 'utilidades', 'antiguedad', 'prestaciones']);

export async function resolvePortalToken(env, token, tipo) {
  if (!env.DB || !token) return null;
  const t = String(token);
  if (tipo === 'expediente') {
    const row = await env.DB.prepare(
      'SELECT id, token, empleado_id, activo FROM tokens_portal_empleado WHERE token = ? LIMIT 1'
    ).bind(t).first();
    if (!row || !row.activo) return null;
    return { kind: 'portal', rol: 'portal', scope: 'expediente', token: t, empleado_id: row.empleado_id, portal_id: row.id };
  }
  if (tipo === 'firma') {
    const row = await env.DB.prepare(
      'SELECT id, token, empleado_id, documento_id, tipo_documento, estado FROM firmas_recibos WHERE token = ? LIMIT 1'
    ).bind(t).first();
    if (!row) return null;
    return {
      kind: 'portal', rol: 'portal', scope: 'firma', token: t,
      empleado_id: row.empleado_id, documento_id: row.documento_id,
      tipo_documento: row.tipo_documento, estado: row.estado,
    };
  }
  if (tipo === 'ari') {
    const row = await env.DB.prepare(
      'SELECT id, token, empleado_id, usado FROM solicitudes_ari WHERE token = ? LIMIT 1'
    ).bind(t).first();
    if (!row) return null;
    return { kind: 'portal', rol: 'portal', scope: 'ari', token: t, empleado_id: row.empleado_id, solicitud_id: row.id };
  }
  return null;
}

export async function signPortalSession(env, payload) {
  const now = Date.now();
  return signSession({ ...payload, iat: now, exp: now + 1000 * PORTAL_MAX_AGE }, env.SESSION_SECRET);
}

// Devuelve { filters, denied } para una lectura pública.
export function portalReadScope(session, table) {
  if (!session || session.kind !== 'portal') return null;
  if (table === 'parametros_config') return { filters: [['id', 1]] };

  if (session.scope === 'expediente') {
    if (table === 'tokens_portal_empleado') return { filters: [['token', session.token]] };
    if (table === 'empleados') return { filters: [['id', session.empleado_id]] };
    if (table === 'firmas_recibos') return { filters: [['empleado_id', session.empleado_id]] };
    if (table === 'expediente_documentos') {
      return { filters: [['empleado_id', session.empleado_id], ['visible_empleado', 1]] };
    }
    return { denied: true };
  }

  if (session.scope === 'firma') {
    if (table === 'firmas_recibos') return { filters: [['token', session.token]] };
    if (table === 'empleados') return { filters: [['id', session.empleado_id]] };
    if (DOCUMENT_TABLES.has(table)) return { filters: [['id', session.documento_id]] };
    return { denied: true };
  }

  if (session.scope === 'ari') {
    if (table === 'solicitudes_ari') return { filters: [['token', session.token]] };
    if (table === 'empleados') return { filters: [['id', session.empleado_id]] };
    return { denied: true };
  }

  return { denied: true };
}

// Devuelve { filters, fields, fixed, insert, denied } para una escritura pública.
export function portalWriteScope(session, table) {
  if (!session || session.kind !== 'portal') return null;

  if (session.scope === 'expediente') {
    if (table === 'tokens_portal_empleado') {
      return { filters: [['token', session.token]], fields: ['last_access'] };
    }
    return { denied: true };
  }

  if (session.scope === 'firma') {
    if (table === 'firmas_recibos') {
      return {
        filters: [['token', session.token]],
        fields: ['estado', 'url_pdf_firmado', 'hash_sha256_pdf', 'fecha_firmado', 'user_agent_firmado', 'ip_firmado', 'hash_sha256', 'firmado_por'],
      };
    }
    if (table === 'expediente_documentos') {
      return {
        insert: true,
        fields: ['tipo_documento', 'nombre_descriptivo', 'url_archivo', 'hash_sha256', 'visible_empleado', 'subido_por'],
        fixed: { empleado_id: session.empleado_id, visible_empleado: 1, subido_por: 'empleado' },
      };
    }
    return { denied: true };
  }

  if (session.scope === 'ari') {
    if (table === 'solicitudes_ari') {
      return {
        filters: [['id', session.solicitud_id], ['token', session.token], ['usado', 0]],
        fields: ['usado', 'fecha_completado', 'datos_declaracion', 'porcentaje_calculado', 'estado', 'datos'],
      };
    }
    if (table === 'empleados') {
      return { filters: [['id', session.empleado_id]], fields: ['islr_porcentaje'] };
    }
    return { denied: true };
  }

  return { denied: true };
}

export function filterFields(entries, allowed) {
  if (!allowed || !allowed.length) return [];
  const set = new Set(allowed);
  return entries.filter(([k]) => set.has(k));
}
