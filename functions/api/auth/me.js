import { ok } from '../../_lib/response.js';

export async function onRequestGet(context) {
  const session = context.data.session;
  return ok({ user: session ? { ...session, id: session.id ?? session.sub } : null });
}
