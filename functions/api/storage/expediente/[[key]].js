import { error } from '../../../_lib/response.js';

function getKey(params) {
  const k = params.key;
  if (Array.isArray(k)) return k.join('/');
  return String(k || '');
}

export async function onRequestGet(context) {
  const { env, params } = context;
  if (!env.EXPEDIENTE) return error('R2 binding EXPEDIENTE no configurado', 500);
  const key = getKey(params).replace(/^\/+/, '');
  if (!key || key.includes('..')) return error('Clave invalida', 400);
  const obj = await env.EXPEDIENTE.get(key);
  if (!obj) return error('No encontrado', 404);
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('Cache-Control', 'private, max-age=300');
  return new Response(obj.body, { headers });
}

export async function onRequestDelete(context) {
  const { env, params, data } = context;
  if (!env.EXPEDIENTE) return error('R2 binding EXPEDIENTE no configurado', 500);
  if (!['master', 'administrador'].includes(data.session?.rol)) return error('No autorizado', 403);
  await env.EXPEDIENTE.delete(getKey(params).replace(/^\/+/, ''));
  return new Response(JSON.stringify({ deleted: true }), { headers: { 'Content-Type': 'application/json' } });
}
