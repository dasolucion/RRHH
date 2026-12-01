import { ok } from '../../_lib/response.js';

export async function onRequestGet(context) {
  const s = context.data.session;
  if (!s || s.kind === 'portal') return ok({ user: null });
  const user = { ...s, id: s.id ?? s.sub };
  return ok({ user });
}
