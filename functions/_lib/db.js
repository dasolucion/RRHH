import { error } from './response.js';

export const ALLOWED_TABLES = new Set([
  'productos','metodos_pago','pedidos','movimientos_tesoreria','couriers','pagos',
  'inventario_lotes','admins','parametros','retiros','categorias','lotes',
  'cuentas_bancarias','bancos_origen','sesiones_cliente','clientes','variantes','admin_usuarios',
  'empleados','departamentos','cargos','nominas','usuarios','asistencia_registros',
  'historico_salarios','vacaciones','vacaciones_periodo_otorgado','utilidades','prestaciones','anticipos_prestaciones',
  'antiguedad','justificativos_faltas','solicitudes_ari','tasas_mensuales',
  'parametros_config','tokens_portal_empleado','firmas_recibos','roles_permisos',
  'expediente_documentos','prenomina_borrador','prestamos_abonos','prestamos_anticipos',
  // Ventas (catálogos base - etapa 1)
  'ventas_clientes','ventas_productos','ventas_secuencias',
  // Ventas (datos maestros - mejora etapa 1)
  'ventas_categorias','ventas_grupos','ventas_tipos_cliente',
  // Ventas (transacciones - etapa 2a)
  'ventas_pedidos','ventas_pedido_items','ventas_entregas','ventas_entrega_items',
  // Ventas (facturación - etapa 2b)
  'ventas_facturas','ventas_factura_items','ventas_cobros','ventas_cobro_items',
  // Ventas (parámetros operativos - etapa 2c)
  'ventas_vendedores','ventas_formas_pago','ventas_bancos','ventas_tasas_config','ventas_cobro_banco',
  // Producción (lote P1)
  'prod_recepcion_cafe','prod_recepcion_cafe_sacos','prod_seleccion_cafe_verde','prod_seleccion_detalle'
]);

// Columnas que nunca se devuelven por la API (lectura).
export const SENSITIVE_COLUMNS = {
  clientes: new Set(['password_hash', 'password_wp']),
  admin_usuarios: new Set(['clave']),
  usuarios: new Set(['clave']),
  sesiones_cliente: new Set(['token_hash']),
};

// Tablas con escritura restringida por rol (master/admin) y reglas extra en handlers.
const MASTER_ONLY_WRITE = new Set(['usuarios', 'roles_permisos']);

export function canWrite(session, table) {
  if (!session || session.kind === 'portal') return false;
  if (session.rol === 'master') return true;
  if (session.rol !== 'administrador') return false;
  // Admin puede gestionar usuarios y roles_permisos, pero los handlers bloquean cualquier acción sobre un usuario master.
  if (MASTER_ONLY_WRITE.has(table)) return true;
  return true;
}

export function isPortal(session) {
  return !!session && session.kind === 'portal';
}

// Tablas cuyo id es TEXT y necesitan que el servidor lo genere.
export const TEXT_ID_TABLES = new Set([
  'expediente_documentos','firmas_recibos','justificativos_faltas','prestamos_abonos',
  'prestamos_anticipos','roles_permisos','tokens_portal_empleado',
  'ventas_clientes','ventas_productos','ventas_categorias','ventas_grupos','ventas_tipos_cliente',
  'ventas_pedidos','ventas_pedido_items','ventas_entregas','ventas_entrega_items',
  'ventas_facturas','ventas_factura_items','ventas_cobros','ventas_cobro_items',
  'ventas_vendedores','ventas_formas_pago','ventas_bancos','ventas_tasas_config','ventas_cobro_banco',
  'prod_recepcion_cafe','prod_recepcion_cafe_sacos','prod_seleccion_cafe_verde','prod_seleccion_detalle'
]);

// Tablas con token de acceso que debe existir siempre.
export const TOKEN_TABLES = new Set(['firmas_recibos', 'tokens_portal_empleado', 'solicitudes_ari']);

// Tablas con created_at que el cliente no siempre envía.
export const CREATED_AT_TABLES = new Set([
  'empleados','departamentos','cargos','nominas','usuarios','asistencia_registros',
  'historico_salarios','vacaciones','utilidades','prestaciones','anticipos_prestaciones',
  'antiguedad','justificativos_faltas','solicitudes_ari','tokens_portal_empleado',
  'firmas_recibos','expediente_documentos','prenomina_borrador','prestamos_abonos',
  'prestamos_anticipos',
  'ventas_clientes','ventas_productos','ventas_categorias','ventas_grupos','ventas_tipos_cliente',
  'ventas_pedidos','ventas_entregas','ventas_facturas','ventas_cobros',
  'ventas_vendedores','ventas_formas_pago','ventas_bancos','ventas_tasas_config','ventas_cobro_banco',
  'prod_recepcion_cafe','prod_recepcion_cafe_sacos','prod_seleccion_cafe_verde','prod_seleccion_detalle'
]);

export const UPDATED_AT_TABLES = new Set(['parametros_config', 'tasas_mensuales', 'prenomina_borrador', 'ventas_clientes', 'ventas_productos', 'ventas_secuencias', 'ventas_categorias', 'ventas_grupos', 'ventas_tipos_cliente', 'ventas_pedidos', 'ventas_entregas', 'ventas_facturas', 'ventas_cobros', 'ventas_vendedores', 'ventas_formas_pago', 'ventas_bancos', 'ventas_tasas_config', 'prod_recepcion_cafe', 'prod_seleccion_cafe_verde', 'prod_seleccion_detalle']);

// Claves de conflicto por defecto para upsert sin id.
export const UPSERT_KEYS = {
  tasas_mensuales: ['mes'],
  historico_salarios: ['empleado_id', 'mes'],
  prenomina_borrador: ['id'],
};

export function sanitizeSelect(table, columns) {
  if (!columns) return '*';
  const raw = String(columns);
  if (raw.includes('(')) return '*';
  const requested = raw.split(',').map(s => s.trim()).filter(Boolean);
  if (!requested.length) return '*';
  const blocked = SENSITIVE_COLUMNS[table] || new Set();
  const safe = requested.filter(c => /^[a-zA-Z0-9_]+$/.test(c) && !blocked.has(c));
  return safe.length ? safe.join(', ') : '*';
}

export function ensureTable(table) {
  if (!ALLOWED_TABLES.has(table)) return error('Tabla no permitida', 400);
  return null;
}
