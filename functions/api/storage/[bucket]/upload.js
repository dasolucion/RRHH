import { error, ok } from '../../../_lib/response.js';

export async function onRequestPost(context) {
  const { request, env, params } = context;
  if (!env.STORAGE) return error('R2 binding no configurado', 500);
  const bucket = params.bucket;
  if (!['productos','comprobantes'].includes(bucket)) return error('Bucket no permitido', 400);
  let form;
  try { form = await request.formData(); } catch { return error('FormData inválido', 400); }
  const file = form.get('file');
  const keyRaw = String(form.get('key') || '');
  if (!file || typeof file.arrayBuffer !== 'function') return error('Archivo requerido', 400);
  if (!keyRaw || keyRaw.includes('..')) return error('Clave inválida', 400);
  const key = `${bucket}/${keyRaw.replace(/^\/+/, '')}`;
  const ab = await file.arrayBuffer();
  await env.STORAGE.put(key, ab, { httpMetadata: { contentType: file.type || 'application/octet-stream' } });
  return ok({ path: keyRaw, key });
}
