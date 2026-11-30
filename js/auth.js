/* ============================================================
   js/auth.js
   Login / logout / sesión / permisos por rol.
   Multi-tenant: cada usuario ingresa a un tenant (empresa) específico.
   Depende de: config.js (USUARIOS_DEFAULT), utils.js, state.js (appState).
   ============================================================ */

// --- Contexto del tenant activo (empresa) ---
function getTenantActivo() {
    let ses = {};
    try { ses = JSON.parse(sessionStorage.getItem('nomina_usuario_activo') || '{}'); } catch (e) { ses = {}; }
    const id = ses.tenantId || parseInt(localStorage.getItem('nomina_tenant_id') || '1') || 1;
    const nombre = ses.tenantNombre || localStorage.getItem('nomina_tenant_nombre') || appState.parametros?.nombre_empresa || 'BOCANADA CAFÉ / GRUPO PRALUM, C.A.';
    return { id, nombre };
}

function setTenantActivo(tenantId, nombre) {
    if (tenantId) localStorage.setItem('nomina_tenant_id', String(tenantId));
    if (nombre) localStorage.setItem('nomina_tenant_nombre', nombre);
    const t = getTenantActivo();
    try {
        const ses = JSON.parse(sessionStorage.getItem('nomina_usuario_activo') || '{}');
        ses.tenantId = t.id;
        ses.tenantNombre = t.nombre;
        sessionStorage.setItem('nomina_usuario_activo', JSON.stringify(ses));
    } catch (e) {}
    return t;
}

function verificarSesionInicial() {
    const ses = sessionStorage.getItem('nomina_usuario_activo');
    if (ses) {
        try {
            const u = JSON.parse(ses);
            appState.usuarioActual = u;
            const tenant = getTenantActivo();
            if (tenant && tenant.id) setTenantActivo(tenant.id, tenant.nombre);
            iniciarSistemaAutenticado();
            return;
        } catch (e) {}
    }
    gId('login-screen').classList.remove('hidden');
    gId('app-wrapper').classList.add('hidden');
    gId('app-wrapper').classList.remove('flex');
}

function ejecutarLogin(e) {
    e.preventDefault();
    const usr = gId('login-username').value.trim();
    const pass = gId('login-password').value;
    const errDiv = gId('login-error');

    const coincidencia = appState.usuarios.find(
        u => u.usuario.toLowerCase() === usr.toLowerCase() && String(u.clave) === String(pass)
    );

    if (!coincidencia) {
        errDiv.innerText = 'Usuario o contraseña incorrectos.';
        errDiv.classList.remove('hidden');
        return;
    }
    if (!coincidencia.activo) {
        errDiv.innerText = 'El usuario se encuentra inactivo. Contacte al Administrador.';
        errDiv.classList.remove('hidden');
        return;
    }

    errDiv.classList.add('hidden');
    appState.usuarioActual = coincidencia;
    const tenant = setTenantActivo(coincidencia.tenantId || 1, coincidencia.tenantNombre);
    const sesionSegura = {
        id: coincidencia.id,
        nombre: coincidencia.nombre,
        usuario: coincidencia.usuario,
        rol: coincidencia.rol,
        activo: coincidencia.activo,
        tenantId: tenant.id,
        tenantNombre: tenant.nombre
    };
    sessionStorage.setItem('nomina_usuario_activo', JSON.stringify(sesionSegura));

    showToast(`Bienvenido(a), ${coincidencia.nombre}`);
    iniciarSistemaAutenticado();
}

function cerrarSesion() {
    sessionStorage.removeItem('nomina_usuario_activo');
    localStorage.removeItem('nomina_tenant_id');
    localStorage.removeItem('nomina_tenant_nombre');
    appState.usuarioActual = null;
    gId('login-username').value = '';
    gId('login-password').value = '';
    gId('login-error').classList.add('hidden');
    gId('app-wrapper').classList.add('hidden');
    gId('app-wrapper').classList.remove('flex');
    gId('login-screen').classList.remove('hidden');
    showToast('Sesión cerrada correctamente');
}

function iniciarSistemaAutenticado() {
    gId('login-screen').classList.add('hidden');
    gId('app-wrapper').classList.remove('hidden');
    gId('app-wrapper').classList.remove('flex');
    aplicarPermisosSegunRol();
    if (typeof fetchTasaBCV === 'function') fetchTasaBCV();
    if (typeof fetchAllData === 'function') fetchAllData();
}

// --- Multi-tenant: cambiar de tenant (solo Master) ---
function cambiarTenant(tenantId) {
    if (appState.usuarioActual?.rol !== 'master') {
        return showToast('Solo el Administrador Master puede cambiar de tenant', 'error');
    }
    const t = setTenantActivo(tenantId, null);
    if (typeof aplicarParametrosEnVista === 'function') aplicarParametrosEnVista();
    if (typeof fetchAllData === 'function') fetchAllData();
    showToast(`Accediendo al tenant: ${t.nombre}`);
}

// --- Registro de un nuevo tenant (empresa) + su usuario admin ---
async function registrarTenant(datos) {
    const nombre = (datos?.nombre || '').trim();
    const rif = (datos?.rif || '').trim();
    const adminNombre = (datos?.adminNombre || '').trim();
    const adminUsuario = (datos?.adminUsuario || '').trim().toLowerCase();
    const adminClave = (datos?.adminClave || '').trim() || 'master123';

    if (!nombre || !adminUsuario) {
        return showToast('Completa los datos del tenant y del usuario administrador', 'error');
    }

    let tenantId = datos?.tenantId ? parseInt(datos.tenantId) : null;

    // 1) Crear el tenant (nueva base de datos independiente)
    if (!tenantId) {
        const rTenant = await safeQuery(
            supabaseClient.from('tenants').insert([{ nombre, rif: rif || 'J-00000000-0' }]).select(),
            'insert_tenant'
        );
        if (rTenant && rTenant.length > 0 && rTenant[0].id) tenantId = rTenant[0].id;
    }

    // 2) Crear el usuario Master del tenant
    const usuarioData = {
        nombre: adminNombre,
        usuario: adminUsuario,
        clave: adminClave,
        rol: 'master',
        activo: true
    };
    if (tenantId) usuarioData.tenantId = tenantId;
    await safeQuery(
        supabaseClient.from('usuarios').insert([usuarioData]).select(),
        'insert_tenant_admin'
    );

    const tFinal = setTenantActivo(tenantId || 1, nombre);
    showToast(`Tenant ${nombre} creado exitosamente`);
    return tFinal;
}

function aplicarPermisosSegunRol() {
    const usr = appState.usuarioActual;
    if (!usr) return;

    const isMaster = usr.rol === 'master';
    const isAdmin = usr.rol === 'administrador';
    const tienePoderOperativo = isMaster || isAdmin;

    if (gId('user-badge-name')) gId('user-badge-name').innerText = usr.nombre || usr.usuario;
    if (gId('user-badge-role')) {
        if (isMaster) {
            gId('user-badge-role').innerText = 'Master (Superadmin)';
            gId('user-badge-role').className = 'text-[10px] text-emerald-400 font-bold truncate';
        } else if (isAdmin) {
            gId('user-badge-role').innerText = 'Administrador (RRHH)';
            gId('user-badge-role').className = 'text-[10px] text-indigo-400 font-bold truncate';
        } else {
            gId('user-badge-role').innerText = 'Consulta (Auditor)';
            gId('user-badge-role').className = 'text-[10px] text-sky-400 font-semibold truncate';
        }
    }

    const modulosOperativos = [
        'dashboard', 'departamentos', 'cargos', 'empleados', 'salarios',
        'prestamos', 'nomina', 'vacaciones', 'utilidades', 'antiguedad',
        'liquidaciones', 'impuestos', 'usuarios', 'parametros'
    ];
    const modulosConsulta = [
        'historico', 'vacaciones-historico', 'utilidades-historico',
        'antiguedad-historico', 'liquidaciones-historico', 'impuestos'
    ];
    const separadores = [
        'sep-personal', 'sep-salarios', 'sep-nomina', 'sep-vacaciones',
        'sep-utilidades', 'sep-antiguedad', 'sep-liquidaciones',
        'sep-impuestos', 'sep-usuarios'
    ];

    if (tienePoderOperativo) {
        modulosOperativos.forEach(m => { const btn = gId(`nav-${m}`); if (btn) btn.classList.remove('hidden'); });
        modulosConsulta.forEach(m => { const btn = gId(`nav-${m}`); if (btn) btn.classList.remove('hidden'); });
        separadores.forEach(s => { const el = gId(s); if (el) el.classList.remove('hidden'); });
        if (typeof switchTab === 'function') switchTab('dashboard');
    } else {
        modulosOperativos.forEach(m => { const btn = gId(`nav-${m}`); if (btn) btn.classList.add('hidden'); });
        modulosConsulta.forEach(m => { const btn = gId(`nav-${m}`); if (btn) btn.classList.remove('hidden'); });
        separadores.forEach(s => { const el = gId(s); if (el) el.classList.add('hidden'); });
        if (typeof switchTab === 'function') switchTab('historico');
    }

    // El panel de licencias/flags SOLO es visible para MASTER
    const panelFlags = gId('panel-superadmin-features');
    if (panelFlags) {
        if (isMaster) panelFlags.classList.remove('hidden');
        else panelFlags.classList.add('hidden');
    }
}