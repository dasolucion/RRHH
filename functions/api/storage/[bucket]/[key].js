import { error } from '../../../_lib/response.js';
import { getSession } from '../../../_lib/auth.js';

export async function onRequestGet(context) {
  const { env, params, request } = context;
  if (!env.STORAGE) return error('R2 binding no configurado', 500);
  const bucket = params.bucket;
  if (!['productos','comprobantes'].includes(bucket)) return error('Bucket no permitido', 400);
  if (bucket === 'comprobantes') {
    const session = await getSession(request, env);
    if (!session) return error('No autenticado', 401);
  }
  const key = decodeURIComponent(params.key || '');
  const obj = await env.STORAGE.get(`${bucket}/${key}`);
  if (!obj) return error('No encontrado', 404);
  const headers = new Headers();
  headers.set('Content-Type', obj.httpMetadata?.contentType || 'application/octet-stream');
  headers.set('Cache-Control', 'private, max-age=300');
  return new Response(obj.body, { status: 200, headers });
}

export async function onRequestDelete(context) {
  const { env, params, request } = context;
  if (!env.STORAGE) return error('R2 binding no configurado', 500);
  const session = await getSession(request, env);
  if (!session || session.rol !== 'master') return error('No autorizado', 403);
  const bucket = params.bucket;
  if (!['productos','comprobantes'].includes(bucket)) return error('Bucket no permitido', 400);
  const key = decodeURIComponent(params.key || '');
  await env.STORAGE.delete(`${bucket}/${key}`);
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
