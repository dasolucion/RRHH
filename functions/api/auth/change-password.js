import { hashPassword, verifyPassword } from '../../_lib/crypto.js';
import { error, ok } from '../../_lib/response.js';

export async function onRequestPost(context) {
  const { request, env, data } = context;
  if (!env.DB) return error('DB binding no configurado', 500);
  const session = data.session;
  if (!session) return error('No autenticado', 401);
  let body;
  try { body = await request.json(); } catch { return error('JSON inválido', 400); }
  const userId = Number(body.user_id || body.id || session.sub);
  const newPassword = String(body.new_password || body.clave || '');
  const currentPassword = String(body.current_password || '');
  if (!userId || !newPassword) return error('user_id y new_password requeridos', 400);
  if (newPassword.length < 8) return error('La contraseña debe tener al menos 8 caracteres', 400);
  const isSelf = Number(session.sub) === userId;
  const isAdmin = ['master', 'administrador'].includes(session.rol);
  if (!isSelf && !isAdmin) return error('No autorizado', 403);
  const user = await env.DB.prepare('SELECT id, clave, activo, empresa_id FROM usuarios WHERE id=? LIMIT 1').bind(userId).first();
  if (!user) return error('Usuario no encontrado', 404);
  if (session.rol !== 'master' && Number(user.empresa_id) !== Number(session.empresa_id)) return error('No autorizado', 403);
  if (isSelf && !isAdmin) {
    if (!currentPassword) return error('Contraseña actual requerida', 400);
    if (!await verifyPassword(currentPassword, user.clave)) return error('Contraseña actual incorrecta', 401);
  }
  await env.DB.prepare('UPDATE usuarios SET clave=? WHERE id=?').bind(await hashPassword(newPassword), userId).run();
  return ok({ updated: true, user_id: userId });
}
