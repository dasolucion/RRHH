export const PRODUCT_MODULES = [
  { key: 'mod_nomina', name: 'N?mina', icon: 'fa-solid fa-users', status: 'active' },
  { key: 'mod_ventas', name: 'Ventas', icon: 'fa-solid fa-cash-register', status: 'active' },
  { key: 'mod_produccion', name: 'Producci?n', icon: 'fa-solid fa-industry', status: 'active' },
];

// Funciones/secciones por m?dulo de producto (extensible: agregar aqu?).
export const MODULE_FUNCTIONS = {
  mod_produccion: [
    { key: 'prod_fn_recepcion', name: 'Recepcion de cafe' },
    { key: 'prod_fn_seleccion', name: 'Seleccion verde (malla)' },
  ],
  mod_ventas: [
    { key: 'ventas_fn_clientes', name: 'Clientes' },
    { key: 'ventas_fn_productos', name: 'Productos' },
    { key: 'ventas_fn_parametros', name: 'Par?metros' },
    { key: 'ventas_fn_pedidos', name: 'Pedidos' },
    { key: 'ventas_fn_entregas', name: 'Entregas' },
    { key: 'ventas_fn_facturas', name: 'Facturas' },
    { key: 'ventas_fn_cobros', name: 'Cobros' },
  ],
};
export function allAccessModuleKeys(){
  const keys = PRODUCT_MODULES.map(m=>m.key);
  for (const arr of Object.values(MODULE_FUNCTIONS)) for (const f of arr) keys.push(f.key);
  return keys;
}

const RRHH_TABLES = new Set([
  'empleados','departamentos','cargos','nominas','asistencia_registros','historico_salarios','vacaciones','vacaciones_periodo_otorgado',
  'utilidades','prestaciones','anticipos_prestaciones','antiguedad','justificativos_faltas','solicitudes_ari',
  'tasas_mensuales','parametros_config','tokens_portal_empleado','firmas_recibos','expediente_documentos',
  'prenomina_borrador','prestamos_abonos','prestamos_anticipos'
]);

const VENTAS_TABLES = new Set([
  'ventas_clientes','ventas_productos','ventas_secuencias',
  'ventas_categorias','ventas_grupos','ventas_tipos_cliente',
  'ventas_pedidos','ventas_pedido_items','ventas_entregas','ventas_entrega_items',
  'ventas_facturas','ventas_factura_items','ventas_cobros','ventas_cobro_items',
  'ventas_vendedores','ventas_formas_pago','ventas_bancos','ventas_tasas_config','ventas_cobro_banco'
]);

const PRODUCCION_TABLES = new Set([
  'prod_recepcion_cafe','prod_recepcion_cafe_sacos','prod_seleccion_cafe_verde','prod_seleccion_detalle'
]);

export function moduleForTable(table) {
  if (RRHH_TABLES.has(table)) return 'mod_nomina';
  if (VENTAS_TABLES.has(table)) return 'mod_ventas';
  if (PRODUCCION_TABLES.has(table)) return 'mod_produccion';
  return null; // tablas sin mapeo (usuarios/roles_permisos/admin) se gobiernan por reglas existentes
}

function rowAllows(row, mode) {
  if (!row) return false;
  const ver = Number(row.puede_ver) === 1;
  const escribir = Number(row.puede_crear) === 1 || Number(row.puede_editar) === 1 || Number(row.puede_borrar) === 1;
  if (mode === 'write') return ver && escribir;
  return ver;
}

function defaultForRole(rol, moduleKey) {
  // compatibilidad segura: usuarios existentes/roles RRHH tienen acceso a nomina segun rol; ventas/produccion cerrados
  if (moduleKey === 'mod_nomina') {
    if (rol === 'master') return { puede_ver:1, puede_crear:1, puede_editar:1, puede_borrar:1, puede_imprimir:1, puede_firmar:1 };
    if (rol === 'administrador') return { puede_ver:1, puede_crear:1, puede_editar:1, puede_borrar:1, puede_imprimir:1, puede_firmar:1 };
    if (rol === 'consulta') return { puede_ver:1, puede_crear:0, puede_editar:0, puede_borrar:0, puede_imprimir:0, puede_firmar:0 };
  }
  // Ventas etapa 1: master/administrador pueden ver/crear/editar (sin borrar por defecto). Consulta sin acceso.
  if (moduleKey === 'mod_ventas') {
    if (rol === 'master') return { puede_ver:1, puede_crear:1, puede_editar:1, puede_borrar:0, puede_imprimir:0, puede_firmar:0 };
    if (rol === 'administrador') return { puede_ver:1, puede_crear:1, puede_editar:1, puede_borrar:0, puede_imprimir:0, puede_firmar:0 };
    if (rol === 'consulta') return { puede_ver:0, puede_crear:0, puede_editar:0, puede_borrar:0, puede_imprimir:0, puede_firmar:0 };
  }
  // Producción P1: master/administrador pueden ver/crear/editar (sin borrar por defecto). Consulta sin acceso.
  if (moduleKey === 'mod_produccion') {
    if (rol === 'master') return { puede_ver:1, puede_crear:1, puede_editar:1, puede_borrar:0, puede_imprimir:0, puede_firmar:0 };
    if (rol === 'administrador') return { puede_ver:1, puede_crear:1, puede_editar:1, puede_borrar:0, puede_imprimir:0, puede_firmar:0 };
    if (rol === 'consulta') return { puede_ver:0, puede_crear:0, puede_editar:0, puede_borrar:0, puede_imprimir:0, puede_firmar:0 };
  }
  return { puede_ver:0, puede_crear:0, puede_editar:0, puede_borrar:0, puede_imprimir:0, puede_firmar:0 };
}

export async function getRolPorModulo(env, user) {
  const uid = Number(user?.id ?? user?.sub ?? 0);
  const baseRol = user?.rol || 'consulta';
  if (baseRol === 'master') return {};
  try {
    const rr = await env.DB.prepare('SELECT modulo, rol FROM usuario_rol_modulo WHERE usuario_id=?').bind(uid).all();
    const out = {};
    for (const row of (rr?.results || [])) { if (row?.modulo && row?.rol) out[row.modulo] = String(row.rol); }
    return out;
  } catch(e) { return {}; }
}

export async function getEffectiveModules(env, user) {
  const out = {};
  const uid = Number(user?.id ?? user?.sub ?? 0);
  const baseRol = user?.rol || 'consulta';
  let rolPorModulo = {};
  if (baseRol !== 'master') {
    rolPorModulo = await getRolPorModulo(env, user);
  }
  let rows = [];
  const roles = Array.from(new Set([baseRol, ...Object.values(rolPorModulo)])).filter(Boolean);
  try {
    const placeholders = roles.map(()=>'?').join(',');
    const r = await env.DB.prepare(
      "SELECT usuario_id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar FROM roles_permisos WHERE modulo LIKE 'mod_%' AND (usuario_id = ? OR (usuario_id IS NULL AND rol IN ("+placeholders+")) )"
    ).bind(uid, ...roles).all();
    rows = r?.results || [];
  } catch (e) {
    try {
      const placeholders = roles.map(()=>'?').join(',');
      const r = await env.DB.prepare(
        "SELECT rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar FROM roles_permisos WHERE modulo LIKE 'mod_%' AND rol IN ("+placeholders+")"
      ).bind(...roles).all();
      rows = r?.results || [];
    } catch (_) { rows = []; }
  }
  for (const m of PRODUCT_MODULES) {
    const rol = (baseRol === 'master') ? 'master' : (rolPorModulo[m.key] || baseRol);
    const userRow = rows.find(x => Number(x.usuario_id) === uid && x.modulo === m.key);
    const roleRow = rows.find(x => (x.usuario_id == null || x.usuario_id === undefined) && x.rol === rol && x.modulo === m.key);
    const explicit = userRow || roleRow || null;
    let eff = explicit || defaultForRole(rol, m.key);
    // Si hay override de rol por m?dulo (usuario_rol_modulo) pero no hay fila expl?cita
    // de permisos a nivel m?dulo para ese rol, la asignaci?n misma otorga acceso de lectura.
    if (!explicit && rolPorModulo[m.key] && !rowAllows(eff, 'read')) {
      eff = { ...eff, puede_ver: 1, _override: 1 };
    }
    const ver = rowAllows(eff, 'read');
    const escribir = rowAllows(eff, 'write');
    const borrar = ver && Number(eff.puede_borrar) === 1;
    const source = explicit ? (userRow ? 'user' : 'role') : (rolPorModulo[m.key] ? 'module_role' : 'default');
    out[m.key] = { ver, escribir, borrar, status: m.status, source, rolEfectivo: rol };
  }
  return out;
}

export async function canDeleteTable(env, session, table) {
  if (!session || session.kind === 'portal') return { ok:false, reason:'No autenticado' };
  if (session.rol === 'master') return { ok:true };
  const mod = moduleForTable(table);
  if (!mod) return { ok:true };
  const mods = await getEffectiveModules(env, { id: session.sub ?? session.id, rol: session.rol });
  const perm = mods[mod];
  if (!perm || !perm.borrar) return { ok:false, reason:'Sin permiso de borrado en el modulo' };
  return { ok:true };
}

export async function canAccessTable(env, session, table, mode) {
  if (!session || session.kind === 'portal') return { ok:false, reason:'No autenticado' };

  const mod = moduleForTable(table);
  if (!mod) return { ok:true }; // no mapeada (admin tables controladas por canWrite)
  const mods = await getEffectiveModules(env, { id: session.sub ?? session.id, rol: session.rol });
  const perm = mods[mod];
  if (!perm) return { ok:false, reason:'Sin acceso al módulo' };
  if (mode === 'write' && !perm.escribir) return { ok:false, reason:'Sin permiso de escritura en el módulo' };
  if (mode === 'read' && !perm.ver) return { ok:false, reason:'Sin acceso al módulo' };
  return { ok:true };
}
