import { getSession } from '../_lib/auth.js';
import { error } from '../_lib/response.js';

export async function onRequest(context) {
  const path = new URL(context.request.url).pathname;
  if (path === '/api/auth/login' || path === '/api/health') return context.next();
  if (!context.env.SESSION_SECRET) return error('SESSION_SECRET no configurado', 500);
  const session = await getSession(context.request, context.env);
  if (!session) return error('No autenticado', 401);
  context.data.session = session;
  return context.next();
}
