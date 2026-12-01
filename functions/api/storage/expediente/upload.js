import { error, ok } from '../../../_lib/response.js';

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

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
  if (file.type && !ALLOWED_TYPES.has(file.type)) return error('Tipo de archivo no permitido', 415);

  const requestedKey = String(form.get('key') || form.get('path') || '').replace(/^\/+/, '');
  const safeReq = requestedKey.replace(/[^a-zA-Z0-9._\/-]/g, '_').replace(/\/{2,}/g, '/');
  if (safeReq.includes('..')) return error('Clave invalida', 400);

  let key;
  if (isPortalFirma) {
    const prefix = `${session.empleado_id}/`;
    const rel = safeReq.startsWith(prefix) ? safeReq.slice(prefix.length) : safeReq;
    const filename = (rel.split('/').pop() || `${Date.now()}.pdf`).replace(/[^a-zA-Z0-9._-]/g, '_');
    key = prefix + filename;
  } else {
    key = safeReq || `${Date.now()}-${crypto.randomUUID()}-${String(file.name || 'archivo').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  }

  await env.EXPEDIENTE.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type || 'application/octet-stream' },
  });
  return ok({ key, path: key, size: file.size, contentType: file.type }, 201);
}
