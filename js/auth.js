/* ============================================================
   js/auth.js
   Login / logout / sesión / permisos por rol.
   Depende de: config.js (USUARIOS_DEFAULT), utils.js, state.js (appState).
   ============================================================ */

async function verificarSesionInicial() {
    const ses = sessionStorage.getItem(APP_ID + '__' + 'nomina_usuario_activo');
    if (ses) {
        try {
            const u = JSON.parse(ses);
            const r = await fetch('/api/auth/me', { credentials: 'include' });
            if (r.ok) {
                const d = await r.json().catch(() => null);
                const usr = (d && d.user) ? d.user : u;
                appState.usuarioActual = usr;
                appState.modulos = usr.modulos || appState.modulos || null;
                appState.sesionRestaurada = true;
                iniciarSistemaAutenticado();
                return;
            }
            sessionStorage.removeItem(APP_ID + '__' + 'nomina_usuario_activo');
        } catch (e) {}
    }
    appState.sesionRestaurada = false;
    const sm=gId('screen-modulos'); if(sm) sm.classList.add('hidden');
    gId('login-screen').classList.remove('hidden');
    gId('app-wrapper').classList.add('hidden');
    gId('app-wrapper').classList.remove('flex');
}

async function ejecutarLogin(e) {
    if (e && e.preventDefault) e.preventDefault();
    const usr = gId('login-username').value.trim();
    const pass = gId('login-password').value;
    const errDiv = gId('login-error');
    errDiv.classList.add('hidden');

    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ usuario: usr, clave: pass })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
            errDiv.innerText = data.error || 'Usuario o contraseña incorrectos.';
            errDiv.classList.remove('hidden');
            return;
        }
        const u = data.user || {};
        const rolPorModulo = u.rolPorModulo || {};
        appState.usuarioActual = { id: u.id, nombre: u.nombre, usuario: u.usuario, rol: u.rol, activo: true, modulos: u.modulos || null, rolPorModulo };
        appState.modulos = u.modulos || appState.modulos || null;
        appState.rolPorModulo = rolPorModulo;
        appState.sesionRestaurada = false;
        const sesionSegura = { id: u.id, nombre: u.nombre, usuario: u.usuario, rol: u.rol, activo: true, modulos: u.modulos || null, rolPorModulo };
        sessionStorage.setItem(APP_ID + '__' + 'nomina_usuario_activo', JSON.stringify(sesionSegura));
        showToast(`Bienvenido(a), ${u.nombre || u.usuario}`);
        iniciarSistemaAutenticado();
    } catch (err) {
        errDiv.innerText = 'No se pudo conectar. Intente de nuevo.';
        errDiv.classList.remove('hidden');
    }
}

async function cerrarSesion() {
    try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }); } catch(e) {}
    sessionStorage.removeItem(APP_ID + '__' + 'nomina_usuario_activo');
    appState.usuarioActual = null;
    gId('login-username').value = '';
    gId('login-password').value = '';
    gId('login-error').classList.add('hidden');
    gId('app-wrapper').classList.add('hidden');
    gId('app-wrapper').classList.remove('flex');
    const sm=gId('screen-modulos'); if(sm) sm.classList.add('hidden');
    gId('login-screen').classList.remove('hidden');
    showToast('Sesión cerrada correctamente');
}

async function iniciarSistemaAutenticado() {
    // Flujo: tras login/sesión restaurada mostrar SIEMPRE selector de módulos; app oculta hasta elegir módulo.
    gId('login-screen').classList.add('hidden');
    const sm=gId('screen-modulos'); if(sm) sm.classList.add('hidden');
    gId('app-wrapper').classList.add('hidden');
    gId('app-wrapper').classList.remove('flex');

    // En modo BD, esperar a que el esquema esté verificado y cargar las empresas reales
    // de Supabase antes de decidir qué empresa usar. Nunca usar empresas de localStorage.
    if (appState.modoDatos === 'db') {
        if (!appState.esquemaOk && typeof verificarConexionInicial === 'function') {
            try { await verificarConexionInicial(); } catch (e) { console.warn('No se pudo verificar la conexión al iniciar sesión:', e); }
        }
        if (typeof cargarEmpresasDesdeDb === 'function') {
            try { await cargarEmpresasDesdeDb(); } catch (e) { console.warn('No se pudieron cargar las empresas:', e); }
        }
    }

    const empresasValidas = (Array.isArray(appState.empresas) ? appState.empresas : [])
        .filter(e => e && e.rif && (!appState.multiempresaActivo || e.id));

    if (appState.modoDatos === 'db' && appState.multiempresaActivo && empresasValidas.length === 0) {
        if (typeof showToast === 'function') showToast('No hay empresas visibles en la base de datos.', 'error');
    }

    // Si sólo queda una empresa válida y la activa era una empresa local antigua,
    // activar automáticamente la única empresa real.
    const rifActivo = String((appState.parametros && appState.parametros.rif_empresa) || '').toUpperCase();
    const activaValida = empresasValidas.some(e => String(e.rif).toUpperCase() === rifActivo);
    if (appState.modoDatos === 'db' && empresasValidas.length === 1 && !activaValida) {
        try { await cambiarEmpresaActiva(empresasValidas[0].rif); } catch (e) { console.warn('No se pudo activar la única empresa disponible:', e); }
    }

    // Si hay varias empresas registradas en BD, el login explícito SIEMPRE pregunta
    // con cuál trabajar, aunque ya exista una activa válida. En recargas con sesión
    // restaurada se respeta la empresa guardada (el selector de cabecera sigue disponible).
    if (typeof renderSelectorEmpresas === 'function') renderSelectorEmpresas();
    if (appState.modoDatos === 'db' && empresasValidas.length > 1 && !appState.sesionRestaurada) {
        if (typeof aplicarPermisosSegunRol === 'function') aplicarPermisosSegunRol();
        if (typeof abrirSelectorEmpresaDb === 'function') {
            abrirSelectorEmpresaDb();
            return;
        }
    }

    if (typeof cargarRolesPermisos === 'function') {
        try { await cargarRolesPermisos(); }
        catch (e) { console.warn('No se pudo cargar permisos, usando defaults:', e); }
    }

    aplicarPermisosSegunRol();
    if (typeof fetchTasaBCV === 'function') fetchTasaBCV();
    if (typeof fetchAllData === 'function') fetchAllData();
}

/*
 * Herencia CRUD: borrar incluye ver/crear/editar; editar incluye ver/crear;
 * crear incluye ver. Imprimir y firmar se consultan de manera independiente.
 */
function _productoDeModulo(modulo) {
  if (!modulo) return 'mod_nomina';
  const m = String(modulo);
  if (m === 'mod_produccion' || m.startsWith('prod_fn_') || m.startsWith('prod_')) return 'mod_produccion';
  if (m === 'mod_ventas' || m.startsWith('ventas_fn_') || m.startsWith('ventas_')) return 'mod_ventas';
  if (m === 'mod_nomina') return 'mod_nomina';
  return 'mod_nomina'; // modulos legacy RRHH
}

/*
 * Herencia CRUD: borrar incluye ver/crear/editar; editar incluye ver/crear;
 * crear incluye ver. Imprimir y firmar se consultan de manera independiente.
 */
function permisoEfectivo(rol, modulo, perm) {
    if (rol === 'master') return true;
    // Override de rol por m?dulo de producto (asignaci?n usuario_rol_modulo)
    const rpm = (appState.usuarioActual && appState.usuarioActual.rolPorModulo) || appState.rolPorModulo || {};
    const prod = _productoDeModulo(modulo);
    const rolEfectivo = (rpm && rpm[prod]) ? String(rpm[prod]) : rol;
    if (rolEfectivo === 'master') return true;

    const row = (appState.rolesPermisos || []).find(p => p.rol === rolEfectivo && p.modulo === modulo);
    const defaults = (typeof PERMISOS_DEFAULT_POR_ROL !== 'undefined')
        ? (PERMISOS_DEFAULT_POR_ROL[rolEfectivo]?.[modulo] || {})
        : {};
    const raw = key => row
        ? row[`puede_${key}`] === true || row[`puede_${key}`] === 'true' || row[`puede_${key}`] === 1
        : defaults[key] === true;

    const ver = raw('ver') || raw('crear') || raw('editar') || raw('borrar');
    const crear = raw('crear') || raw('editar') || raw('borrar');
    const editar = raw('editar') || raw('borrar');
    if (perm === 'ver') return ver;
    if (perm === 'crear') return crear;
    if (perm === 'editar') return editar;
    if (perm === 'borrar') return raw('borrar');
    if (perm === 'imprimir') return raw('imprimir');
    if (perm === 'firmar') return raw('firmar');
    return false;
}

function tienePermiso(modulo, accion) {
    const rol = appState.usuarioActual?.rol;
    if (!rol) return false;
    return permisoEfectivo(rol, modulo, accion);
}

function aplicarPermisosSegunRol() {
    const usr = appState.usuarioActual;
    if (!usr) return;

    const isMaster = usr.rol === 'master';
    const isAdmin = usr.rol === 'administrador';
    if (gId('user-badge-name')) gId('user-badge-name').innerText = usr.nombre || usr.usuario;
    if (gId('user-badge-role')) {
        gId('user-badge-role').innerText = isMaster ? 'Master (Superadmin)' :
            (isAdmin ? 'Administrador (RRHH)' : `Rol: ${usr.rol || 'Consulta'}`);
        gId('user-badge-role').className = isMaster
            ? 'text-[10px] text-emerald-400 font-bold truncate'
            : (isAdmin ? 'text-[10px] text-indigo-400 font-bold truncate' : 'text-[10px] text-sky-400 font-semibold truncate');
    }

    let primerModuloVisible = null;
    MODULOS_PERMISOS.forEach(m => {
        const btn = gId(`nav-${m.key}`);
        if (!btn) return;
        if (tienePermiso(m.key, 'ver')) {
            btn.style.display = '';
            if (!primerModuloVisible) primerModuloVisible = m.key;
        } else {
            btn.style.display = 'none';
        }
    });

    const seccionesSep = {
        'sep-personal': ['departamentos', 'cargos', 'empleados'],
        'sep-salarios': ['salarios', 'prestamos'],
        'sep-nomina': ['nomina', 'historico'],
        'sep-vacaciones': ['vacaciones', 'vacaciones-historico'],
        'sep-utilidades': ['utilidades', 'utilidades-historico'],
        'sep-antiguedad': ['antiguedad', 'antiguedad-historico'],
        'sep-liquidaciones': ['liquidaciones', 'liquidaciones-historico'],
        'sep-impuestos': ['impuestos'],
        'sep-usuarios': ['usuarios', 'parametros']
    };
    Object.entries(seccionesSep).forEach(([id, modulos]) => {
        const el = gId(id);
        if (el) el.style.display = modulos.some(m => tienePermiso(m, 'ver')) ? '' : 'none';
    });

    const panelFlags = gId('panel-superadmin-features');
    if (panelFlags) panelFlags.style.display = isMaster ? '' : 'none';

    // Crear/editar empresas es una operación exclusiva del Master y se hace desde Parámetros.
    ['btn-editar-empresa', 'btn-nueva-empresa'].forEach(id => {
        const el = gId(id);
        if (el) el.style.display = isMaster ? '' : 'none';
    });
    ['param-empresa-nombre', 'param-empresa-rif'].forEach(id => {
        const el = gId(id);
        if (!el) return;
        el.readOnly = !isMaster;
        el.classList.toggle('opacity-60', !isMaster);
        el.title = isMaster ? '' : 'Sólo el usuario Master puede modificar los datos de la empresa';
    });

    if (typeof aplicarPermisosUI === 'function') aplicarPermisosUI();
    // No entrar directo: mostrar selector de módulos siempre (usuario>rol>default ya calculado).
    if (typeof mostrarSelectorModulos === 'function') mostrarSelectorModulos();
    if (!primerModuloVisible) showToast('Su usuario no tiene acceso a ningún módulo. Contacte al administrador.', 'error');
}

function moduloDePermisoPara(control) {
    const tab = control.closest('.tab-content');
    if (tab?.id?.startsWith('tab-')) return tab.id.slice(4, -8);

    const modal = control.closest('[id^="modal-"]');
    if (modal) {
        const id = modal.id.toLowerCase();
        if (/empleado|depto|departamento|cargo|ari|constancia|expediente/.test(id)) return 'empleados';
        if (/prestamo|anticipo|abono/.test(id)) return 'prestamos';
        if (/vacacion/.test(id)) return 'vacaciones';
        if (/utilidad/.test(id)) return 'utilidades';
        if (/antiguedad|conciliacion/.test(id)) return 'antiguedad';
        if (/liquidacion|prestacion/.test(id)) return 'liquidaciones';
        if (/firma/.test(id)) return window.__moduloPermisoActual || 'nomina';
        if (/usuario|matriz/.test(id)) return 'usuarios';
        if (/nomina|recibo/.test(id)) return window.__moduloPermisoActual || 'historico';
    }

    const visible = document.querySelector('.tab-content:not(.hidden)');
    return visible?.id?.startsWith('tab-') ? visible.id.slice(4, -8) : window.__moduloPermisoActual;
}

function esControlCierreModal(control) {
    const modal = control.closest('[id^="modal-"]');
    if (!modal) return false;
    const handler = `${control.getAttribute('onclick') || ''} ${control.getAttribute('onkeydown') || ''}`.toLowerCase();
    const label = `${control.title || ''} ${control.getAttribute('aria-label') || ''}`.toLowerCase();
    return /closemodal|cerrarmodal|cerrar_modal|cerrarmodalfirma|hide.?modal/.test(handler) ||
        /cerrar|close|dismiss/.test(label) ||
        Boolean(control.querySelector('.fa-xmark, .fa-times, .fa-close'));
}

function accionDePermisoPara(control) {
    const onclick = `${control.getAttribute('onclick') || ''} ${control.getAttribute('onchange') || ''} ${control.getAttribute('oninput') || ''}`.toLowerCase();
    const text = `${control.innerText || ''} ${control.title || ''} ${control.getAttribute('aria-label') || ''}`.toLowerCase();
    const target = `${onclick} ${text}`;

    if (esControlCierreModal(control)) return 'cerrar';
    if (/imprimir|\bprint\b|descargar.?pdf/.test(target)) return 'imprimir';
    if (/firmar|firma|enlace.*firma|abrirfirma/.test(target)) return 'firmar';
    if (/eliminar|borrar|\bdelete\b|anularenlace/.test(target)) return 'borrar';
    if (/editar|actualizar|guardar.?edicion/.test(target)) return 'editar';
    if (/crear|nuevo|agregar|insertar|guardar|procesar|calcular|generar|aplicar|importar|registrar|abonar|sincronizar|migrar|toggleestado|cambiar/.test(target)) {
        const modal = control.closest('[id^="modal-"]');
        if (/guardar/.test(target) && modal) {
            const idInput = modal.querySelector('input[type="hidden"][id$="-id"]');
            return idInput?.value ? 'editar' : 'crear';
        }
        return /editar|actualizar/.test(target) ? 'editar' : 'crear';
    }
    if (/ver|detalle|recibo|consulta|cerrar|closemodal|switchtab|togglemobilemenu/.test(target)) return 'ver';
    return 'crear';
}

function esControlDeFiltro(control) {
    if (control.closest('#modal-matriz-permisos, #modal-usuario')) return false;
    if (control.matches('input[readonly], input[type="hidden"]')) return true;
    const handler = `${control.getAttribute('onchange') || ''} ${control.getAttribute('oninput') || ''}`.toLowerCase();
    if (control.matches('input[type="month"], input[type="date"]') && /render|filtrar|buscar|asistencia|impuesto|historico/.test(handler)) return true;
    return control.tagName === 'SELECT' && /render|filtrar|buscar|asistencia|historico|impuesto/.test(handler);
}

function aplicarPermisosUI(raiz = document) {
    if (!appState.usuarioActual) return;
    const controles = raiz.querySelectorAll('button, input:not([type="hidden"]), select, textarea, label[for^="input-"]');

    controles.forEach(control => {
        if (control.closest('#modal-matriz-permisos, #modal-usuario, #login-screen, #sidebar, #header-empresa-wrap')) return;

        // Cerrar un diálogo es navegación de interfaz, no una operación del módulo.
        // Debe seguir disponible aun si el perfil solo tiene permiso de consulta.
        if (esControlCierreModal(control)) {
            control.style.display = '';
            control.removeAttribute('data-permiso-oculto');
            return;
        }

        const modulo = moduloDePermisoPara(control);
        if (!modulo || !MODULOS_PERMISOS.some(m => m.key === modulo)) return;

        const accion = accionDePermisoPara(control);
        const permitido = tienePermiso(modulo, accion);
        const esInput = control.matches('input, select, textarea');
        if (esInput && esControlDeFiltro(control)) return;

        if (!permitido) {
            if (esInput) {
                control.disabled = true;
                control.setAttribute('data-permiso-deshabilitado', 'true');
            } else {
                control.style.display = 'none';
                control.setAttribute('data-permiso-oculto', 'true');
            }
        } else if (control.hasAttribute('data-permiso-deshabilitado')) {
            control.disabled = false;
            control.removeAttribute('data-permiso-deshabilitado');
        } else if (control.hasAttribute('data-permiso-oculto')) {
            control.style.display = '';
            control.removeAttribute('data-permiso-oculto');
        }
    });
}

function aplicarJerarquiaMatrizPermisos(input) {
    const rol = input.dataset.matrizRol;
    const modulo = input.dataset.matrizModulo;
    const permiso = input.dataset.matrizPerm;
    if (!rol || !modulo || !permiso || rol === 'master') return;

    const buscar = key => document.querySelector(
        `input[data-matriz-rol="${rol}"][data-matriz-modulo="${modulo}"][data-matriz-perm="${key}"]`
    );
    const marcar = (key, valor) => { const cb = buscar(key); if (cb) cb.checked = valor; };

    if (input.checked) {
        if (permiso === 'crear') marcar('ver', true);
        if (permiso === 'editar') { marcar('ver', true); marcar('crear', true); }
        if (permiso === 'borrar') { marcar('ver', true); marcar('crear', true); marcar('editar', true); }
    } else {
        if (permiso === 'ver') { marcar('crear', false); marcar('editar', false); marcar('borrar', false); }
        if (permiso === 'crear') { marcar('editar', false); marcar('borrar', false); }
        if (permiso === 'editar') marcar('borrar', false);
    }
}

document.addEventListener('change', event => {
    if (event.target.matches('input[data-matriz-perm]')) aplicarJerarquiaMatrizPermisos(event.target);
    aplicarPermisosUI();
}, true);

document.addEventListener('click', event => {
    const control = event.target.closest('button, a, label');
    if (!control || control.closest('#modal-matriz-permisos, #modal-usuario, #login-screen, #sidebar, #header-empresa-wrap')) return;

    // Cierre de modal permitido siempre, independientemente de los permisos CRUD.
    if (esControlCierreModal(control)) return;

    const navCall = control.getAttribute('onclick') || '';
    const navMatch = navCall.match(/switchTab\(['"]([^'"]+)['"]\)/);
    if (navMatch) window.__moduloPermisoActual = navMatch[1];

    const modulo = moduloDePermisoPara(control);
    if (!modulo || !MODULOS_PERMISOS.some(m => m.key === modulo)) return;
    const accion = accionDePermisoPara(control);
    if (!tienePermiso(modulo, accion)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        showToast(`No tiene permiso para ${accion} en esta sección`, 'error');
    }
}, true);

const observadorPermisos = new MutationObserver(mutations => {
    for (const mutation of mutations) {
        mutation.addedNodes.forEach(node => {
            if (node.nodeType === Node.ELEMENT_NODE) aplicarPermisosUI(node);
        });
    }
});

document.addEventListener('DOMContentLoaded', () => {
    observadorPermisos.observe(document.body, { childList: true, subtree: true });
    aplicarPermisosUI();
});


// Flujo can?nico (aprobado 2026-12-04): login -> selecci?n EMPRESA -> selecci?n M?DULO.
// Bocanada: una sola empresa, se omite paso empresa. DASERP: pasar? empresaActiva al selector.
function obtenerEmpresaActivaActual() {
  // Futuro: devolver empresa elegida en paso intermedio. Hoy: ?nica empresa/ctx actual.
  return (appState && (appState.empresaActiva || appState.empresa || null)) || { id: 'default', nombre: 'Bocanada' };
}

function mostrarSelectorModulos(ctx){
  // ctx futuro: { empresaActiva } (paso empresa omitido en Bocanada mono-empresa)
  const empresaActiva = (ctx && ctx.empresaActiva) || obtenerEmpresaActivaActual();
  if (appState) appState.empresaActiva = empresaActiva;
  const login = gId('login-screen'); if(login) login.classList.add('hidden');
  const app = gId('app-wrapper'); if(app){ app.classList.add('hidden'); app.classList.remove('flex'); }
  const scr = gId('screen-modulos'); if(scr) scr.classList.remove('hidden');
  const opts = (ctx && ctx.skipAutoEnter) ? { skipAutoEnter: true } : undefined;
  if(typeof renderSelectorModulos==='function') renderSelectorModulos(opts);
}
function entrarModuloNomina(){
  const mods = appState.modulos || {};
  const m = mods.mod_nomina;
  if(!m || !m.ver){ showToast('No tienes acceso a Nómina','error'); return; }
  const scr = gId('screen-modulos'); if(scr) scr.classList.add('hidden');
  const app = gId('app-wrapper'); if(app){ app.classList.remove('hidden'); app.classList.add('flex'); }
  const bn = gId('nav-block-nomina'); if(bn) bn.classList.remove('hidden');
  const bv = gId('nav-block-ventas'); if(bv) bv.classList.add('hidden');
  const bp = gId('nav-group-produccion'); if(bp) bp.classList.add('hidden');
  if (typeof switchTab === 'function') switchTab('dashboard');
}
function entrarModuloVentas(){
  const mods = (appState.usuarioActual && appState.usuarioActual.modulos) || appState.modulos || {};
  const m = mods.mod_ventas;
  const rol = appState.usuarioActual?.rol;
  const puede = (m && m.ver) || (rol === 'master' || rol === 'administrador');
  if(!puede){ showToast('No tienes acceso a Ventas','error'); return; }
  const scr = gId('screen-modulos'); if(scr) scr.classList.add('hidden');
  const app = gId('app-wrapper'); if(app){ app.classList.remove('hidden'); app.classList.add('flex'); }
  const bn = gId('nav-block-nomina'); if(bn) bn.classList.add('hidden');
  const bv = gId('nav-block-ventas'); if(bv) bv.classList.remove('hidden');
  const bp = gId('nav-group-produccion'); if(bp) bp.classList.add('hidden');
  if (typeof switchTab === 'function') switchTab('ventas-clientes');
}
function entrarModuloProduccion(){
  const mods = (appState.usuarioActual && appState.usuarioActual.modulos) || appState.modulos || {};
  const m = mods.mod_produccion;
  const rol = appState.usuarioActual?.rol;
  const puede = (m && m.ver) || (rol === 'master' || rol === 'administrador');
  if(!puede){ showToast('No tienes acceso a Producción','error'); return; }
  const scr = gId('screen-modulos'); if(scr) scr.classList.add('hidden');
  const app = gId('app-wrapper'); if(app){ app.classList.remove('hidden'); app.classList.add('flex'); }
  const bn = gId('nav-block-nomina'); if(bn) bn.classList.add('hidden');
  const bv = gId('nav-block-ventas'); if(bv) bv.classList.add('hidden');
  const bp = gId('nav-group-produccion'); if(bp) bp.classList.remove('hidden');
  if (typeof switchTab === 'function') switchTab('prod-recepcion');
}
function volverASelectorModulos(){
  const app = gId('app-wrapper'); if(app){ app.classList.add('hidden'); app.classList.remove('flex'); }
  window.__skipAutoEnterModuloOnce = true;
  if (typeof mostrarSelectorModulos === 'function') mostrarSelectorModulos({ skipAutoEnter: true });
}
window.volverASelectorModulos = volverASelectorModulos;
window.mostrarSelectorModulos = mostrarSelectorModulos;
window.entrarModuloNomina = entrarModuloNomina;
window.entrarModuloVentas = entrarModuloVentas;
window.entrarModuloProduccion = entrarModuloProduccion;
