import { error, ok } from '../../../_lib/response.js';

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/octet-stream']);
const ALLOWED_EXT = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp']);

export async function onRequestPost(context) {
  const { request, env, data } = context;
  if (!env.EXPEDIENTE) return error('R2 binding EXPEDIENTE no configurado', 500);
  const session = data.session;
  if (!session) return error('No autorizado', 401);
  const isPortalFirma = session.kind === 'portal' && session.scope === 'firma';
  if (session.kind === 'portal' && !isPortalFirma) return error('No autorizado', 403);

  const form = await request.formData();
  const file = form.get('file');
  if (!file || typeof file === 'string') return error('Archivo requerido', 400);
  if (file.size > MAX_BYTES) return error('Archivo excede 10MB', 413);
  const requestedKey = String(form.get('key') || form.get('path') || '').replace(/^\/+/, '');
  const safeReq = requestedKey.replace(/[^a-zA-Z0-9._\/-]/g, '_').replace(/\/{2,}/g, '/');
  if (safeReq.includes('..')) return error('Clave invalida', 400);

  const rawName = String(file.name || safeReq || 'archivo');
  const extMatch = rawName.toLowerCase().match(/\.[a-z0-9]+$/);
  const ext = extMatch ? extMatch[0] : '';
  const typeOk = !file.type || ALLOWED_TYPES.has(file.type);
  const extOk = ALLOWED_EXT.has(ext);
  if (!typeOk && !extOk) return error('Tipo de archivo no permitido', 415);
  if (file.type === 'application/octet-stream' && !extOk) return error('Tipo de archivo no permitido', 415);

  let key;
  if (isPortalFirma) {
    const prefix = `${session.empleado_id}/`;
    const rel = safeReq.startsWith(prefix) ? safeReq.slice(prefix.length) : safeReq;
    const filename = (rel.split('/').pop() || `${Date.now()}${ext || '.pdf'}`).replace(/[^a-zA-Z0-9._-]/g, '_');
    key = prefix + filename;
  } else {
    const fallback = `${Date.now()}-${crypto.randomUUID()}-${rawName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    key = safeReq || fallback;
  }

  await env.EXPEDIENTE.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type || 'application/octet-stream' },
  });
  return ok({ key, path: key, size: file.size, contentType: file.type }, 201);
}
