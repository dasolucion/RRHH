import { error, ok } from '../_lib/response.js';

export async function onRequestGet(context) {
  const db = !!context.env.DB;
  const expediente = !!context.env.EXPEDIENTE;
  const sessionSecret = !!context.env.SESSION_SECRET;
  let dbOk = false;
  if (db) {
    try { await context.env.DB.prepare('SELECT 1 AS x').first(); dbOk = true; } catch {}
  }
  return ok({ ok: dbOk && sessionSecret, service: 'rrhh-api', db: dbOk, expediente, sessionSecret });
}
