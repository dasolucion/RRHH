import { error, ok } from '../../_lib/response.js';

function clean(v) { return v === undefined || v === null || v === '' ? null : v; }

export async function onRequestPost(context) {
  try {
    const { env, request, data } = context;
    if (!env.DB) return error('DB binding no configurado', 500);
    let body;
    try { body = await request.json(); } catch { return error('JSON invalido', 400); }
    const a = body || {};
    const name = String(a.rpc || a.name || context.params?.name || '').replace(/[^a-zA-Z0-9_]/g, '');

    // RPC publicas que usan las pantallas de RRHH.
    if (name === 'datos_pago') {
      const m = await env.DB.prepare("SELECT id, nombre FROM parametros_config WHERE 1=0").all().catch(() => ({ results: [] }));
      const c = await env.DB.prepare("SELECT id, nombre_banco AS nombre, moneda FROM parametros_config WHERE 1=0").all().catch(() => ({ results: [] }));
      const b = await env.DB.prepare("SELECT id, nombre_banco, moneda FROM parametros_config WHERE 1=0").all().catch(() => ({ results: [] }));
      return ok({ metodos: m.results || [], cuentas: c.results || [], bancos: b.results || [] });
    }

    if (name === 'token_hash') {
      const bytes = new TextEncoder().encode(String(a.token || ''));
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      const hex = [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2, '0')).join('');
      return ok({ hash });
    }

    if (name === 'cliente_de_token') return ok({ data: null });

    if (name === 'es_admin') return ok({ data: ['master', 'administrador'].includes(data.session?.rol) });

    return error('RPC no implementada: ' + name, 404);
  } catch (e) {
    return error(e?.message || String(e), 500);
  }
}
