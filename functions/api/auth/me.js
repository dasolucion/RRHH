import { ok } from '../../_lib/response.js';
import { getEffectiveModules, getRolPorModulo } from '../../_lib/access.js';

export async function onRequestGet(context) {
  const s = context.data.session;
  if (!s || s.kind === 'portal') return ok({ user: null });
  const user = { ...s, id: s.id ?? s.sub };
  const modulos = await getEffectiveModules(context.env, { id: user.id, rol: user.rol || 'consulta' });
  return ok({ user: { ...user, modulos } });
}
