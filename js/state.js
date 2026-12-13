/* ============================================================
   js/state.js
   Estado global (appState), carga de caché, parámetros corporativos
   y sistema de Feature Flags (licencias por empresa).
   Debe cargarse despuÃ©s de config.js y utils.js.
   ============================================================ */

// --- Estado global de la aplicaciÃ³n ---
let appState = {
    departamentos: [], cargos: [], empleados: [], nominas: [], vacaciones: [],
    utilidades: [], antiguedad: [], prestaciones: [], historicoSalarios: [],
    anticipos: [], prestamos: [], prestamosAbonos: [],
    tasasMensuales: [], usuarios: [], usuarioActual: null, mesesEditablesActuales: [],
    rolesPermisos: [], // Matriz de permisos desde la base de datos
    parametros: {
        nombre_empresa: 'DEMOSTRATIVA',
        rif_empresa: 'J-00000000-0',
        dias_utilidades: 30,
        valor_ut: 43.00,
        supabase_url: '',
        supabase_anon_key: ''
    },
    empresas: [],          // Registro de empresas (multiempresa): se sincroniza con public.empresas
    empresaActiva: null,   // RIF de la empresa activa
    empresaActivaId: null, // id de la empresa activa en public.empresas
    multiempresaActivo: false, // true cuando la BD expone la tabla empresas (una BD, varias empresas)
    empresaRecienCreada: false, // true cuando se acaba de registrar una empresa nueva (estado en blanco, sin datos previos)
    estadoConexion: 'sinverificar', // sinverificar | comprobando | conectado | desconectado | cache | demo
    modoDatos: null,       // 'demo' | 'db' (null = auto segÃºn config)
    esquemaOk: false,
    esquemaFaltantes: [],
    licenciaBloqueada: false,
    licenciaMensaje: '',
    calculoVacacionesActual: null,
    calculoUtilidadesActual: [],
    calculoAntiguedadActual: null,
    calculoPrestacionesActual: null
};

// ============================================================
// MÃ“DULOS Y MATRIZ DE PERMISOS â€” Estructura
// ============================================================

const MODULOS_PERMISOS = [
    { key: 'dashboard',              label: 'Dashboard',              icon: 'fa-chart-pie' },
    { key: 'departamentos',          label: 'Departamentos',          icon: 'fa-building' },
    { key: 'cargos',                 label: 'Cargos',                 icon: 'fa-briefcase' },
    { key: 'empleados',              label: 'Empleados',              icon: 'fa-users' },
    { key: 'asistencia',             label: 'Asistencia',             icon: 'fa-fingerprint' },
    { key: 'salarios',               label: 'Histórico Salarial',     icon: 'fa-chart-line' },
    { key: 'prestamos',              label: 'Préstamos y Anticipos',  icon: 'fa-hand-holding-dollar' },
    { key: 'nomina',                 label: 'Procesar Nómina',        icon: 'fa-calculator' },
    { key: 'historico',              label: 'Nóminas Procesadas',     icon: 'fa-clock-rotate-left' },
    { key: 'vacaciones',             label: 'Calcular Vacaciones',    icon: 'fa-umbrella-beach' },
    { key: 'vacaciones-historico',   label: 'Vacaciones Procesadas',  icon: 'fa-folder-open' },
    { key: 'utilidades',             label: 'Calcular Utilidades',    icon: 'fa-gift' },
    { key: 'utilidades-historico',   label: 'Utilidades Procesadas',  icon: 'fa-box-archive' },
    { key: 'antiguedad',             label: 'Prestaciones Antigüedad',icon: 'fa-piggy-bank' },
    { key: 'antiguedad-historico',   label: 'Prestaciones Procesadas',icon: 'fa-coins' },
    { key: 'liquidaciones',          label: 'Liquidaciones',          icon: 'fa-scale-balanced' },
    { key: 'liquidaciones-historico',label: 'Liquidaciones Procesadas',icon: 'fa-file-signature' },
    { key: 'impuestos',              label: 'Deberes Formales / Cargas',icon: 'fa-building-columns' },
    { key: 'usuarios',               label: 'Usuarios',               icon: 'fa-users-gear' },
    { key: 'parametros',             label: 'Parámetros',             icon: 'fa-sliders' }
];

const PERMISOS_COLUMNAS = [
    { key: 'ver',      label: 'Ver',      icon: 'fa-eye' },
    { key: 'crear',    label: 'Crear',    icon: 'fa-plus' },
    { key: 'editar',   label: 'Editar',   icon: 'fa-pen' },
    { key: 'borrar',   label: 'Borrar',   icon: 'fa-trash' },
    { key: 'imprimir', label: 'Imprimir', icon: 'fa-print' },
    { key: 'firmar',   label: 'Firmar',   icon: 'fa-signature' },
    { key: 'sensorial', label: 'Sensorial', icon: 'fa-mug-hot' },
    { key: 'documento', label: 'Documento', icon: 'fa-file-invoice' }
];

// Permisos por defecto por rol (se usan si no hay fila en la base de datos)
const PERMISOS_DEFAULT_POR_ROL = {
    administrador: {
        dashboard:               { ver: true,  imprimir: true },
        departamentos:           { ver: true,  crear: true,  editar: true,  borrar: true },
        cargos:                  { ver: true,  crear: true,  editar: true,  borrar: true },
        empleados:               { ver: true,  crear: true,  editar: true,  borrar: true,  imprimir: true, firmar: true },
        asistencia:              { ver: true,  editar: true,  imprimir: true },
        salarios:                { ver: true,  crear: true,  editar: true,  borrar: true,  imprimir: true },
        prestamos:               { ver: true,  crear: true,  editar: true,                imprimir: true, firmar: true },
        nomina:                  { ver: true,  crear: true,  editar: true,  borrar: true,  imprimir: true, firmar: true },
        historico:               { ver: true,                                              imprimir: true },
        vacaciones:              { ver: true,  crear: true,  editar: true,                imprimir: true, firmar: true },
        'vacaciones-historico':  { ver: true,                                              imprimir: true },
        utilidades:              { ver: true,  crear: true,  editar: true,                imprimir: true, firmar: true },
        'utilidades-historico':  { ver: true,                                              imprimir: true },
        antiguedad:              { ver: true,                                              imprimir: true, firmar: true },
        'antiguedad-historico':  { ver: true,                                              imprimir: true },
        liquidaciones:           { ver: true,  crear: true,                                imprimir: true, firmar: true },
        'liquidaciones-historico':{ ver: true,                                             imprimir: true },
        impuestos:               { ver: true,                                              imprimir: true },
        usuarios:                { ver: true },
        parametros:              { ver: true,  editar: true }
    },
    consulta: {
        dashboard:               { ver: true },
        historico:               { ver: true,  imprimir: true },
        'vacaciones-historico':  { ver: true,  imprimir: true },
        'utilidades-historico':  { ver: true,  imprimir: true },
        'antiguedad-historico':  { ver: true,  imprimir: true },
        'liquidaciones-historico':{ ver: true,  imprimir: true },
        impuestos:               { ver: true,  imprimir: true }
    }
};

// ============================================================
// FEATURE FLAGS â€” Lectura, aplicaciÃ³n al DOM y guardado
// ============================================================

function getFeatureFlag(key) {
    const def = DEFAULT_FEATURES[key]?.default ?? true;
    if (!appState.features) return def;
    const v = appState.features[key];
    if (v === undefined || v === null) return def;
    return v === true || v === 'true' || v === 1 || v === '1';
}

function aplicarFeatureFlagsDOM() {
    document.querySelectorAll('[data-feature]').forEach(el => {
        const key = el.getAttribute('data-feature');
        const isEnabled = getFeatureFlag(key);
        if (isEnabled) {
            el.classList.remove('hidden');
            if (el.tagName === 'INPUT' || el.tagName === 'BUTTON' || el.tagName === 'SELECT') {
                el.removeAttribute('disabled');
            }
        } else {
            el.classList.add('hidden');
            if (el.tagName === 'INPUT' || el.tagName === 'BUTTON' || el.tagName === 'SELECT') {
                el.setAttribute('disabled', 'true');
            }
        }
    });
}

function renderPanelFeatureFlags() {
    const contenedor = gId('contenedor-features-checkboxes');
    if (!contenedor) return;

    const grupos = {};
    Object.keys(DEFAULT_FEATURES).forEach(key => {
        const item = DEFAULT_FEATURES[key];
        if (!grupos[item.cat]) grupos[item.cat] = [];
        grupos[item.cat].push({ key, label: item.label });
    });

    let html = '';
    Object.keys(grupos).forEach(cat => {
        html += `<div class="bg-slate-900 border border-slate-800 p-3.5 rounded-lg space-y-2">
            <h5 class="text-[11px] font-bold text-sky-400 uppercase tracking-wider border-b border-slate-800 pb-1">${cat}</h5>
            <div class="space-y-1.5">`;
        grupos[cat].forEach(opt => {
            const activo = getFeatureFlag(opt.key);
            html += `<label class="flex items-center space-x-2 text-xs text-slate-300 hover:text-white cursor-pointer select-none">
                <input type="checkbox" id="flag-${opt.key}" ${activo ? 'checked' : ''} class="w-3.5 h-3.5 rounded bg-slate-950 border-slate-700 text-indigo-600 focus:ring-0 cursor-pointer">
                <span class="text-[11px]">${opt.label}</span>
            </label>`;
        });
        html += `</div></div>`;
    });
    contenedor.innerHTML = html;
}

async function guardarFeatureFlagsConfig() {
    if (appState.usuarioActual?.rol !== 'master') {
        return showToast('Solo el Administrador Master puede modificar licencias', 'error');
    }
    const nuevasFlags = {};
    Object.keys(DEFAULT_FEATURES).forEach(key => {
        const chk = gId(`flag-${key}`);
        nuevasFlags[key] = chk ? chk.checked : true;
    });
    appState.features = nuevasFlags;
    lsSet('nomina_features_config', JSON.stringify(nuevasFlags));
    await safeQuery(
        apiClient.from('parametros_config').upsert([{ id: 1, features_config: nuevasFlags }]),
        'save_features_config'
    );
    aplicarFeatureFlagsDOM();
    showToast('ConfiguraciÃ³n de mÃ³dulos actualizada y aplicada');
}

// ============================================================
// ROLES Y PERMISOS â€” Carga, verificaciÃ³n y fallback
// ============================================================

async function cargarRolesPermisos() {
    try {
        const { data, error } = await apiClient.from('roles_permisos').select('*');
        if (error) throw error;
        appState.rolesPermisos = data || [];
        try {
            lsSet('nomina_roles_permisos', JSON.stringify(appState.rolesPermisos));
        } catch (e) {}
    } catch (e) {
        console.warn('No se pudo cargar roles_permisos:', e.message);
        // Mantener la caché local cargada en cargarCacheLocal() o el fallback a defaults
    }
}

/**
 * Permiso efectivo: consulta tabla; si no hay fila, usa defaults por rol.
 * El rol Master siempre tiene todo (bypass).
 */
function permisoEfectivo(rol, modulo, perm) {
    const urm = (appState.usuarioRolModulo || []).find(x => Number(x.usuario_id) === Number(appState.usuarioActual?.id || 0) && x.modulo === modulo && x.rol);
    if (urm) rol = urm.rol;
    if (rol === 'master') return true;
    const row = appState.rolesPermisos.find(p => p.rol === rol && p.modulo === modulo);
    if (row) return row[`puede_${perm}`] === true;
    const def = PERMISOS_DEFAULT_POR_ROL[rol]?.[modulo];
    // rol propio sin filas = acceso cerrado (nunca hereda todo true)\n    if (rol && !['master','administrador','consulta'].includes(String(rol).toLowerCase())) return false;\n    return def ? def[perm] === true : false;
}

function tienePermiso(modulo, accion) {
    const rol = appState.usuarioActual?.rol;
    if (!rol) return false;
    return permisoEfectivo(rol, modulo, accion);
}

function contarModulosVisibles(rol) {
    return MODULOS_PERMISOS.filter(m => permisoEfectivo(rol, m.key, 'ver')).length;
}

// ============================================================
// CACHÃ‰ LOCAL - Carga inicial desde localStorage
// ============================================================

function esConexionActiva() {
    return appState.estadoConexion === 'conectado';
}

function esModoDemo() {
    return appState.modoDatos === 'demo';
}

function limpiarEstadoNegocio() {
    appState.departamentos = [];
    appState.cargos = [];
    appState.empleados = [];
    appState.nominas = [];
    appState.vacaciones = [];
    appState.utilidades = [];
    appState.antiguedad = [];
    appState.prestaciones = [];
    appState.historicoSalarios = [];
    appState.anticipos = [];
    appState.prestamos = [];
    appState.prestamosAbonos = [];
    appState.tasasMensuales = [];
    appState.calculoVacacionesActual = null;
    appState.calculoUtilidadesActual = [];
    appState.calculoAntiguedadActual = null;
    appState.calculoPrestacionesActual = null;
}

function _migrarStorageAntiguo() {
    // Migra claves antiguas nomina_* (sin prefijo APP_ID) al namespace actual si no existen.
    // Evita migrar config de conexiÃ³n/empresas para no mezclar sistemas desplegados en el mismo origen.
    try {
        const skip = new Set(['nomina_parametros', 'nomina_empresas', 'nomina_empresa_activa']);
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
        for (const k of keys) {
            if (!k || !k.startsWith('nomina_')) continue;
            if (skip.has(k)) continue;
            const nuevo = storageKey(k);
            if (localStorage.getItem(nuevo) == null) {
                const v = localStorage.getItem(k);
                if (v != null) localStorage.setItem(nuevo, v);
            }
        }
    } catch (e) {}
}

function cargarCacheLocal() {
    _migrarStorageAntiguo();

    let savedParams = null;
    const p = lsGet('nomina_parametros');
    if (p) {
        try { savedParams = JSON.parse(p); } catch (e) { savedParams = null; }
    }

    // Modo Cloudflare (D1/R2): sin Supabase, conexiÃ³n gestionada por plataforma
    const esCloudflare = (typeof window !== 'undefined' && typeof window.createApiShim === 'function' && !(typeof DEFAULT_SUPABASE_URL !== 'undefined' && DEFAULT_SUPABASE_URL && /^https?:\/\//i.test(DEFAULT_SUPABASE_URL)));
    const modoGuardado = lsGet('nomina_modo_datos');
    const prefillUrl = (savedParams && savedParams.supabase_url) || (typeof DEFAULT_SUPABASE_URL !== 'undefined' ? DEFAULT_SUPABASE_URL : '') || '';
    const prefillKey = (savedParams && savedParams.supabase_anon_key) || (typeof DEFAULT_SUPABASE_ANON_KEY !== 'undefined' ? DEFAULT_SUPABASE_ANON_KEY : '') || '';
    const tieneCreds = !!(prefillUrl && prefillKey && /^https?:\/\//i.test(prefillUrl));
    const tieneCredsGuardados = !!(savedParams && savedParams.supabase_url && savedParams.supabase_anon_key && /^https?:\/\//i.test(String(savedParams.supabase_url || '')) && String(savedParams.supabase_anon_key || '').trim().length > 10);
    const tieneCredsDespliegue = !!(
        typeof DEFAULT_SUPABASE_URL !== 'undefined' &&
        typeof DEFAULT_SUPABASE_ANON_KEY !== 'undefined' &&
        /^https?:\/\//i.test(String(DEFAULT_SUPABASE_URL || '')) &&
        String(DEFAULT_SUPABASE_ANON_KEY || '').trim().length > 10
    );
    const autoConectar = esCloudflare || (modoGuardado === 'db') || tieneCredsGuardados || tieneCredsDespliegue;

    appState.esquemaOk = false;
    appState.esquemaFaltantes = [];
    appState.licenciaBloqueada = false;
    appState.licenciaMensaje = '';
    appState.empresas = [];
    appState.empresaActiva = null;
    appState.rolesPermisos = [];
    appState.features = (typeof DEFAULT_FEATURES !== 'undefined') ? { ...DEFAULT_FEATURES } : (appState.features || {});

    // Si ya fue conectado/configurado a BD, reconectar automÃ¡ticamente (sin mostrar datos de cliente hasta verificar)
    if (esCloudflare) {
        appState.modoDatos = 'db';
        appState.esquemaOk = true;
        appState.esquemaFaltantes = [];
        appState.licenciaBloqueada = false;
        appState.licenciaMensaje = '';
        appState.empresas = [];
        appState.empresaActiva = lsGet('nomina_empresa_activa') || (savedParams && savedParams.rif_empresa) || null;
        appState.rolesPermisos = [];
        appState.features = (typeof DEFAULT_FEATURES !== 'undefined') ? { ...DEFAULT_FEATURES } : (appState.features || {});
        appState.parametros = {
            ...appState.parametros,
            nombre_empresa: (savedParams && savedParams.nombre_empresa) || appState.parametros.nombre_empresa || 'BOCANADA',
            rif_empresa: (savedParams && savedParams.rif_empresa) || appState.parametros.rif_empresa || 'J-00000000-0',
            dias_utilidades: (savedParams && savedParams.dias_utilidades) || appState.parametros.dias_utilidades || 30,
            valor_ut: (savedParams && savedParams.valor_ut) != null ? Number(savedParams.valor_ut) : (appState.parametros.valor_ut || 43.00),
            riesgo_ivss: (savedParams && savedParams.riesgo_ivss) != null ? Number(savedParams.riesgo_ivss) : (appState.parametros.riesgo_ivss || 9),
            aplica_lpp: savedParams && savedParams.aplica_lpp === false ? false : true,
            supabase_url: '', supabase_anon_key: ''
        };
        appState.usuarios = Array.isArray(appState.usuarios) && appState.usuarios.length ? appState.usuarios : [...USUARIOS_DEFAULT];
        limpiarEstadoNegocio();
        if (typeof actualizarClienteApi === 'function') actualizarClienteApi();
        establecerEstadoConexion('conectado', 'Conectado a Cloudflare D1');
        aplicarParametrosEnVista();
        if (typeof renderPanelFeatureFlags === 'function') renderPanelFeatureFlags();
        if (typeof renderDashboard === 'function') renderDashboard();
        return;
    }

    if (autoConectar && tieneCreds) {
        appState.modoDatos = 'db';
        const rifGuardado = (savedParams && savedParams.rif_empresa) ? String(savedParams.rif_empresa).trim().toUpperCase() : '';
        const nomGuardado = (savedParams && savedParams.nombre_empresa) ? String(savedParams.nombre_empresa) : '';
        appState.parametros = {
            nombre_empresa: nomGuardado || 'DEMOSTRATIVA',
            rif_empresa: rifGuardado || 'J-00000000-0',
            dias_utilidades: (savedParams && savedParams.dias_utilidades) || 30,
            valor_ut: (savedParams && savedParams.valor_ut) != null ? Number(savedParams.valor_ut) : 43.00,
            riesgo_ivss: (savedParams && savedParams.riesgo_ivss) != null ? Number(savedParams.riesgo_ivss) : 9,
            aplica_lpp: savedParams && savedParams.aplica_lpp === false ? false : true,
            supabase_url: prefillUrl,
            supabase_anon_key: prefillKey
        };
        // En modo BD el registro de empresas SIEMPRE se carga desde la base de datos.
        // No se restauran empresas de localStorage para evitar "fantasmas" en el login.
        appState.empresas = [];
        appState.empresaActiva = lsGet('nomina_empresa_activa') || rifGuardado || null;
        // Si la empresa activa es una reciÃ©n creada, mantener estado en blanco (sin cargar datos previos).
        appState.empresaRecienCreada = !!lsGet('nomina_empresa_recien_creada');
        appState.usuarios = [...USUARIOS_DEFAULT];
        limpiarEstadoNegocio();
        if (typeof actualizarClienteApi === 'function') actualizarClienteApi();
        establecerEstadoConexion('sinverificar', 'Reconectando a base de datos...');
        aplicarParametrosEnVista();
        if (typeof renderPanelFeatureFlags === 'function') renderPanelFeatureFlags();
        if (typeof renderDashboard === 'function') renderDashboard();

        // La verificaciÃ³n de conexiÃ³n/esquema la orquesta iniciarAplicacion() en main.js
        // ANTES de mostrar el login. No se lanza aquÃ­ para evitar dobles consultas.
        return;
    }

    // Primera vez / sin BD configurada: modo demostrativo local (sin rastro de datos de cliente)
    appState.modoDatos = 'demo';
    appState.parametros = {
        nombre_empresa: 'DEMOSTRATIVA',
        rif_empresa: 'J-00000000-0',
        dias_utilidades: 30,
        valor_ut: 43.00,
        riesgo_ivss: 9,
        aplica_lpp: true,
        supabase_url: prefillUrl,
        supabase_anon_key: prefillKey
    };
    appState.usuarios = [...USUARIOS_DEFAULT];

    if (typeof actualizarClienteApi === 'function') actualizarClienteApi();

    limpiarEstadoNegocio();
    // No cargar datos demo visibles ni caches de BD; mantener demostrativo en blanco
    appState.usuarios = [...USUARIOS_DEFAULT];

    establecerEstadoConexion('demo', 'Modo Demo (datos en este equipo). Conecte la base de datos para trabajar con su empresa.');
    aplicarParametrosEnVista();
    if (typeof renderPanelFeatureFlags === 'function') renderPanelFeatureFlags();
    if (typeof renderDashboard === 'function') renderDashboard();
}

function cargarDatosDemoLocal() {
    if (typeof createDemoSupabaseClient !== 'function') return;
    // Asegurar que apiClient sea demo en modo demo
    if (esModoDemo() && typeof actualizarClienteApi === 'function') {
        actualizarClienteApi();
    }
    const g = (t) => (typeof _demoReadTable === 'function' ? _demoReadTable(t) : []);
    appState.departamentos = g('departamentos');
    appState.cargos = g('cargos');
    appState.empleados = _demoPopulateRelations ? _demoPopulateRelations('empleados', g('empleados')) : g('empleados');
    appState.nominas = g('nominas');
    appState.vacaciones = g('vacaciones');
    appState.utilidades = g('utilidades');
    appState.prestaciones = g('prestaciones');
    appState.antiguedad = g('antiguedad');
    appState.historicoSalarios = g('historico_salarios');
    appState.anticipos = g('anticipos_prestaciones');
    appState.prestamos = g('prestamos_anticipos');
    appState.prestamosAbonos = g('prestamos_abonos');
    appState.tasasMensuales = g('tasas_mensuales');
    const u = g('usuarios'); if (Array.isArray(u) && u.length) appState.usuarios = u; else appState.usuarios = [...USUARIOS_DEFAULT];
    const rp = g('roles_permisos'); if (Array.isArray(rp) && rp.length) appState.rolesPermisos = rp;
    const pc = g('parametros_config');
    if (Array.isArray(pc) && pc.length) {
        const p = pc[0];
        appState.parametros = { ...appState.parametros, ...p };
    }
}

// ============================================================
// PARÃMETROS DE EMPRESA â€” Vista + guardado
// ============================================================

// Favicon dinÃ¡mico: la pestaÃ±a del navegador usa el logo de la empresa activa.
// Se aplica junto con el resto de los logos para que siempre coincidan.
function aplicarFaviconEmpresa(src) {
    try {
        const href = src || 'logo-original.png';
        let tipo = 'image/png';
        const dataMime = /^data:(image\/[a-z0-9.+-]+)/i.exec(href);
        if (dataMime) tipo = dataMime[1].toLowerCase();
        else if (/\.svg(?:[?#]|$)/i.test(href)) tipo = 'image/svg+xml';
        else if (/\.ico(?:[?#]|$)/i.test(href)) tipo = 'image/x-icon';
        else if (/\.jpe?g(?:[?#]|$)/i.test(href)) tipo = 'image/jpeg';
        else if (/\.webp(?:[?#]|$)/i.test(href)) tipo = 'image/webp';

        const head = document.head || document.getElementsByTagName('head')[0];
        if (!head) return;

        // Un Ãºnico <link rel="icon">: se reutiliza el existente y se descartan duplicados
        // para que el navegador no siga mostrando el favicon anterior.
        const existentes = Array.prototype.slice.call(document.querySelectorAll('link[rel~="icon"]'));
        let fav = existentes.shift();
        if (!fav) {
            fav = document.createElement('link');
            fav.rel = 'icon';
            head.appendChild(fav);
        }
        existentes.forEach(function (l) { l.parentNode && l.parentNode.removeChild(l); });
        fav.type = tipo;
        fav.href = href;

        // Accesos directos en iOS/Android usan el mismo logo.
        let apple = document.querySelector('link[rel="apple-touch-icon"]');
        if (!apple) {
            apple = document.createElement('link');
            apple.rel = 'apple-touch-icon';
            head.appendChild(apple);
        }
        apple.href = href;
    } catch (_) { /* el favicon nunca debe romper la app */ }
}

function renderLogoEmpresa() {
    const logoImg = gId('brand-sidebar-logo');
    const dashLogo = gId('dashboard-logo');
    const loginLogo = gId('login-brand-logo');
    const nombreEl = gId('dashboard-empresa-nombre');
    const rifEl = gId('dashboard-empresa-rif');
    const rif = String((appState && appState.empresaActiva) || (appState && appState.parametros?.rif_empresa) || '').trim().toUpperCase();
    const empresas = Array.isArray(appState && appState.empresas) ? appState.empresas : [];
    const idActiva = appState && appState.empresaActivaId ? Number(appState.empresaActivaId) : null;
    const feats = (appState && appState.features) || (appState && appState.parametros && appState.parametros.features_config) || {};
    const logosFallback = (feats && feats.logos_empresa) || {};
    // Prioridad: empresa activa por id; si no coincide, por RIF.
    let emp = idActiva ? empresas.find(e => e && e.id != null && Number(e.id) === idActiva) : null;
    if (!emp) emp = empresas.find(e => String(e.rif || '').toUpperCase() === rif) || null;
    const logo = (emp && emp.logo)
        || logosFallback[rif]
        || (appState && appState.parametros && appState.parametros.logo)
        || (feats && feats.logo_empresa)
        || '';
    const src = logo || (String(typeof APP_ID !== 'undefined' && APP_ID) === 'record'
        ? 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>')
        : 'logo-original.png');
    if (logoImg) logoImg.src = src;
    if (dashLogo) dashLogo.src = src;
    const loginSrc = logo || (String(typeof APP_ID !== 'undefined' && APP_ID) === 'record'
        ? src
        : 'assets/marca/credenciales-logo-azul.png');
    if (loginLogo) loginLogo.src = loginSrc;
    aplicarFaviconEmpresa(src);
    const _nombreEmpresa = (appState && appState.parametros && appState.parametros.nombre_empresa) || (emp && emp.nombre) || '';
    let _nombreMostrar = _nombreEmpresa && _nombreEmpresa === _nombreEmpresa.toUpperCase()
      ? _nombreEmpresa.toLowerCase().replace(/\b([a-z???????])/g, c => c.toUpperCase())
      : _nombreEmpresa;
    if (_nombreMostrar.toLowerCase().replace(/s+/g,' ').trim() === 'grupo pralum, c.a.' || _nombreMostrar.toLowerCase().replace(/s+/g,' ').trim() === 'grupo pralum c.a.') _nombreMostrar = 'Grupo Pralum, C.A.';
    if (nombreEl) nombreEl.innerText = _nombreMostrar;
    if (rifEl) rifEl.innerText = (appState && appState.parametros && appState.parametros.rif_empresa) || (emp && emp.rif) || '';
}

function aplicarParametrosEnVista() {
    const conectado = (typeof esConexionActiva === 'function') ? esConexionActiva() : appState.estadoConexion === 'conectado';
    const demo = (typeof esModoDemo === 'function') ? esModoDemo() : appState.estadoConexion === 'demo';

    // En estado pre-conexiÃ³n/demo siempre mostrar empresa demostrativa (sin datos de cliente)
    const nombreVista = conectado ? (appState.parametros.nombre_empresa || '') : 'DEMOSTRATIVA';
    const rifVista = conectado ? (appState.parametros.rif_empresa || '') : 'J-00000000-0';

    if (gId('param-empresa-nombre')) gId('param-empresa-nombre').value = nombreVista;
    if (gId('param-empresa-rif')) gId('param-empresa-rif').value = rifVista;
    if (gId('param-dias-utilidades')) gId('param-dias-utilidades').value = appState.parametros.dias_utilidades || 30;
    if (gId('param-valor-ut')) gId('param-valor-ut').value = Number(appState.parametros.valor_ut || 43.00).toFixed(2);
    if (gId('param-riesgo-ivss')) gId('param-riesgo-ivss').value = String(appState.parametros.riesgo_ivss || 9);
    if (gId('param-aplica-lpp')) gId('param-aplica-lpp').checked = appState.parametros.aplica_lpp !== false;
    // Campos de conexiÃ³n: prellenar con guardado/default si existen
    if (gId('param-db-url')) gId('param-db-url').value = appState.parametros.supabase_url || '';
    if (gId('param-db-key')) gId('param-db-key').value = appState.parametros.supabase_anon_key || '';

    if (typeof renderSelectorEmpresas === 'function') renderSelectorEmpresas();

    if (conectado) {
        const nombre = appState.parametros.nombre_empresa || 'EMPRESA';
        let _nombreSide = (nombre || '').split('/')[0].trim() || 'Sistema RRHH';
        let _nombreSideMostrar = _nombreSide === _nombreSide.toUpperCase() ? _nombreSide.toLowerCase().replace(/\b([a-z???????])/g,c=>c.toUpperCase()) : _nombreSide;
        const _ns = _nombreSideMostrar.toLowerCase().replace(/\s+/g,' ').trim();
        if (_ns === 'grupo pralum, c.a.' || _ns === 'grupo pralum c.a.') _nombreSideMostrar = 'Grupo Pralum, C.A.';
        if (gId('brand-sidebar-title')) gId('brand-sidebar-title').innerText = _nombreSideMostrar;
        if (gId('brand-sidebar-rif')) gId('brand-sidebar-rif').innerText = appState.parametros.rif_empresa || '';
        if (gId('badge-uti-dias-base')) gId('badge-uti-dias-base').innerHTML = `<i class="fa-solid fa-scale-balanced mr-1.5"></i> Base: ${appState.parametros.dias_utilidades || 30} DÃ­as`;
    } else {
        if (gId('brand-sidebar-title')) gId('brand-sidebar-title').innerText = 'DEMOSTRATIVA';
        if (gId('brand-sidebar-rif')) gId('brand-sidebar-rif').innerText = 'J-00000000-0';
        if (gId('badge-uti-dias-base')) gId('badge-uti-dias-base').innerHTML = `<i class="fa-solid fa-scale-balanced mr-1.5"></i> Base: ${appState.parametros.dias_utilidades || 30} DÃ­as`;
    }

    if (typeof renderLogoEmpresa === 'function') renderLogoEmpresa();

    if (typeof renderTablaTasasMensuales === 'function') renderTablaTasasMensuales();
    if (typeof renderTablaUsuarios === 'function') renderTablaUsuarios();
}

async function guardarParametrosGenerales() {
    const rol = appState.usuarioActual?.rol;
    if (rol !== 'master' && rol !== 'administrador') {
        return showToast('No tiene permisos para modificar parámetros', 'error');
    }
    // Valores previos: sirven para detectar un cambio de nombre/RIF y reflejarlo en public.empresas.
    const rifAnterior = String(appState.parametros.rif_empresa || '').trim().toUpperCase();
    const nombreAnterior = appState.parametros.nombre_empresa || '';
    appState.parametros.nombre_empresa = gId('param-empresa-nombre').value || '';
    appState.parametros.rif_empresa = gId('param-empresa-rif').value || '';
    appState.parametros.dias_utilidades = parseInt(gId('param-dias-utilidades').value) || 30;
    appState.parametros.valor_ut = parseFloat(gId('param-valor-ut').value) || 43.00;
    appState.parametros.riesgo_ivss = parseFloat(gId('param-riesgo-ivss').value) || 9;
    appState.parametros.aplica_lpp = gId('param-aplica-lpp').checked;
    appState.parametros.supabase_url = (gId('param-db-url') ? gId('param-db-url').value.trim() : '') || '';
    appState.parametros.supabase_anon_key = (gId('param-db-key') ? gId('param-db-key').value.trim() : '') || '';

    // Persistencia local de configuración
    lsSet('nomina_parametros', JSON.stringify(appState.parametros));
    guardarEmpresaActivaEnRegistro();

    // Si cambiÃ³ el nombre o el RIF de la empresa activa, actualizar también public.empresas.
    // AsÃ­ el selector y el registro persistente dejan de mostrar el valor Antiguo.
    const empresaIdActiva = obtenerEmpresaIdActiva() || (appState.empresaActivaId ? Number(appState.empresaActivaId) : null);
    const rifNuevo = String(appState.parametros.rif_empresa || '').trim().toUpperCase();
    const nombreNuevo = appState.parametros.nombre_empresa || '';
    if (appState.usuarioActual?.rol === 'master' && !esModoDemo() && appState.esquemaOk && empresaIdActiva &&
        (rifNuevo !== rifAnterior || nombreNuevo !== nombreAnterior)) {
        const duplicada = (appState.empresas || []).find(e =>
            Number(e.id) !== Number(empresaIdActiva) && String(e.rif || '').toUpperCase() === rifNuevo
        );
        if (duplicada) {
            showToast('Ese RIF ya pertenece a otra empresa. No se guardÃ³ el cambio de RIF.', 'error');
            return;
        }
        try {
            mostrarCargando('Actualizando datos de la empresa...');
            await actualizarEmpresaEnDb(empresaIdActiva, nombreNuevo, rifNuevo);
            appState.empresaActiva = rifNuevo;
            lsSet('nomina_empresa_activa', rifNuevo);
            lsSet('nomina_empresas', JSON.stringify(appState.empresas));
        } catch (e) {
            console.warn('No se pudo actualizar nombre/RIF en public.empresas:', e);
            showToast('Parámetros guardados, pero no se pudo actualizar nombre/RIF en empresas: ' + (e.message || e), 'error');
        } finally {
            ocultarCargando();
        }
    }

    // Recrear cliente si aplica
    if (typeof actualizarClienteApi === 'function') actualizarClienteApi();

    // En multiempresa cada empresa tiene su propia fila de parámetros (empresa_id).
    // La empresa inicial conserva id=1 para no romper despliegues de una sola empresa.
    let idConfig = 1;
    const empresaId = obtenerEmpresaIdActiva();
    if (appState.multiempresaActivo && empresaId) {
        const cfgEmpresa = await safeQuery(
            apiClient.from('parametros_config').select('id').eq('empresa_id', empresaId).maybeSingle(),
            'config_empresa'
        );
        if (cfgEmpresa && cfgEmpresa.id) {
            idConfig = cfgEmpresa.id;
        } else {
            const maxCfg = await safeQuery(
                apiClient.from('parametros_config').select('id').order('id', { ascending: false }).limit(1).maybeSingle(),
                'config_max_id'
            );
            idConfig = (maxCfg && maxCfg.id ? Number(maxCfg.id) : 1) + 1;
        }
    }

    const payload = {
        id: idConfig,
        ...(appState.multiempresaActivo && empresaId ? { empresa_id: empresaId } : {}),
        nombre_empresa: appState.parametros.nombre_empresa,
        rif_empresa: appState.parametros.rif_empresa,
        dias_utilidades: appState.parametros.dias_utilidades,
        valor_ut: appState.parametros.valor_ut,
        riesgo_ivss: appState.parametros.riesgo_ivss,
        aplica_lpp: appState.parametros.aplica_lpp
    };
    const payloadConexion = {
        ...payload,
        supabase_url: appState.parametros.supabase_url || null,
        supabase_anon_key: appState.parametros.supabase_anon_key || null
    };

    if (esModoDemo()) {
        // Guardar en demo DB local
        try { await apiClient.from('parametros_config').upsert([payloadConexion]); } catch (e) {}
        aplicarParametrosEnVista();
        showToast('Parámetros guardados en modo demo (este equipo)');
        return;
    }

    // Modo DB: solo sincronizar si esquema listo; si no, guardar config local y pedir verificaciÃ³n
    if (!appState.esquemaOk) {
        aplicarParametrosEnVista();
        showToast('Parámetros guardados localmente. Verifique el esquema de la base de datos para sincronizar.', 'error');
        return;
    }

    try {
        const res = await apiClient.from('parametros_config').upsert([payloadConexion]);
        if (res && res.error) {
            await apiClient.from('parametros_config').upsert([payload]);
        }
    } catch (e) {}

    if (typeof fetchAllData === 'function') {
        // Si se acaba de crear una empresa nueva, no recargar datos de la empresa anterior (estado en blanco).
        if (!appState.empresaRecienCreada) {
            try { await fetchAllData(); } catch (e) { console.warn(e); }
        }
    }
    if (typeof cargarRolesPermisos === 'function') cargarRolesPermisos().catch(console.warn);
    aplicarParametrosEnVista();
    showToast('Parámetros corporativos guardados en la base de datos');
}

// ============================================================
// MULTIEMPRESA â€” Registro en la base de datos + selector + creaciÃ³n rÃ¡pida
// ============================================================

const CACHES_NEGOCIO = [
    'nomina_departamentos', 'nomina_cargos', 'nomina_empleados', 'nomina_procesadas',
    'nomina_historico_salarios', 'nomina_vacaciones_cache', 'nomina_utilidades',
    'nomina_prestaciones', 'nomina_anticipos_cache', 'nomina_antiguedad_cache',
    'nomina_usuarios', 'nomina_tasas_mensuales', 'nomina_features_config',
    'nomina_roles_permisos', 'nomina_borrador_global'
];

function limpiarCachesNegocio() {
    CACHES_NEGOCIO.forEach(k => lsRemove(k));
}

function obtenerEmpresaIdActiva() {
    if (!appState.multiempresaActivo || esModoDemo()) return null;
    const rif = String((appState.parametros && appState.parametros.rif_empresa) || '').toUpperCase();
    const entrada = (appState.empresas || []).find(e => e && String(e.rif || '').toUpperCase() === rif);
    if (entrada && entrada.id) return Number(entrada.id);
    return appState.empresaActivaId ? Number(appState.empresaActivaId) : null;
}

// Compatibilidad de esquema detectada en tiempo de ejecuciÃ³n:
// evita repetir consultas que fallan (columna logo / tabla empresas inexistente).
let _empresasSinColumnaLogo = false;
let _empresasSinTabla = false;

async function cargarEmpresasDesdeDb() {
    if (esModoDemo() || !apiClient || !appState.esquemaOk) return false;
    try {
        // Compatibilidad: si la columna "logo" aÃºn no existe en public.empresas,
        // se reintenta sin ella en lugar de dejar el sistema sin empresas.
        let res;
        if (_empresasSinTabla) {
            res = { data: [] };
        } else {
            const cols = _empresasSinColumnaLogo ? 'id, nombre, rif, activo' : 'id, nombre, rif, activo, logo';
            res = await apiClient.from('empresas').select(cols).order('id');
            if (res && res.error) {
                console.warn('public.empresas sin columna logo, reintentando sin logo:', res.error.message || res.error);
                _empresasSinColumnaLogo = true;
                res = await apiClient.from('empresas').select('id, nombre, rif, activo').order('id');
            }
        }
        // Si public.empresas no existe (PGRST205) se usa el modo empresa única de
        // parametros_config; cualquier otro error se reporta como fallo de carga.
        if (res && res.error) {
            const msgError = String(res.error.message || '');
            const faltaTabla = res.error.code === 'PGRST205'
                || /could not find the table|does not exist|no existe la relaci|no such table|tabla no permitida/i.test(msgError);
            if (!faltaTabla) return false;
            console.warn('public.empresas no existe; se usa la empresa de parametros_config:', msgError);
            _empresasSinTabla = true;
            _empresasSinColumnaLogo = true;
            res = { data: [] };
        }
        const filas = Array.isArray(res && res.data) ? res.data : [];

        // La BD es la única fuente de empresas. De localStorage sÃ³lo se recuperan los
        // parámetros de empresas que también existan en la base de datos (para no perder configuración).
        const locales = {};
        try {
            const raw = lsGet('nomina_empresas');
            if (raw) {
                const arr = JSON.parse(raw);
                if (Array.isArray(arr)) {
                    arr.forEach(e => {
                        if (e && e.rif) locales[String(e.rif).toUpperCase()] = e;
                    });
                }
            }
        } catch (e) {}

        // Si la tabla empresas estÃ¡ vacÃ­a o RLS la oculta, el sistema no debe quedar inutilizable.
        // Se usa la empresa real de parametros_config (id = 1) como empresa única.
        if (!filas.length) {
            let p = null;
            try {
                const pr = await apiClient.from('parametros_config').select('*').eq('id', 1).maybeSingle();
                p = pr && pr.data ? pr.data : null;
            } catch (e) {
                console.warn('No se pudo leer parametros_config para el modo empresa única:', e);
            }
            if (p && p.rif_empresa) {
                const feats = (p.features_config && typeof p.features_config === 'object') ? p.features_config : (appState.features || {});
                if (feats && Object.keys(feats).length) appState.features = feats;
                const logos = (feats && feats.logos_empresa) || {};
                appState.empresas = [{
                    id: p.empresa_id || null,
                    rif: p.rif_empresa,
                    nombre: p.nombre_empresa || p.rif_empresa,
                    activo: true,
                    logo: logos[String(p.rif_empresa).toUpperCase()] || (feats && feats.logo_empresa) || null,
                    parametros: p
                }];
                appState.parametros = {
                    ...appState.parametros,
                    ...p,
                    rif_empresa: p.rif_empresa,
                    nombre_empresa: p.nombre_empresa || p.rif_empresa
                };
                appState.empresaActivaId = p.empresa_id || null;
                appState.empresaActiva = p.rif_empresa;
                // Sin empresa_id no hay filtro multiempresa: se comporta como despliegue de una sola empresa.
                if (!p.empresa_id) appState.multiempresaActivo = false;
                lsSet('nomina_empresas', JSON.stringify(appState.empresas));
                lsSet('nomina_parametros', JSON.stringify(appState.parametros));
                lsSet('nomina_empresa_activa', p.rif_empresa);
                console.warn('public.empresas no es visible con la clave pÃºblica. Usando empresa única de parametros_config. Ejecute SQL-REPARAR-TODO.sql para habilitar multiempresa.');
                return true;
            }
            appState.empresas = [];
            lsSet('nomina_empresas', '[]');
            console.warn('La base de datos no devolviÃ³ empresas visibles. Revise RLS de public.empresas.');
            return true;
        }

        const feats = (appState && appState.features) || {};
        const logosFallback = (feats && feats.logos_empresa) || {};
        appState.empresas = filas
            .filter(f => f && f.rif && f.activo !== false)
            .map(f => {
                const rif = String(f.rif);
                const prev = locales[rif.toUpperCase()] || {};
                return {
                    id: f.id,
                    rif,
                    nombre: f.nombre || prev.nombre || rif,
                    activo: true,
                    logo: f.logo || prev.logo || logosFallback[rif.toUpperCase()] || null,
                    parametros: prev.parametros || null
                };
            });

        appState.multiempresaActivo = true;
        const rifActivo = String(appState.parametros.rif_empresa || '').toUpperCase();
        let activa = appState.empresas.find(e => String(e.rif).toUpperCase() === rifActivo);
        if (!activa) activa = appState.empresas[0] || null;
        appState.empresaActivaId = activa ? activa.id : null;
        appState.empresaActiva = activa ? activa.rif : (appState.parametros.rif_empresa || null);

        // Limpiar el localStorage de empresas que ya no existen en la BD.
        lsSet('nomina_empresas', JSON.stringify(appState.empresas));
        return true;
    } catch (e) {
        console.warn('No se pudo cargar el registro de empresas:', e);
        return false;
    }
}

async function guardarEmpresaEnDb(nombre, rif, logo) {
    // Se permite crear la primera empresa adicional incluso si el despliegue venÃ­a
    // en modo empresa única (multiempresaActivo = false).
    if (esModoDemo() || !apiClient || !appState.esquemaOk) return null;
    const fila = { nombre, rif, activo: true };
    if (logo && !_empresasSinColumnaLogo) fila.logo = logo;

    // Intento principal: upsert por RIF.
    let res = await apiClient.from('empresas')
        .upsert([fila], { onConflict: 'rif' })
        .select();
    if (res && res.error && fila.logo && /logo/i.test(String(res.error.message || ''))) {
        // Columna logo aÃºn no creada: se guarda la empresa sin logo.
        _empresasSinColumnaLogo = true;
        delete fila.logo;
        res = await apiClient.from('empresas').upsert([fila], { onConflict: 'rif' }).select();
    }

    if (res && res.error) {
        // Sin restricciÃ³n única en rif (o upsert no permitido): buscar + actualizar / insertar.
        const busq = await apiClient.from('empresas').select('id').eq('rif', rif).maybeSingle();
        if (busq && busq.data && busq.data.id) {
            await actualizarEmpresaEnDb(busq.data.id, nombre, rif, logo);
            return busq.data.id;
        }
        const ins = await apiClient.from('empresas').insert([fila]).select();
        if (ins && ins.error) throw ins.error;
        const d = Array.isArray(ins && ins.data) ? ins.data : [];
        return d.length && d[0].id ? d[0].id : null;
    }

    const datos = Array.isArray(res && res.data) ? res.data : [];
    if (datos.length && datos[0].id) return datos[0].id;
    const busq = await apiClient.from('empresas').select('id').eq('rif', rif).maybeSingle();
    return busq && busq.data ? busq.data.id : null;
}

function guardarEmpresaActivaEnRegistro() {
    const rif = (appState.parametros.rif_empresa || '').trim();
    if (!rif) return;
    if (!Array.isArray(appState.empresas)) appState.empresas = [];
    const copia = JSON.parse(JSON.stringify(appState.parametros));
    const rifPrevio = String(appState.empresaActiva || '').toUpperCase();
    let idx = appState.empresas.findIndex(e => e && String(e.rif).toUpperCase() === rif.toUpperCase());
    // Si cambiÃ³ el RIF, localizar la misma empresa (por RIF anterior o por id activo) para no duplicarla.
    if (idx < 0 && rifPrevio) idx = appState.empresas.findIndex(e => e && String(e.rif || '').toUpperCase() === rifPrevio);
    if (idx < 0 && appState.empresaActivaId) idx = appState.empresas.findIndex(e => e && e.id != null && Number(e.id) === Number(appState.empresaActivaId));
    const entrada = { ...(idx >= 0 ? appState.empresas[idx] : {}), rif, nombre: appState.parametros.nombre_empresa, parametros: copia };
    if (idx >= 0) appState.empresas[idx] = entrada;
    // En multiempresa no se agregan empresas locales: la lista vÃ¡lida viene de Supabase.
    else if (!appState.multiempresaActivo) appState.empresas.push(entrada);
    appState.empresaActiva = rif;
    appState.empresaActivaId = entrada.id || null;
    lsSet('nomina_empresas', JSON.stringify(appState.empresas));
    lsSet('nomina_empresa_activa', rif);
}

function renderSelectorEmpresas() {
    const conectado = (typeof esConexionActiva === 'function') ? esConexionActiva() : appState.estadoConexion === 'conectado';
    // SÃ³lo empresas reales de Supabase. Las empresas locales antiguas ya no se muestran.
    const lista = (Array.isArray(appState.empresas) ? appState.empresas : [])
        .filter(e => e && e.rif && (!appState.multiempresaActivo || e.id));
    const rifActual = String(appState.parametros.rif_empresa || '').trim().toUpperCase();

    const opciones = lista.length
        ? lista.map(e => `<option value="${esc(String(e.rif))}" ${String(e.rif).toUpperCase() === rifActual ? 'selected' : ''}>${esc(e.nombre || e.rif)} â€” ${esc(e.rif)}</option>`).join('')
        : `<option value="">(Sin empresas registradas en la base de datos)</option>`;

    const selParam = gId('param-empresa-selector');
    if (selParam) {
        if (!conectado) {
            selParam.innerHTML = `<option value="">Sin conexiÃ³n â€” conecte Supabase para cargar empresa</option>`;
            selParam.disabled = true;
        } else {
            selParam.disabled = false;
            selParam.innerHTML = opciones;
        }
    }

    // Selector permanente en la cabecera: permite cambiar de empresa despuÃ©s del login.
    const selHeader = gId('header-empresa-selector');
    const wrapHeader = gId('header-empresa-wrap');
    if (selHeader) selHeader.innerHTML = opciones;
    if (wrapHeader) {
        const visible = conectado && lista.length > 0;
        wrapHeader.classList.toggle('hidden', !visible);
        wrapHeader.classList.toggle('flex', visible);
    }
}

function abrirModalNuevaEmpresa() {
    if (appState.usuarioActual?.rol !== 'master') {
        return showToast('SÃ³lo el usuario Master puede crear empresas', 'error');
    }
    if (gId('nueva-empresa-rif')) gId('nueva-empresa-rif').value = '';
    if (gId('nueva-empresa-nombre')) gId('nueva-empresa-nombre').value = '';
    if (gId('nueva-empresa-logo')) gId('nueva-empresa-logo').value = '';
    if (gId('nueva-empresa-logo-preview')) gId('nueva-empresa-logo-preview').innerHTML = '';
    openModal('modal-nueva-empresa');
}

function abrirSelectorEmpresaDb() {
    const cont = gId('selector-empresas-lista');
    const modal = gId('modal-selector-empresa');
    if (!cont || !modal) return;
    const lista = (Array.isArray(appState.empresas) ? appState.empresas : [])
        .filter(e => e && e.rif && (!appState.multiempresaActivo || e.id));
    if (!lista.length) {
        closeModal('modal-selector-empresa');
        if (typeof showToast === 'function') showToast('No hay empresas visibles en la base de datos.', 'error');
        return;
    }
    // Este modal es SOLO de selección: crear/editar empresas se hace en Parámetros (master).
    const rifActual = String(appState.parametros.rif_empresa || '').toUpperCase();
    cont.innerHTML = lista.map(e => {
        const rifAttr = String(e.rif).replace(/'/g, "''");
        const esActiva = String(e.rif).toUpperCase() === rifActual;
        const badgeActiva = esActiva
            ? `<span class="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded px-1.5 py-0.5 mr-2">ACTIVA</span>`
            : '';
        return `<button onclick="elegirEmpresa('${rifAttr}')" class="w-full text-left bg-slate-950 hover:bg-slate-800 border ${esActiva ? 'border-emerald-500/50' : 'border-slate-800'} rounded-lg p-3 flex items-center justify-between gap-2 transition">
            <span class="text-xs font-bold text-slate-100">${badgeActiva}${esc(e.nombre || e.rif)}</span>
            <span class="text-[11px] text-slate-400 font-mono">${esc(e.rif)}</span>
        </button>`;
    }).join('');
    /* V1 Bocanada: single-company, selector oculto */ return; // openModal('modal-selector-empresa');
}

function abrirModalEditarEmpresa(id) {
    if (appState.usuarioActual?.rol !== 'master') {
        return showToast('SÃ³lo el usuario Master puede editar empresas', 'error');
    }
    const rifActivo = String(appState.parametros?.rif_empresa || '').toUpperCase();
    const empresa = (appState.empresas || []).find(e =>
        (id && Number(e.id) === Number(id)) || String(e.rif || '').toUpperCase() === rifActivo
    ) || null;
    if (!empresa) return showToast('Empresa no encontrada en el registro', 'error');
    if (gId('editar-empresa-id')) gId('editar-empresa-id').value = empresa.id == null ? '' : empresa.id;
    if (gId('editar-empresa-rif')) {
        gId('editar-empresa-rif').value = empresa.rif || '';
        gId('editar-empresa-rif').dataset.original = empresa.rif || '';
    }
    if (gId('editar-empresa-nombre')) gId('editar-empresa-nombre').value = empresa.nombre || '';
    if (gId('editar-empresa-logo')) gId('editar-empresa-logo').value = '';
    if (gId('editar-empresa-logo-preview')) gId('editar-empresa-logo-preview').innerHTML = '';
    if (empresa && empresa.logo) {
        const prev = gId('editar-empresa-logo-preview');
        if (prev) prev.innerHTML = `<img src="${String(empresa.logo)}" alt="Logo empresa" class="h-12 w-auto object-contain" style="max-width:100%;">`;
    }
    closeModal('modal-selector-empresa');
    openModal('modal-editar-empresa');
}

async function abrirModalEditarEmpresaActiva() {
    if (appState.usuarioActual?.rol !== 'master') {
        return showToast('SÃ³lo el usuario Master puede editar empresas', 'error');
    }
    const id = obtenerEmpresaIdActiva() || appState.empresaActivaId || null;
    const rifActivo = String(appState.parametros.rif_empresa || '').toUpperCase();
    const lista = (appState.empresas || []).filter(e => e && e.rif);
    const empresa = lista.find(e =>
        (id && Number(e.id) === Number(id)) || String(e.rif || '').toUpperCase() === rifActivo
    ) || null;
    if (!empresa) {
        const nombre = String(appState.parametros?.nombre_empresa || '').trim();
        const rif = String(appState.parametros?.rif_empresa || '').trim().toUpperCase();
        if (nombre && rif) {
            if (typeof mostrarCargando === 'function') mostrarCargando('Validando empresa...');
            const nuevoId = await guardarEmpresaEnDb(nombre, rif);
            if (nuevoId) { try { await cargarEmpresasDesdeDb(); } catch (e) {} }
            if (typeof ocultarCargando === 'function') ocultarCargando();
        }
        const lista2 = (appState.empresas || []).filter(e => e && e.rif);
        const empresa2 = lista2.find(e =>
            (id && Number(e.id) === Number(id)) || String(e.rif || '').toUpperCase() === rifActivo
        ) || null;
        if (empresa2) { abrirModalEditarEmpresa(empresa2.id); return; }
        // En modo empresa única sin id, se usa el formulario de Parámetros para corregir nombre/RIF.
        if (gId('editar-empresa-id')) gId('editar-empresa-id').value = '';
        if (gId('editar-empresa-rif')) {
            gId('editar-empresa-rif').value = appState.parametros.rif_empresa || '';
            gId('editar-empresa-rif').dataset.original = appState.parametros.rif_empresa || '';
        }
        if (gId('editar-empresa-nombre')) gId('editar-empresa-nombre').value = appState.parametros.nombre_empresa || '';
        if (gId('editar-empresa-logo')) gId('editar-empresa-logo').value = '';
        if (gId('editar-empresa-logo-preview')) gId('editar-empresa-logo-preview').innerHTML = '';
        return openModal('modal-editar-empresa');
    }
    abrirModalEditarEmpresa(empresa.id);
}

async function actualizarEmpresaEnDb(id, nombre, rif, logo) {
    if (esModoDemo() || !apiClient || !appState.esquemaOk || !id) return { ok: false, logoGuardado: false };
    const datos = { nombre, rif };
    const incluirLogo = logo !== undefined && !_empresasSinColumnaLogo;
    if (incluirLogo) datos.logo = logo;
    let logoGuardado = incluirLogo;
    let res = await apiClient.from('empresas').update(datos).eq('id', id);
    if (res && res.error && datos.logo !== undefined && /logo/i.test(String(res.error.message || ''))) {
        // Columna logo aÃºn no creada: guardar al menos nombre/RIF.
        console.warn('public.empresas sin columna logo; se guarda sin logo:', res.error.message || res.error);
        _empresasSinColumnaLogo = true;
        delete datos.logo;
        logoGuardado = false;
        res = await apiClient.from('empresas').update(datos).eq('id', id);
    }
    if (res && res.error) throw res.error;
    return { ok: true, logoGuardado };
}

// Respaldo del logo cuando public.empresas no tiene columna "logo" (bases antiguas).
// Se guarda por RIF dentro de parametros_config.features_config.logos_empresa.
async function persistirLogoEmpresaFallback(rif, logo, empresaId) {
    if (!logo || esModoDemo() || !apiClient || !appState.esquemaOk) return false;
    const clave = String(rif || appState.parametros?.rif_empresa || '').trim().toUpperCase();
    if (!clave) return false;
    const features = { ...(appState.features || {}) };
    const logos = { ...(features.logos_empresa || {}) };
    logos[clave] = logo;
    features.logos_empresa = logos;
    features.logo_empresa = logo;
    appState.features = features;
    lsSet('nomina_features_config', JSON.stringify(features));
    try {
        const upd = apiClient.from('parametros_config').update({ features_config: features });
        const objetivo = empresaId || appState.empresaActivaId || null;
        const res = await (objetivo ? upd.eq('empresa_id', objetivo) : upd.eq('id', 1));
        if (res && res.error) throw res.error;
        return true;
    } catch (e) {
        console.warn('No se pudo persistir el logo en parametros_config:', e);
        return false;
    }
}

// Registra la empresa en public.empresas cuando el despliegue venÃ­a en modo
// empresa única (sin fila/id). Devuelve el id real de la empresa.
async function registrarOActualizarEmpresaPorRif(rifBusqueda, nombre, rif, logo) {
    if (esModoDemo() || !apiClient || !appState.esquemaOk) return null;
    try {
        const busq = await apiClient.from('empresas').select('id').eq('rif', rifBusqueda || rif).maybeSingle();
        const existente = busq && busq.data ? busq.data.id : null;
        if (existente) {
            await actualizarEmpresaEnDb(existente, nombre, rif, logo);
            return existente;
        }
    } catch (e) {
        console.warn('No se pudo buscar la empresa por RIF:', e);
    }
    try {
        return await guardarEmpresaEnDb(nombre, rif, logo);
    } catch (e) {
        console.warn('No se pudo registrar la empresa en public.empresas:', e);
        return null;
    }
}

async function guardarEdicionEmpresa() {
    if (appState.usuarioActual?.rol !== 'master') {
        return showToast('SÃ³lo el usuario Master puede editar empresas', 'error');
    }
    const idModal = Number(gId('editar-empresa-id')?.value || 0) || null;
    const rif = (gId('editar-empresa-rif')?.value || '').trim().toUpperCase();
    const nombre = (gId('editar-empresa-nombre')?.value || '').trim();
    if (!rif || !nombre) return showToast('Indique RIF y razÃ³n social', 'error');

    const rifOriginal = String(gId('editar-empresa-rif')?.dataset.original || '').trim().toUpperCase();
    const rifActivo = String(appState.parametros?.rif_empresa || '').trim().toUpperCase();
    const empresas = Array.isArray(appState.empresas) ? appState.empresas : (appState.empresas = []);

    // Localizar SIEMPRE la misma entrada: por id, por RIF original del formulario o por RIF activo.
    // AsÃ­ se evita crear una segunda empresa al editar el nombre/RIF.
    let indice = -1;
    if (idModal) indice = empresas.findIndex(e => e && e.id != null && Number(e.id) === Number(idModal));
    if (indice < 0 && rifOriginal) indice = empresas.findIndex(e => e && String(e.rif || '').toUpperCase() === rifOriginal);
    if (indice < 0 && rifActivo) indice = empresas.findIndex(e => e && String(e.rif || '').toUpperCase() === rifActivo);
    const entrada = indice >= 0 ? empresas[indice] : null;
    const id = idModal || (entrada && entrada.id != null ? Number(entrada.id) : null) || null;

    // Duplicado: sÃ³lo cuenta otra empresa distinta de la que se estÃ¡ editando.
    const duplicada = empresas.find((e, i) => {
        if (!e || !e.rif || i === indice) return false;
        return String(e.rif || '').toUpperCase() === rif;
    });
    if (duplicada) return showToast('Ese RIF ya pertenece a otra empresa registrada', 'error');

    let logoEditar = undefined;
    const inputEditarLogo = gId('editar-empresa-logo');
    if (inputEditarLogo && inputEditarLogo.files && inputEditarLogo.files[0]) {
        logoEditar = await new Promise((res) => {
            const r = new FileReader();
            r.onload = () => res(String(r.result || ''));
            r.onerror = () => res('');
            r.readAsDataURL(inputEditarLogo.files[0]);
        });
    }

    let idFinal = id;
    let logoPersistido = false;
    let parametrosOk = false;
    if (!esModoDemo() && appState.esquemaOk && apiClient) {
        mostrarCargando('Guardando cambios de la empresa...');
        try {
            if (idFinal) {
                const r = await actualizarEmpresaEnDb(idFinal, nombre, rif, logoEditar);
                logoPersistido = !!(r && r.logoGuardado);
            } else {
                // Empresa en modo "base por defecto" (sin fila en public.empresas):
                // se registra/actualiza por RIF para que los datos persistan.
                idFinal = await registrarOActualizarEmpresaPorRif(rifOriginal || rif, nombre, rif, logoEditar);
                logoPersistido = !!idFinal && logoEditar !== undefined;
            }
        } catch (e) {
            console.warn('Error actualizando empresa:', e);
            ocultarCargando();
            return showToast('No se pudo actualizar la empresa: ' + (e.message || e), 'error');
        } finally {
            ocultarCargando();
        }
    }

    // Si la tabla/columna de empresas no pudo guardar el logo, respaldo en parametros_config.
    if (!logoPersistido && logoEditar !== undefined && !esModoDemo() && appState.esquemaOk && apiClient) {
        logoPersistido = await persistirLogoEmpresaFallback(rif, logoEditar, idFinal || id);
    }

    // Actualizar la MISMA entrada local (nunca duplicarla).
    const entradaFinal = entrada || { id: idFinal, nombre, rif, activo: true, logo: null };
    if (idFinal) entradaFinal.id = idFinal;
    entradaFinal.nombre = nombre;
    entradaFinal.rif = rif;
    entradaFinal.activo = true;
    if (logoEditar !== undefined) entradaFinal.logo = logoEditar;
    if (indice >= 0) empresas[indice] = entradaFinal;
    else if (!empresas.some(e => e && String(e.rif || '').toUpperCase() === rif)) empresas.push(entradaFinal);

    // La edición desde Parámetros es de la empresa activa: reflejar nombre/RIF/logo en la vista.
    const esActiva = !!entradaFinal && (
        !idModal ||
        String(entradaFinal.rif || '').toUpperCase() === rifActivo ||
        String(rifOriginal || '').toUpperCase() === rifActivo ||
        (appState.empresaActivaId && Number(entradaFinal.id) === Number(appState.empresaActivaId))
    );
    if (esActiva) {
        appState.parametros.nombre_empresa = nombre;
        appState.parametros.rif_empresa = rif;
        appState.empresaActiva = rif;
        appState.empresaActivaId = idFinal || appState.empresaActivaId || null;
        lsSet('nomina_parametros', JSON.stringify(appState.parametros));
        lsSet('nomina_empresa_activa', rif);
        if (!esModoDemo() && appState.esquemaOk && apiClient) {
            try {
                const upd = apiClient.from('parametros_config').update({
                    nombre_empresa: nombre,
                    rif_empresa: rif
                });
                const updRes = await (appState.empresaActivaId ? upd.eq('empresa_id', appState.empresaActivaId) : upd.eq('id', 1));
                parametrosOk = !(updRes && updRes.error);
                if (!parametrosOk) console.warn('parametros_config no actualizÃ³:', updRes && updRes.error);
            } catch (e) { console.warn('No se pudo sincronizar parametros_config:', e); }
        }
    }

    // Refrescar cabecera/selector y logo en menÃº, login e inicio.
    if (typeof cargarEmpresasDesdeDb === 'function' && !esModoDemo() && appState.esquemaOk) {
        try { await cargarEmpresasDesdeDb(); } catch (e) {}
    }
    lsSet('nomina_empresas', JSON.stringify(appState.empresas));
    renderSelectorEmpresas();
    aplicarParametrosEnVista();
    if (typeof renderLogoEmpresa === 'function') renderLogoEmpresa();
    closeModal('modal-editar-empresa');

    if (!esModoDemo() && appState.esquemaOk && !idFinal && !logoPersistido && !parametrosOk) {
        showToast(`Empresa actualizada en pantalla: ${nombre}. No se pudo guardar en la base de datos (revise RLS/SQL).`, 'error');
    } else {
        showToast(`Empresa actualizada: ${nombre} (${rif})`);
    }
}

function elegirEmpresa(rif) {
    if (gId('modal-selector-empresa')) closeModal('modal-selector-empresa');
    if (rif && typeof cambiarEmpresaActiva === 'function') cambiarEmpresaActiva(rif);
}

async function crearNuevaEmpresa() {
    if (appState.usuarioActual?.rol !== 'master') {
        return showToast('SÃ³lo el usuario Master puede crear empresas', 'error');
    }
    const rif = (gId('nueva-empresa-rif')?.value || '').trim().toUpperCase();
    const nombre = (gId('nueva-empresa-nombre')?.value || '').trim();
    if (!rif || !nombre) return showToast('Indique RIF y razÃ³n social de la nueva empresa', 'error');

    const existente = (appState.empresas || []).find(e => String(e.rif).toUpperCase() === rif);
    if (existente && !confirm(`La empresa ${existente.nombre} ya existe. Â¿Desea activarla?`)) return;
    if (existente) {
        closeModal('modal-nueva-empresa');
        return cambiarEmpresaActiva(rif);
    }

    // Grabar en public.empresas para que la empresa exista en TODOS los equipos, no sÃ³lo aquÃ­.
    let logo = null;
    const inputLogo = gId('nueva-empresa-logo');
    if (inputLogo && inputLogo.files && inputLogo.files[0]) {
        logo = await new Promise((res) => {
            const r = new FileReader();
            r.onload = () => res(String(r.result || ''));
            r.onerror = () => res('');
            r.readAsDataURL(inputLogo.files[0]);
        });
    }
    let nuevoId = null;
    if (!esModoDemo() && appState.esquemaOk) {
        mostrarCargando('Registrando la nueva empresa...');
        try {
            nuevoId = await guardarEmpresaEnDb(nombre, rif, logo);
            if (!nuevoId) throw new Error('La BD no devolviÃ³ el id de la empresa');
            // Desde ahora el despliegue opera en modo multiempresa.
            appState.multiempresaActivo = true;
        } catch (e) {
            console.warn('Error creando empresa en BD:', e);
            ocultarCargando();
            return showToast('No se pudo escribir en public.empresas. Verifique la configuración de la base de datos y vuelva a intentar.', 'error');
        } finally {
            ocultarCargando();
        }
    }

    // Nueva empresa: solo RIF + razÃ³n social + logo. El resto se completa luego en esta misma pestaÃ±a.
    appState.parametros = {
        ...appState.parametros,
        nombre_empresa: nombre,
        rif_empresa: rif,
        dias_utilidades: 30,
        valor_ut: appState.parametros.valor_ut || 43.00,
        riesgo_ivss: 9,
        aplica_lpp: true
    };
    const entradaNueva = { id: nuevoId, rif, nombre, activo: true, logo: logo || null, parametros: JSON.parse(JSON.stringify(appState.parametros)) };
    const idx = (appState.empresas || []).findIndex(e => String(e.rif).toUpperCase() === rif);
    if (idx >= 0) appState.empresas[idx] = { ...appState.empresas[idx], ...entradaNueva };
    else appState.empresas.push(entradaNueva);
    appState.empresaActiva = rif;
    appState.empresaActivaId = nuevoId;

    // Empresa reciÃ©n creada: estado en blanco. TambiÃ©n se limpian las cachés del navegador
    // para que no reaparezcan empleados/nÃ³minas de la empresa anterior al recargar.
    appState.empresaRecienCreada = true;
    lsSet('nomina_empresa_recien_creada', rif);
    limpiarCachesNegocio();
    if (typeof limpiarEstadoNegocio === 'function') limpiarEstadoNegocio();
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof renderDepartamentos === 'function') renderDepartamentos();
    if (typeof renderCargos === 'function') renderCargos();
    if (typeof renderEmpleados === 'function') renderEmpleados();
    if (typeof renderSelectorEmpresas === 'function') renderSelectorEmpresas();

    guardarEmpresaActivaEnRegistro();
    lsSet('nomina_parametros', JSON.stringify(appState.parametros));
    aplicarParametrosEnVista();
    closeModal('modal-nueva-empresa');
    if (!esModoDemo()) await guardarParametrosGenerales();
    showToast(`Empresa ${nombre} activa. Puede cargar sus datos desde cero.`);
}

async function cambiarEmpresaActiva(rif) {
    const entrada = (appState.empresas || []).find(e => String(e.rif).toUpperCase() === String(rif).toUpperCase());
    if (!entrada) return showToast('Empresa no encontrada en el registro', 'error');

    // En multiempresa sÃ³lo se pueden activar empresas registradas en la base de datos.
    if (appState.multiempresaActivo && !entrada.id) {
        appState.empresas = (appState.empresas || []).filter(e => String(e.rif).toUpperCase() !== String(rif).toUpperCase());
        lsSet('nomina_empresas', JSON.stringify(appState.empresas));
        return showToast('Esa empresa no estÃ¡ registrada en la base de datos y se quitÃ³ del selector local.', 'error');
    }

    // Si se activa una empresa reciÃ©n creada, mantener estado en blanco; si es una empresa registrada, cargar sus datos.
    const esEmpresaNueva = (lsGet('nomina_empresa_recien_creada') || '') === String(rif || '').toUpperCase();
    appState.empresaRecienCreada = esEmpresaNueva;
    if (!esEmpresaNueva) lsRemove('nomina_empresa_recien_creada');
    // Siempre limpiar memoria y cachés para no mezclar datos de la empresa anterior.
    limpiarCachesNegocio();
    limpiarEstadoNegocio();
    appState.parametros = {
        ...appState.parametros,
        ...(entrada.parametros || {}),
        rif_empresa: entrada.rif,
        nombre_empresa: entrada.nombre || entrada.parametros?.nombre_empresa || entrada.rif
    };
    appState.empresaActiva = entrada.rif;
    appState.empresaActivaId = entrada.id || null;
    lsSet('nomina_parametros', JSON.stringify(appState.parametros));
    lsSet('nomina_empresa_activa', entrada.rif);
    if (typeof actualizarClienteApi === 'function') actualizarClienteApi();
    if (typeof renderLogoEmpresa === 'function') renderLogoEmpresa();
    aplicarParametrosEnVista();
    showToast(`Empresa activa: ${appState.parametros.nombre_empresa}`);
    if (typeof fetchAllData === 'function' && !esEmpresaNueva) {
        mostrarCargando(`Cargando datos de ${appState.parametros.nombre_empresa}...`);
        try {
            await fetchAllData();
        } catch (e) {
            console.warn('Error cargando datos de la empresa:', e);
            showToast('No se pudieron cargar los datos de la empresa seleccionada', 'error');
        } finally {
            ocultarCargando();
        }
        if (typeof renderLogoEmpresa === 'function') renderLogoEmpresa();
    }
}

function establecerEstadoConexion(estado, detalle) {
    appState.estadoConexion = estado || 'sinverificar';
    const mapa = {
        conectado:    { color: 'bg-emerald-500', text: 'Conectado a Cloudflare D1',           cls: 'text-emerald-400' },
        comprobando:  { color: 'bg-amber-500',   text: 'Comprobando conexiÃ³n...',        cls: 'text-amber-400' },
        cache:        { color: 'bg-sky-500',     text: 'Sin conexiÃ³n (caché local)',     cls: 'text-sky-400' },
        desconectado: { color: 'bg-rose-500',    text: 'Desconectado',                   cls: 'text-rose-400' },
        sinverificar: { color: 'bg-slate-600',   text: 'Sin verificar',                  cls: 'text-slate-400' },
        demo:         { color: 'bg-violet-500',  text: 'Modo Demo (datos en este equipo)', cls: 'text-violet-400' }
    };
    const m = mapa[appState.estadoConexion] || mapa.sinverificar;
    const dot = gId('db-status-dot');
    const txt = gId('db-status');
    const txtParam = gId('db-status-param');
    if (dot) dot.className = 'w-2 h-2 rounded-full ' + m.color;
    if (txt) { txt.innerText = detalle || m.text; txt.className = 'text-[11px] font-semibold ' + m.cls; }
    if (txtParam) { txtParam.innerText = detalle || m.text; txtParam.className = 'font-bold ' + m.cls; }
}

async function verificarConexionInicial() {
    const esCloudflare = (typeof window !== 'undefined' && typeof window.createApiShim === 'function' && !(typeof DEFAULT_SUPABASE_URL !== 'undefined' && DEFAULT_SUPABASE_URL && /^https?:\/\//i.test(DEFAULT_SUPABASE_URL)));
    if (esCloudflare) {
        appState.modoDatos = 'db';
        appState.esquemaOk = true;
        establecerEstadoConexion('conectado', 'Conectado a Cloudflare D1');
        actualizarClienteApi();
        aplicarParametrosEnVista();
        if (typeof renderDashboard === 'function') renderDashboard();
        return;
    }
    if (esModoDemo()) {
        establecerEstadoConexion('demo', 'Modo Demo (datos en este equipo)');
        actualizarClienteApi();
        aplicarParametrosEnVista();
        if (typeof renderDashboard === 'function') renderDashboard();
        return;
    }

    const creds = _obtenerCredencialesDb();
    if (!creds.url || !creds.key) {
        appState.modoDatos = 'demo';
        establecerEstadoConexion('demo', 'Modo Demo (datos en este equipo)');
        actualizarClienteApi();
        aplicarParametrosEnVista();
        return;
    }

    establecerEstadoConexion('comprobando');
    let ok = false;
    try {
        const resp = await fetch(`${creds.url}/rest/v1/parametros_config?select=id&limit=1`, {
            headers: { apikey: creds.key, Authorization: `Bearer ${creds.key}` }
        });
        // 200 ok, 404 table not found (DB reachable but schema missing), 401/403 auth issues
        ok = resp.status === 200 || resp.status === 206 || resp.status === 404 || resp.status === 400;
        // But 401/403 means bad creds; treat as not ok
        if (resp.status === 401 || resp.status === 403) ok = false;
        // 404 means endpoint/table missing but server reachable - connection OK for our purposes
        if (resp.status === 404) ok = true;
    } catch (e) {
        ok = false;
    }

    if (!ok) {
        limpiarEstadoNegocio();
        establecerEstadoConexion('desconectado');
        aplicarParametrosEnVista();
        if (typeof renderDashboard === 'function') renderDashboard();
        return;
    }

    // ConexiÃ³n alcanzable: verificar esquema
    actualizarClienteApi();
    const verif = (typeof verificarEsquemaDb === 'function') ? await verificarEsquemaDb() : { ok: true, faltantes: [], errores: [] };
    appState.esquemaOk = !!verif.ok;
    appState.esquemaFaltantes = verif.faltantes || [];

    if (!verif.ok) {
        const faltantes = verif.faltantes || [];
        const tablasFaltantes = faltantes.filter(f => String(f).startsWith('Tabla faltante:')).map(f => String(f).replace('Tabla faltante: ','').trim());
        const core = ['parametros_config','usuarios','empleados','departamentos','cargos'];
        const bloqueante = tablasFaltantes.some(t => core.includes(t));
        appState.modoDatos = 'db';
        actualizarEstadoEsquemaUI(verif);

        if (!bloqueante) {
            // Tablas nÃºcleo presentes: permitir operar con advertencias
            lsSet('nomina_modo_datos', 'db');
            establecerEstadoConexion('conectado', 'Conectado (esquema con advertencias)');
            if (typeof fetchAllData === 'function') {
                try {
                    await fetchAllData();
                    if (typeof cargarRolesPermisos === 'function') cargarRolesPermisos().catch(console.warn);
                } catch (e) {
                    console.warn('Error cargando datos:', e);
                }
            }
            aplicarParametrosEnVista();
            if (typeof renderDashboard === 'function') renderDashboard();
            return;
        }

        // Esquema crÃ­tico faltante (base nueva): requerir creaciÃ³n/actualizaciÃ³n antes de operar con datos
        establecerEstadoConexion('conectado', 'Conectado (esquema pendiente)');
        limpiarEstadoNegocio();
        aplicarParametrosEnVista();
        if (typeof renderDashboard === 'function') renderDashboard();
        return;
    }

    // Esquema OK: modo DB completo
    appState.modoDatos = 'db';
    lsSet('nomina_modo_datos', 'db');
    limpiarDatosDemoLocal();
    establecerEstadoConexion('conectado', creds.url === DEFAULT_SUPABASE_URL ? 'Conectado (base por defecto)' : 'Conectado a Cloudflare D1');

    if (typeof fetchAllData === 'function') {
        try {
            await fetchAllData();
            if (typeof cargarRolesPermisos === 'function') cargarRolesPermisos().catch(console.warn);
        } catch (e) {
            console.warn('Error cargando datos:', e);
        }
    }
    aplicarParametrosEnVista();
    actualizarEstadoEsquemaUI({ ok: true, faltantes: [], errores: [] });
    if (typeof renderDashboard === 'function') renderDashboard();
}

async function probarConexionDB() {
    const esCloudflare = (typeof window !== 'undefined' && typeof window.createApiShim === 'function' && !(typeof DEFAULT_SUPABASE_URL !== 'undefined' && DEFAULT_SUPABASE_URL && /^https?:\/\//i.test(DEFAULT_SUPABASE_URL)));
    if (esCloudflare) {
        appState.modoDatos = 'db';
        appState.esquemaOk = true;
        establecerEstadoConexion('conectado', 'Conectado a Cloudflare D1');
        if (typeof showToast === 'function') showToast('Conectado a Cloudflare D1/R2');
        return;
    }

    const urlInput = (gId('param-db-url')?.value || '').trim();
    const keyInput = (gId('param-db-key')?.value || '').trim();

    // Si el usuario borra credenciales y no hay defaults, volver a modo demo
    if (!urlInput && !keyInput && !DEFAULT_SUPABASE_URL) {
        appState.parametros = {
            ...appState.parametros,
            nombre_empresa: 'DEMOSTRATIVA',
            rif_empresa: 'J-00000000-0',
            supabase_url: '',
            supabase_anon_key: ''
        };
        appState.empresas = [];
        appState.empresaActiva = null;
        appState.usuarios = [...USUARIOS_DEFAULT];
        appState.modoDatos = 'demo';
        appState.esquemaOk = false;
        appState.esquemaFaltantes = [];
        lsSet('nomina_parametros', JSON.stringify(appState.parametros));
        lsSet('nomina_modo_datos', 'demo');
        actualizarClienteApi();
        limpiarEstadoNegocio();
        establecerEstadoConexion('demo', 'Modo Demo (empresa demostrativa, sin datos)');
        aplicarParametrosEnVista();
        if (typeof renderDashboard === 'function') renderDashboard();
        return showToast('Modo demo activado (empresa demostrativa, sin datos)');
    }

    const url = (urlInput || DEFAULT_SUPABASE_URL || '').replace(/\/+$/, '');
    const key = keyInput || DEFAULT_SUPABASE_ANON_KEY || '';

    if (!/^https?:\/\//i.test(url)) {
        establecerEstadoConexion('desconectado');
        return showToast('URL de base de datos invÃ¡lida', 'error');
    }
    if (!key) {
        establecerEstadoConexion('desconectado');
        return showToast('Debe indicar la clave anÃ³nima (anon key)', 'error');
    }

    establecerEstadoConexion('comprobando');
    let reachable = false;
    try {
        // ValidaciÃ³n ligera: consultar endpoint REST (parametros_config) para confirmar URL + anon key.
        // 200/206/400/404 => servidor alcanzable y credenciales aceptadas (404 puede indicar esquema faltante).
        // 401/403 => credenciales invÃ¡lidas.
        const resp = await fetch(`${url}/rest/v1/parametros_config?select=id&limit=1`, {
            headers: { apikey: key, Authorization: `Bearer ${key}` }
        });
        if (resp.status === 401 || resp.status === 403) {
            reachable = false;
            showToast(`Credenciales rechazadas (HTTP ${resp.status}). Verifique URL y anon key.`, 'error');
        } else if (resp.ok || resp.status === 400 || resp.status === 404 || resp.status === 406) {
            reachable = true;
        } else {
            reachable = false;
            showToast(`No se pudo validar la conexiÃ³n (HTTP ${resp.status}). Verifique URL y anon key.`, 'error');
        }
    } catch (e) {
        reachable = false;
        showToast('No se pudo conectar con la base de datos. Verifique la conexiÃ³n.', 'error');
    }

    if (!reachable) {
        limpiarEstadoNegocio();
        establecerEstadoConexion('desconectado');
        aplicarParametrosEnVista();
        if (typeof renderDashboard === 'function') renderDashboard();
        return;
    }

    // Guardar credenciales configuradas y pasar a verificaciÃ³n de esquema
    appState.parametros.supabase_url = urlInput || (DEFAULT_SUPABASE_URL ? '' : url);
    appState.parametros.supabase_anon_key = keyInput || (DEFAULT_SUPABASE_ANON_KEY ? '' : key);
    // Si usaron defaults implÃ­citos, mantener campos claros pero usar defaults; si ingresaron, guardar
    if (urlInput) appState.parametros.supabase_url = urlInput.replace(/\/+$/, '');
    if (keyInput) appState.parametros.supabase_anon_key = keyInput;
    lsSet('nomina_parametros', JSON.stringify(appState.parametros));
    appState.modoDatos = 'db';
    actualizarClienteApi();

    establecerEstadoConexion('conectado', 'Conectado. Verificando esquema de base de datos...');
    showToast('ConexiÃ³n verificada. Revisando tablas y campos...');

    const verif = (typeof verificarEsquemaDb === 'function') ? await verificarEsquemaDb() : { ok: true, faltantes: [], errores: [] };
    appState.esquemaOk = !!verif.ok;
    appState.esquemaFaltantes = verif.faltantes || [];
    actualizarEstadoEsquemaUI(verif);

    if (!verif.ok) {
        const faltantes = verif.faltantes || [];
        const tablasFaltantes = faltantes.filter(f => String(f).startsWith('Tabla faltante:')).map(f => String(f).replace('Tabla faltante: ','').trim());
        const core = ['parametros_config','usuarios','empleados','departamentos','cargos'];
        const bloqueante = tablasFaltantes.some(t => core.includes(t));
        appState.modoDatos = 'db';
        actualizarEstadoEsquemaUI(verif);
        if (bloqueante) {
            establecerEstadoConexion('conectado', 'Conectado (esquema pendiente de creaciÃ³n/actualizaciÃ³n)');
            limpiarEstadoNegocio();
            aplicarParametrosEnVista();
            if (typeof renderDashboard === 'function') renderDashboard();
            showToast('ConexiÃ³n OK, pero faltan tablas esenciales. Genere y ejecute el SQL de esquema.', 'error');
            return;
        }
        lsSet('nomina_modo_datos', 'db');
        establecerEstadoConexion('conectado', 'Conectado (esquema con advertencias)');
        if (typeof fetchAllData === 'function') {
            try {
                await fetchAllData();
                if (typeof cargarRolesPermisos === 'function') cargarRolesPermisos().catch(console.warn);
                aplicarParametrosEnVista();
                showToast('Conectado. Esquema con advertencias: puede completar tablas/campos desde "Verificar esquema".');
            } catch (e) {
                console.warn(e);
                showToast('Conectado, pero no se pudieron cargar todos los datos', 'error');
            }
        }
        return;
    }

    // Esquema listo: activar modo DB y quitar datos demo locales
    lsSet('nomina_modo_datos', 'db');
    limpiarDatosDemoLocal();
    establecerEstadoConexion('conectado', 'Conectado a Cloudflare D1');
    if (typeof fetchAllData === 'function') {
        try {
            await fetchAllData();
            if (typeof cargarRolesPermisos === 'function') cargarRolesPermisos().catch(console.warn);
            aplicarParametrosEnVista();
            showToast('Base de datos lista. Datos cargados desde Cloudflare D1.');
        } catch (e) {
            console.warn(e);
            showToast('Conectado, pero no se pudieron cargar todos los datos', 'error');
        }
    }
}

function limpiarDatosDemoLocal() {
    try {
        const prefix = storageKey('');
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
        for (const k of keys) {
            if (!k || !k.startsWith(prefix)) continue;
            // conservar configuración de conexiÃ³n y modo
            if (k === storageKey('nomina_parametros')) continue;
            if (k === storageKey('nomina_modo_datos')) continue;
            // eliminar datos demo (tablas demo y cachés de negocio)
            if (k.indexOf('demo_db__') !== -1) { localStorage.removeItem(k); continue; }
            // eliminar cachés de negocio antiguas; mantener solo lo esencial de config
            const keep = ['nomina_parametros','nomina_modo_datos'];
            const isKeep = keep.some(x => k === storageKey(x));
            if (!isKeep && k.startsWith(storageKey('nomina_'))) {
                localStorage.removeItem(k);
            }
        }
    } catch (e) {}
}

function actualizarEstadoEsquemaUI(verif) {
    const el = gId('db-schema-status');
    const btn = gId('btn-crear-esquema');
    const falt = (verif && verif.faltantes) ? verif.faltantes : [];
    const errs = (verif && verif.errores) ? verif.errores : [];
    if (el) {
        if (verif && verif.ok) {
            el.innerHTML = `<span class="text-emerald-400 font-semibold"><i class="fa-solid fa-circle-check mr-1"></i> Esquema completo y listo.</span>`;
        } else {
            const items = falt.slice(0, 8).map(x => `<li>${x}</li>`).join('');
            const more = falt.length > 8 ? `<li>... y ${falt.length - 8} mÃ¡s</li>` : '';
            const errItems = errs.slice(0,3).map(x => `<li class="text-amber-400">${x}</li>`).join('');
            el.innerHTML = `<div class="text-rose-400 font-semibold mb-1"><i class="fa-solid fa-triangle-exclamation mr-1"></i> Esquema incompleto o faltante</div>
                <ul class="list-disc ml-4 text-[11px] text-slate-300 space-y-0.5">${items}${more}${errItems}</ul>
                <p class="text-[11px] text-slate-400 mt-2">Genere el SQL y ejecÃºtelo en la base de datos (SQL Editor), luego verifique nuevamente. El sistema trabajarÃ¡ con la base de datos cuando el esquema estÃ© completo.</p>`;
        }
    }
    if (btn) {
        if (verif && verif.ok) {
            btn.disabled = true;
            btn.classList.add('opacity-50', 'cursor-not-allowed');
            btn.innerHTML = '<i class="fa-solid fa-check"></i><span>Esquema listo</span>';
        } else if (esConexionActiva() && appState.modoDatos === 'db') {
            btn.disabled = false;
            btn.classList.remove('opacity-50', 'cursor-not-allowed');
            btn.innerHTML = '<i class="fa-solid fa-database"></i><span>Generar SQL de tablas</span>';
        }
    }
}

async function verificarEsquemaUI() {
    if (esModoDemo()) return showToast('La base de datos estÃ¡ gestionada por Cloudflare D1', 'error');
    establecerEstadoConexion('comprobando', 'Verificando esquema...');
    const verif = (typeof verificarEsquemaDb === 'function') ? await verificarEsquemaDb() : { ok: false, faltantes: ['Verificador no disponible'], errores: [] };
    appState.esquemaOk = !!verif.ok;
    appState.esquemaFaltantes = verif.faltantes || [];
    actualizarEstadoEsquemaUI(verif);

    if (verif.ok) {
        establecerEstadoConexion('conectado', 'Conectado a Cloudflare D1');
        lsSet('nomina_modo_datos', 'db');
        limpiarDatosDemoLocal();
        if (typeof fetchAllData === 'function') await fetchAllData();
        aplicarParametrosEnVista();
        showToast('Esquema verificado correctamente. Sistema listo para usar la base de datos.');
        return;
    }

    const faltantes = verif.faltantes || [];
    const tablasFaltantes = faltantes.filter(f => String(f).startsWith('Tabla faltante:')).map(f => String(f).replace('Tabla faltante: ','').trim());
    const core = ['parametros_config','usuarios','empleados','departamentos','cargos'];
    const bloqueante = tablasFaltantes.some(t => core.includes(t));
    if (!bloqueante) {
        lsSet('nomina_modo_datos', 'db');
        establecerEstadoConexion('conectado', 'Conectado (esquema con advertencias)');
        if (typeof fetchAllData === 'function') {
            try { await fetchAllData(); } catch (e) { console.warn(e); }
        }
        aplicarParametrosEnVista();
        showToast('Conectado con advertencias de esquema. Puede generar el SQL para completar tablas/campos faltantes.');
        return;
    }

    establecerEstadoConexion('conectado', 'Conectado (esquema pendiente)');
    limpiarEstadoNegocio();
    aplicarParametrosEnVista();
    showToast('Faltan tablas esenciales. Genere y ejecute el SQL en la base de datos, luego verifique nuevamente.', 'error');
}

function abrirModalEsquemaSql() {
    const sql = (typeof generarSqlEsquemaCompleto === 'function') ? generarSqlEsquemaCompleto() : '-- No disponible';
    let modal = gId('modal-esquema-sql');
    if (!modal) {
        // crear modal dinÃ¡micamente si no existe
        modal = document.createElement('div');
        modal.id = 'modal-esquema-sql';
        modal.className = 'fixed inset-0 bg-slate-950/85 backdrop-blur-sm hidden items-center justify-center p-4 z-50';
        modal.innerHTML = `<div class="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl">
          <div class="flex justify-between items-center p-4 border-b border-slate-800"><h3 class="text-base font-bold text-white"><i class="fa-solid fa-database text-sky-400 mr-2"></i>SQL de creaciÃ³n/actualizaciÃ³n de tablas</h3><button onclick="closeModal('modal-esquema-sql')" class="text-slate-400 hover:text-white p-1"><i class="fa-solid fa-xmark text-lg"></i></button></div>
          <div class="p-4 overflow-auto flex-1"><p class="text-[11px] text-slate-400 mb-2">Copie este script y ejecÃºtelo en la consola Cloudflare D1. Luego pulse "Verificar esquema".</p><textarea id="esquema-sql-text" readonly class="w-full h-[50vh] bg-slate-950 border border-slate-800 rounded-lg p-3 text-[11px] font-mono text-slate-200"></textarea></div>
          <div class="p-4 border-t border-slate-800 flex justify-end gap-2"><button onclick="copiarSqlEsquema()" class="bg-sky-600 hover:bg-sky-500 text-white text-xs px-4 py-2 rounded-lg font-bold"><i class="fa-solid fa-copy mr-1"></i>Copiar SQL</button><button onclick="closeModal('modal-esquema-sql')" class="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs px-4 py-2 rounded-lg font-bold">Cerrar</button></div>
        </div>`;
        document.body.appendChild(modal);
    }
    const ta = gId('esquema-sql-text');
    if (ta) ta.value = sql;
    openModal('modal-esquema-sql');
}

function copiarSqlEsquema() {
    const ta = gId('esquema-sql-text');
    if (!ta) return;
    const txt = ta.value || '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => showToast('SQL copiado al portapapeles')).catch(() => { ta.select(); document.execCommand('copy'); showToast('SQL copiado'); });
    } else {
        ta.select(); document.execCommand('copy'); showToast('SQL copiado');
    }
}

function abrirModalEsquemaSqlMulti() {
    const sql = (typeof generarSqlMultiEmpresa === 'function') ? generarSqlMultiEmpresa() : '-- No disponible';
    let modal = gId('modal-esquema-sql-multi');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-esquema-sql-multi';
        modal.className = 'fixed inset-0 bg-slate-950/85 backdrop-blur-sm hidden items-center justify-center p-4 z-50';
        modal.innerHTML = `<div class="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl">
          <div class="flex justify-between items-center p-4 border-b border-slate-800"><h3 class="text-base font-bold text-white"><i class="fa-solid fa-layer-group text-indigo-400 mr-2"></i>SQL Multiempresa: varias empresas en la misma base</h3><button onclick="closeModal('modal-esquema-sql-multi')" class="text-slate-400 hover:text-white p-1"><i class="fa-solid fa-xmark text-lg"></i></button></div>
          <div class="p-4 overflow-auto flex-1"><p class="text-[11px] text-slate-400 mb-2">Script para habilitar el uso multiempresa con <code>empresa_id</code> en la misma base de datos (misma base Cloudflare D1). Copie y ejecÃºtelo en la consola Cloudflare D1, luego use "Verificar esquema". Si al crear empresas sigue saliendo el aviso de RLS, ejecute también el archivo <code>SQL-FIX-EMPRESAS.sql</code> incluido en la entrega.</p><textarea id="esquema-sql-multi-text" readonly class="w-full h-[55vh] bg-slate-950 border border-slate-800 rounded-lg p-3 text-[11px] font-mono text-slate-200"></textarea></div>
          <div class="p-4 border-t border-slate-800 flex justify-end gap-2"><button onclick="copiarSqlMulti()" class="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2 rounded-lg"><i class="fa-solid fa-copy mr-1"></i>Copiar SQL</button><button onclick="closeModal('modal-esquema-sql-multi')" class="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-4 py-2 rounded-lg">Cerrar</button></div>
        </div>`;
        document.body.appendChild(modal);
    }
    const ta = gId('esquema-sql-multi-text');
    if (ta) ta.value = sql;
    openModal('modal-esquema-sql-multi');
}

function copiarSqlMulti() {
    const ta = gId('esquema-sql-multi-text');
    if (!ta) return;
    const txt = ta.value || '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => showToast('SQL multiempresa copiado al portapapeles')).catch(() => { ta.select(); document.execCommand('copy'); showToast('SQL multiempresa copiado'); });
    } else {
        ta.select(); document.execCommand('copy'); showToast('SQL multiempresa copiado');
    }
}

// ============================================================
// LICENCIA / BLOQUEO POR SUSCRIPCIÃ“N
// ============================================================

function verificarLicenciaBloqueo() {
    if (esModoDemo()) {
        appState.licenciaBloqueada = false;
        const ov = gId('license-block-overlay');
        if (ov) { ov.classList.add('hidden'); ov.classList.remove('flex'); }
        return false;
    }
    const p = appState.parametros || {};
    let bloqueada = false;
    let mensaje = String(p.licencia_mensaje || '').replace(/\s*por falta de pago\.?/ig, '').replace(/\s{2,}/g, ' ').trim();

    if (p.licencia_bloqueada === true || p.licencia_estado === 'bloqueada' || p.licencia_estado === 'suspendida') {
        bloqueada = true;
    }
    if (p.licencia_vencimiento) {
        try {
            const hoy = new Date(); hoy.setHours(0,0,0,0);
            const venc = new Date(p.licencia_vencimiento + 'T00:00:00');
            if (!isNaN(venc.getTime()) && venc < hoy) {
                bloqueada = true;
                if (!mensaje) mensaje = 'Servicio suspendido. Contacte al proveedor.';
            }
        } catch (e) {}
    }

    appState.licenciaBloqueada = bloqueada;
    appState.licenciaMensaje = (mensaje || 'Servicio suspendido. Contacte al proveedor.').replace(/\s*por falta de pago\.?/ig, '').replace(/\s{2,}/g, ' ').trim();
    const ov = gId('license-block-overlay');
    if (ov) {
        const msg = gId('license-block-message');
        if (msg) msg.innerText = appState.licenciaMensaje;
        if (bloqueada) { ov.classList.remove('hidden'); ov.classList.add('flex'); }
        else { ov.classList.add('hidden'); ov.classList.remove('flex'); }
    }
    return bloqueada;
}

// ============================================================
// DASHBOARD (KPIs) y POPULATE SELECTS
// ============================================================

function renderDashboard() {
    const act = appState.empleados.filter(e => e.activo);
    const tm = act.reduce((a, e) =>
        a + Number(e.sueldo) + Number(e.bono_alimentacion) + Number(e.otros_ingresos), 0);
    if (gId('kpi-total-nomina')) gId('kpi-total-nomina').innerText = `$${tm.toFixed(2)}`;
    if (gId('kpi-total-empleados')) gId('kpi-total-empleados').innerText = act.length;
    if (gId('kpi-total-deptos')) gId('kpi-total-deptos').innerText = appState.departamentos.length;
    if (gId('kpi-total-cargos')) gId('kpi-total-cargos').innerText = appState.cargos.length;
}

function populateSelects() {
    const opts = (arr) => '<option value="">-- Seleccionar --</option>' +
        arr.map(x => `<option value="${x.id}">${x.nombre}</option>`).join('');

    const empOpts = '<option value="">-- Seleccionar --</option>' +
        appState.empleados.filter(e => e.activo)
            .map(x => `<option value="${x.id}">${x.nombre}</option>`).join('');

    if (gId('emp-depto-select')) gId('emp-depto-select').innerHTML = opts(appState.departamentos);
    if (gId('emp-cargo-select')) gId('emp-cargo-select').innerHTML = opts(appState.cargos);

    if (gId('vac-emp-select') && gId('vac-emp-select').children.length <= 1) gId('vac-emp-select').innerHTML = empOpts;
    if (gId('ant-emp-select') && gId('ant-emp-select').children.length <= 1) gId('ant-emp-select').innerHTML = empOpts;
    if (gId('pres-emp-select') && gId('pres-emp-select').children.length <= 1) gId('pres-emp-select').innerHTML = empOpts;
    if (gId('hist-sal-emp-select') && gId('hist-sal-emp-select').children.length <= 1) gId('hist-sal-emp-select').innerHTML = empOpts;
}
