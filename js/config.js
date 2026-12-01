/* ============================================================
   js/config.js - Cloudflare/D1/R2
   Cliente API y configuración de la app.
   ============================================================ */

const APP_ID = 'bocanada';

const DEFAULT_DB_URL = '';
const DEFAULT_DB_ANON_KEY = '';
const DB_URL = '';
const DB_ANON_KEY = '';
// Alias legacy (vacíos, sin uso)
const DEFAULT_SUPABASE_URL = '';
const DEFAULT_SUPABASE_ANON_KEY = '';
const SUPABASE_URL = '';
const SUPABASE_ANON_KEY = '';

function storageKey(key) { return `${APP_ID}__${key}`; }
function lsGet(key) { try { return localStorage.getItem(storageKey(key)); } catch (e) { return null; } }
function lsSet(key, value) { try { localStorage.setItem(storageKey(key), value); } catch (e) {} }
function lsRemove(key) { try { localStorage.removeItem(storageKey(key)); } catch (e) {} }

// Cliente API (Cloudflare D1/R2 via Functions)
let apiClient = null;
let _sbConfig = { mode: 'cloudflare' };

function crearClienteApi() { return window.createApiShim(); }
function crearClienteSupabase() { return crearClienteApi(); }
function _obtenerCredencialesDb() { return { url: '', key: '' }; }
function tieneCredencialesDb() { return true; }
function esModoDemoActivo() { return false; }

function getApiClient() {
  if (!apiClient) {
    apiClient = window.createApiShim();
    _sbConfig = { mode: 'cloudflare' };
  }
  return apiClient;
}

function actualizarClienteApi() {
  apiClient = window.createApiShim();
  _sbConfig = { mode: 'cloudflare' };
  return apiClient;
}

apiClient = getApiClient();
// Exponer globales y alias legacy
window.apiClient = apiClient;
window.getApiClient = getApiClient;
window.actualizarClienteApi = actualizarClienteApi;
window.getSupabaseClient = getApiClient;
window.actualizarClienteSupabase = actualizarClienteApi;
window.supabaseClient = apiClient;

// --- Usuarios de respaldo local (deshabilitado: auth contra D1) ---
const USUARIOS_DEFAULT = [];

// --- Matriz de Feature Flags (módulos activables/desactivables por licencia) ---
const DEFAULT_FEATURES = {
    // 1. Personal y Empleados
    'empleados.subsidio':           { label: 'Subsidio Especial en Ficha', cat: '1. Empleados', default: true },
    'empleados.dahua':              { label: 'Integración ID Reloj Dahua', cat: '1. Empleados', default: true },
    'empleados.ari':                { label: 'Gestión y Enlaces Formulario AR-I (SENIAT)', cat: '1. Empleados', default: true },
    'documentos.constancias':       { label: 'Constancias de Trabajo y Amonestaciones', cat: '1. Empleados', default: true },

    // 2. Procesar Nómina
    'nomina.dahua_asistencia':      { label: 'Botón Aplicar Asistencia Biométrica', cat: '2. Nómina', default: true },
    'nomina.prenomina':             { label: 'Pre-Nómina y Borradores en Nube', cat: '2. Nómina', default: true },
    'nomina.recargos_lottt':        { label: 'Recargos LOTTT (Feriados)', cat: '2. Nómina', default: true },
    'nomina.horas_extras':          { label: 'Columna Horas Extras Diurnas', cat: '2. Nómina', default: true },
    'nomina.horas_nocturnas':       { label: 'Columna Horas Nocturnas', cat: '2. Nómina', default: true },
    'nomina.islr':                  { label: 'Retención I.S.L.R. (%) [AR-I]', cat: '2. Nómina', default: true },
    'nomina.subsidio':              { label: 'Columna Subsidio Especial', cat: '2. Nómina', default: true },
    'nomina.prestamos':             { label: 'Descuento de Préstamos y Saldos', cat: '2. Nómina', default: true },
    'nomina.adelantos':             { label: 'Descuento de Adelantos', cat: '2. Nómina', default: true },
    'nomina.txt_banco':             { label: 'Generación TXT Bancario (Alim/Sub)', cat: '2. Nómina', default: true },

    // 3. Vacaciones
    'vacaciones.subsidio':          { label: 'Subsidio Especial de Vacaciones', cat: '3. Vacaciones', default: true },
    'vacaciones.whatsapp':          { label: 'Botón Envío Recibo por WhatsApp', cat: '3. Vacaciones', default: true },

    // 4. Utilidades
    'utilidades.pagos_parciales':   { label: 'Modalidad Pagos Parciales (%)', cat: '4. Utilidades', default: true },
    'utilidades.subsidio':          { label: 'Subsidio Especial en Utilidades', cat: '4. Utilidades', default: true },
    'utilidades.inces':             { label: 'Retención Legal 0.5% INCES (Art. 14)', cat: '4. Utilidades', default: true },
    'utilidades.imprimir_resumen':  { label: 'Botón Imprimir Resumen General', cat: '4. Utilidades', default: true },

    // 5. Antigüedad y Prestaciones
    'antiguedad.tope_75_anticipos': { label: 'Bloquear Anticipos > 75% Capital (Art. 144)', cat: '5. Prestaciones', default: true },
    'antiguedad.conciliacion':      { label: 'Módulo Conciliación Mes a Mes', cat: '5. Prestaciones', default: true },
    'antiguedad.intereses_bcv':     { label: 'Devengo de Intereses Mensuales BCV', cat: '5. Prestaciones', default: true },

    // 6. Deberes Formales e Impuestos Patronales
    'impuestos.modulo':             { label: 'Módulo Deberes Formales / Cargas Patronales', cat: '6. Deberes Formales', default: true },
    'impuestos.lpp':                { label: 'Contribución Especial 9% Pensiones (LPP)', cat: '6. Deberes Formales', default: true },

    // 7. Liquidaciones
    'liquidaciones.modulo':         { label: 'Módulo de Liquidaciones Definitivas (Finiquitos)', cat: '7. Liquidaciones', default: true }
};
