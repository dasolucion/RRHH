import { error } from './response.js';

export const ALLOWED_TABLES = new Set([
  'empleados','departamentos','cargos','nominas','usuarios','asistencia_registros',
  'historico_salarios','vacaciones','utilidades','prestaciones','anticipos_prestaciones',
  'antiguedad','justificativos_faltas','solicitudes_ari','tasas_mensuales',
  'parametros_config','tokens_portal_empleado','firmas_recibos','roles_permisos','empresas',
  'prestamos_anticipos','prestamos_abonos'
]);

export const SENSITIVE_COLUMNS = {
  usuarios: new Set(['clave']),
  tokens_portal_empleado: new Set(['token']),
};

export function sanitizeSelect(table, columns) {
  if (!columns || String(columns).includes('(')) return '*';
  const blocked = SENSITIVE_COLUMNS[table] || new Set();
  return String(columns).split(',').map(c => c.trim()).filter(c => /^[a-zA-Z0-9_]+$/.test(c) && !blocked.has(c)).join(',') || '*';
}

export function ensureTable(table) {
  return ALLOWED_TABLES.has(table) ? null : error('Tabla no permitida', 400);
}
