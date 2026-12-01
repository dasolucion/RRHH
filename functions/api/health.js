import { error, ok } from '../_lib/response.js';

export async function onRequestGet(context) {
  const { env } = context;
  const checks = {
    service: 'bocanada-rrhh',
    db: !!env.DB,
    expediente: !!env.EXPEDIENTE,
    sessionSecret: !!env.SESSION_SECRET,
  };
  const healthy = checks.db && checks.expediente && checks.sessionSecret;
  return ok(checks, healthy ? 200 : 503);
}
