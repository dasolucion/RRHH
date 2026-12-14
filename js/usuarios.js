/* ============================================================
   js/usuarios.js
   CRUD de usuarios y matriz de permisos por rol.
   Master/Admin pueden gestionar usuarios. Admin NO puede tocar usuarios Master.
   ============================================================ */

function _puedeGestionarUsuarios() {
    const rol = appState.usuarioActual?.rol;
    return rol === 'master' || rol === 'administrador';
}
function _puedeGestionarUsuarioObjetivo(target) {
    if (!_puedeGestionarUsuarios()) return false;
    if (appState.usuarioActual?.rol === 'master') return true;
    return String(target?.rol || '').toLowerCase() !== 'master';
}

function renderTablaUsuarios() {
    const tbody = gId('tabla-usuarios-body');
    if (!tbody) return;

    const asignaciones = Array.isArray(appState.usuarioRolModulo) ? appState.usuarioRolModulo : [];
    tbody.innerHTML = appState.usuarios.map(u => {
        let rolBadge = '';
        let modulosTxt = '';
        const puedeGestionar = _puedeGestionarUsuarioObjetivo(u);
        const asigs = asignaciones.filter(x => Number(x.usuario_id) === Number(u.id));

        if (u.rol === 'master') {
            rolBadge = `<span class="bg-emerald-950 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded text-[10px] font-bold"><i class="fa-solid fa-shield-halved mr-1"></i>Master (Total + Licencias)</span>`;
            modulosTxt = `<span class="text-emerald-300">Acceso total (${MODULOS_PERMISOS.length}/${MODULOS_PERMISOS.length} m?dulos) + Licencias</span>`;
        } else if (u.rol === 'administrador') {
            rolBadge = `<span class="bg-indigo-950 text-indigo-300 border border-indigo-800 px-2 py-0.5 rounded text-[10px] font-bold"><i class="fa-solid fa-user-gear mr-1"></i>Administrador (Empresa)</span>`;
            modulosTxt = `<span class="text-slate-300">${contarModulosVisibles('administrador')}/${MODULOS_PERMISOS.length} m?dulos visibles</span>`;
        } else {
            // Mostrar rol(es) por m?dulo si existen; si no, rol global.
            if (asigs.length) {
                const labels = asigs.map(a => {
                    const modName = ({mod_produccion:'Producci?n', mod_ventas:'Ventas', mod_nomina:'N?mina'})[a.modulo] || a.modulo;
                    const rolName = (typeof esc === 'function') ? esc(String(a.rol||'')) : String(a.rol||'');
                    return `${modName}: <b>${rolName}</b>`;
                }).join(' ? ');
                rolBadge = `<span class="bg-sky-950 text-sky-300 border border-sky-800 px-2 py-0.5 rounded text-[10px] font-semibold"><i class="fa-solid fa-id-badge mr-1"></i>Por m?dulo</span>`;
                modulosTxt = `<span class="text-sky-300/90">${labels}</span>`;
            } else {
                const rolNom = String(u.rol || 'consulta');
                const etiqueta = rolNom === 'consulta' ? 'Consulta / Auditor' : ((typeof esc === 'function') ? esc(rolNom) : rolNom);
                rolBadge = `<span class="bg-sky-950 text-sky-300 border border-sky-800 px-2 py-0.5 rounded text-[10px] font-semibold"><i class="fa-solid fa-id-badge mr-1"></i>${etiqueta}</span>`;
                modulosTxt = `<span class="text-sky-300/80">${contarModulosVisibles(rolNom)}/${MODULOS_PERMISOS.length} m?dulos visibles</span>`;
            }
        }

        const acciones = !puedeGestionar
            ? '<span class="text-slate-600 px-1 text-xs" title="Solo Master puede gestionar este usuario"><i class="fa-solid fa-lock"></i></span>'
            : `<button onclick="editarUsuario(${u.id})" class="text-indigo-400 hover:text-indigo-300 p-1.5" title="Editar"><i class="fa-solid fa-pen"></i></button>${u.rol !== 'master' ? ` <button onclick="eliminarUsuario(${u.id})" class="text-slate-500 hover:text-red-400 p-1.5" title="Eliminar"><i class="fa-solid fa-trash"></i></button>` : ''}`;

        return `<tr class="hover:bg-slate-900/50 ${!u.activo ? 'opacity-50' : ''}">
            <td class="p-3.5 text-center"><input type="checkbox" ${u.activo ? 'checked' : ''} ${!puedeGestionar ? 'disabled' : ''} onchange="toggleEstadoUsuario(${u.id}, ${u.activo})" class="w-4 h-4 text-indigo-600 rounded bg-slate-950 border-slate-800 cursor-pointer"></td>
            <td class="p-3.5 font-bold text-white">${u.nombre}</td>
            <td class="p-3.5 font-mono text-indigo-300 font-semibold">${u.usuario}</td>
            <td class="p-3.5">${rolBadge}</td>
            <td class="p-3.5 text-[11px]">${modulosTxt}</td>
            <td class="p-3.5 text-right space-x-1">${acciones}</td>
        </tr>`;
    }).join('');
}


async function _guardarAccesosModulosUsuario(usuarioId) {
    if (!usuarioId) return;
    const map = [
        { key:'mod_produccion', id:'usr-mod-produccion' },
        { key:'mod_ventas', id:'usr-mod-ventas' },
        { key:'mod_nomina', id:'usr-mod-nomina' }
    ];
    for (const m of map) {
        const cb = gId(m.id);
        const on = !!(cb && cb.checked);
        const row = { usuario_id: Number(usuarioId), puede_ver:on, puede_crear:on, puede_editar:on, puede_borrar:false, puede_imprimir:on, puede_firmar:false };
        try {
            const r = await fetch('/api/accesos', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ modulo: m.key, rows:[row] }) });
            if (!r.ok) { const d = await r.json().catch(()=>null); console.warn('acceso modulo', m.key, d); }
        } catch(e) { console.warn('acceso modulo', m.key, e); }
    }
}
async function _cargarAccesosModulosUsuario(usuarioId) {
    const ids = ['usr-mod-produccion','usr-mod-ventas','usr-mod-nomina'];
    ids.forEach(id=>{ const cb=gId(id); if(cb) cb.checked=false; });
    if (!usuarioId) return;
    try {
        const r = await fetch('/api/accesos', { credentials:'include' });
        const d = await r.json().catch(()=>null);
        if (!r.ok || !d) return;
        const rows = Array.isArray(d.rows) ? d.rows : [];
        const set = (mod, id) => { const row = rows.find(x=>Number(x.usuario_id)===Number(usuarioId) && x.modulo===mod); const cb=gId(id); if(cb) cb.checked = !!(row && (row.puede_ver===1||row.puede_ver===true||row.puede_ver==='1')); };
        set('mod_produccion','usr-mod-produccion');
        set('mod_ventas','usr-mod-ventas');
        set('mod_nomina','usr-mod-nomina');
    } catch(e) { console.warn('cargar accesos usuario', e); }
}
function abrirCrearUsuario() {
    if (!_puedeGestionarUsuarios()) {
        return showToast('No tiene permisos para crear usuarios', 'error');
    }
    gId('usr-id').value = '';
    gId('usr-nombre').value = '';
    gId('usr-login').value = '';
    gId('usr-clave').value = '';
    gId('usr-clave').placeholder = 'Clave *';
    gId('usr-clave').dataset.editing = '';
    gId('usr-rol').value = 'consulta';
    // Admin no puede crear master
    const rolSel = gId('usr-rol');
    if (rolSel && rolSel.options) { Array.from(rolSel.options).forEach(o => { o.disabled = (appState.usuarioActual?.rol !== 'master' && o.value === 'master'); }); }
    gId('usr-activo').checked = true;
    ['usr-mod-produccion','usr-mod-ventas','usr-mod-nomina'].forEach(id=>{ const cb=gId(id); if(cb) cb.checked=false; });
    gId('modal-usr-titulo').innerText = 'Nuevo Usuario';
        _mostrarModalSobreModulos('modal-usuario');
}

async function editarUsuario(id) {
    if (!_puedeGestionarUsuarios()) {
        return showToast('No tiene permisos para editar usuarios', 'error');
    }
    const u = appState.usuarios.find(x => String(x.id) === String(id));
    if (!u) return;
    if (!_puedeGestionarUsuarioObjetivo(u)) return showToast('Un administrador no puede modificar un usuario master', 'error');
    gId('usr-id').value = u.id;
    gId('usr-nombre').value = u.nombre;
    gId('usr-login').value = u.usuario;
    gId('usr-clave').value = '';
    gId('usr-clave').placeholder = 'Dejar en blanco para mantener la actual';
    gId('usr-clave').dataset.editing = '1';
    gId('usr-rol').value = u.rol;
    gId('usr-activo').checked = u.activo;
    const rolSel = gId('usr-rol');
    if (rolSel && rolSel.options) { Array.from(rolSel.options).forEach(o => { o.disabled = (appState.usuarioActual?.rol !== 'master' && o.value === 'master'); }); if (rolSel.options[rolSel.selectedIndex]?.disabled) rolSel.value = 'consulta'; }
    ['usr-mod-produccion','usr-mod-ventas','usr-mod-nomina'].forEach(mid=>{ const cb=gId(mid); if(cb) cb.checked=false; });
    gId('modal-usr-titulo').innerText = `Editar Usuario: ${u.usuario}`;
    if (typeof cargarCatalogoRoles === 'function') await cargarCatalogoRoles();
    const _rolSel = gId('usr-rol');
    if (_rolSel && _rolSel.options && !Array.from(_rolSel.options).some(o => o.value === u.rol)) { const opt=document.createElement('option'); opt.value=u.rol; opt.textContent=u.rol+' (rol personalizado)'; _rolSel.appendChild(opt); }
    if (_rolSel) _rolSel.value = u.rol;
    _mostrarModalSobreModulos('modal-usuario');
    if (typeof renderRolesPorModulo === 'function') renderRolesPorModulo();
    if (typeof _cargarAccesosModulosUsuario === 'function') await _cargarAccesosModulosUsuario(u.id);
}

async function guardarUsuario() {
    if (!_puedeGestionarUsuarios()) {
        return showToast('Permiso denegado', 'error');
    }

    const id  = gId('usr-id').value;
    const nom = gId('usr-nombre').value.trim();
    const log = gId('usr-login').value.trim().toLowerCase();
    const cla = gId('usr-clave').value.trim();
    const rol = gId('usr-rol').value;
    const act = gId('usr-activo').checked;
    if (appState.usuarioActual?.rol !== 'master' && rol === 'master') return showToast('Un administrador no puede asignar rol master', 'error');

    if (!nom || !log || (!cla && !id)) return showToast('Complete nombre, usuario y clave (la clave es obligatoria al crear)', 'error');

    const repetido = appState.usuarios.find(
        u => u.usuario.toLowerCase() === log && String(u.id) !== String(id)
    );
    if (repetido) return showToast('Ese nombre de usuario ya está en uso', 'error');

    const usuarioData = { nombre: nom, usuario: log, rol: rol, activo: act };
    if (cla) usuarioData.clave = cla;

    let usuarioIdGuardado = id ? parseInt(id) : null;
    if (id) {
        usuarioData.id = parseInt(id);
        const idx = appState.usuarios.findIndex(u => String(u.id) === String(id));
        if (idx >= 0 && !_puedeGestionarUsuarioObjetivo(appState.usuarios[idx])) { return showToast('Un administrador no puede modificar un usuario master', 'error'); }
        if (idx >= 0 && appState.usuarios[idx].usuario === 'master') {
            usuarioData.usuario = 'master';
            usuarioData.rol = 'master';
            usuarioData.activo = true;
        }
        await safeQuery(apiClient.from('usuarios').update(usuarioData).eq('id', id), 'update_usuario');
        if (idx >= 0) appState.usuarios[idx] = { ...appState.usuarios[idx], ...usuarioData };
    } else {
        const nuevo = await safeQuery(
            apiClient.from('usuarios').insert([usuarioData]).select(),
            'insert_usuario'
        );
        if (nuevo && nuevo[0]) {
            appState.usuarios.push(nuevo[0]);
            usuarioIdGuardado = nuevo[0].id;
        } else {
            usuarioData.id = Date.now();
            appState.usuarios.push(usuarioData);
            usuarioIdGuardado = usuarioData.id;
        }
    }

    if (usuarioIdGuardado && typeof _guardarAccesosModulosUsuario === 'function') {
        await _guardarAccesosModulosUsuario(usuarioIdGuardado);
    }

    lsSet('nomina_usuarios', JSON.stringify(appState.usuarios));
    try { if (typeof guardarRolesPorModulo === 'function') await guardarRolesPorModulo(usuarioIdGuardado || id); } catch(e) { console.warn('roles por modulo', e); }
    closeModal('modal-usuario');
    renderTablaUsuarios();
    if (typeof cargarAccesosProducto === 'function') { try { await cargarAccesosProducto(); } catch(e){} }
    if (typeof renderUsuariosActivosPanel === 'function') renderUsuariosActivosPanel();
    if (typeof renderAccesosModuloProducto === 'function') renderAccesosModuloProducto();
    showToast('Usuario guardado exitosamente');
}

async function toggleEstadoUsuario(id, estadoActual) {
    if (!_puedeGestionarUsuarios()) {
        return showToast('Permiso denegado', 'error');
    }
    const u = appState.usuarios.find(x => String(x.id) === String(id));
    if (!u) return;
    if (!_puedeGestionarUsuarioObjetivo(u)) {
        return showToast('Un administrador no puede modificar un usuario master', 'error');
    }
    if (u) {
        u.activo = !estadoActual;
        await safeQuery(
            apiClient.from('usuarios').update({ activo: u.activo }).eq('id', id),
            'toggle_usuario'
        );
        lsSet('nomina_usuarios', JSON.stringify(appState.usuarios));
        renderTablaUsuarios();
        showToast(`Usuario ${u.activo ? 'activado' : 'desactivado'}`);
    }
}

async function eliminarUsuario(id) {
    if (!_puedeGestionarUsuarios()) {
        return showToast('Permiso denegado', 'error');
    }
    const u = appState.usuarios.find(x => String(x.id) === String(id));
    if (!u) return;
    if (!_puedeGestionarUsuarioObjetivo(u)) {
        return showToast('Un administrador no puede modificar un usuario master', 'error');
    }
    if (confirm(`¿Está seguro de eliminar al usuario ${u?.nombre}?`)) {
        await safeQuery(apiClient.from('usuarios').delete().eq('id', id), 'delete_usuario');
        appState.usuarios = appState.usuarios.filter(x => String(x.id) !== String(id));
        lsSet('nomina_usuarios', JSON.stringify(appState.usuarios));
        renderTablaUsuarios();
        showToast('Usuario eliminado');
    }
}

// ============================================================
// MATRIZ DE PERMISOS POR ROL
// ============================================================

function abrirMatrizPermisos() {
    if (appState.usuarioActual?.rol !== 'master') {
        return showToast('Solo el usuario Master puede gestionar la matriz de permisos', 'error');
    }
    const sel = gId('matriz-permisos-rol');
    if (sel) sel.value = 'administrador';
    renderMatrizPermisos('administrador');
    openModal('modal-matriz-permisos');
}

function renderMatrizPermisos(rol) {
    const tbody = gId('tabla-matriz-permisos-body');
    if (!tbody) return;

    const isMaster = rol === 'master';

    tbody.innerHTML = MODULOS_PERMISOS.map(m => {
        const dbRow = appState.rolesPermisos.find(p => p.rol === rol && p.modulo === m.key);
        const def = PERMISOS_DEFAULT_POR_ROL[rol]?.[m.key] || {};
        const getVal = (perm) => dbRow ? dbRow[`puede_${perm}`] === true : def[perm] === true;

        const checks = PERMISOS_COLUMNAS.map(p => {
            const checked = isMaster ? true : getVal(p.key);
            return `<td class="p-2 text-center">
                <input type="checkbox"
                    data-matriz-rol="${rol}"
                    data-matriz-modulo="${m.key}"
                    data-matriz-perm="${p.key}"
                    ${checked ? 'checked' : ''}
                    ${isMaster ? 'disabled' : ''}
                    class="w-4 h-4 text-indigo-600 rounded bg-slate-950 border-slate-800 cursor-pointer disabled:opacity-50">
            </td>`;
        }).join('');

        return `<tr class="hover:bg-slate-900/50 ${isMaster ? 'opacity-70' : ''}">
            <td class="p-2.5">
                <div class="flex items-center space-x-2">
                    <i class="fa-solid ${m.icon} text-indigo-400 text-xs w-4 text-center"></i>
                    <span class="font-semibold text-white text-xs">${m.label}</span>
                </div>
            </td>
            ${checks}
        </tr>`;
    }).join('');
}

function renderMatrizPermisosConDefaults(rol) {
    const tbody = gId('tabla-matriz-permisos-body');
    if (!tbody) return;

    tbody.innerHTML = MODULOS_PERMISOS.map(m => {
        const def = PERMISOS_DEFAULT_POR_ROL[rol]?.[m.key] || {};
        const checks = PERMISOS_COLUMNAS.map(p => {
            const checked = def[p.key] === true;
            return `<td class="p-2 text-center">
                <input type="checkbox"
                    data-matriz-rol="${rol}"
                    data-matriz-modulo="${m.key}"
                    data-matriz-perm="${p.key}"
                    ${checked ? 'checked' : ''}
                    class="w-4 h-4 text-indigo-600 rounded bg-slate-950 border-slate-800 cursor-pointer">
            </td>`;
        }).join('');
        return `<tr class="hover:bg-slate-900/50">
            <td class="p-2.5">
                <div class="flex items-center space-x-2">
                    <i class="fa-solid ${m.icon} text-indigo-400 text-xs w-4 text-center"></i>
                    <span class="font-semibold text-white text-xs">${m.label}</span>
                </div>
            </td>
            ${checks}
        </tr>`;
    }).join('');
}

function restaurarPermisosDefault() {
    const rol = gId('matriz-permisos-rol')?.value;
    if (!rol || rol === 'master') return;
    if (!confirm(`¿Restaurar los permisos por defecto del rol "${rol}"?\n\nNo se guardará hasta presionar "Guardar Matriz".`)) return;
    renderMatrizPermisosConDefaults(rol);
    showToast('Defaults cargados en pantalla. Presione "Guardar Matriz" para aplicarlos.');
}

async function guardarMatrizPermisos() {
    const rol = gId('matriz-permisos-rol')?.value;
    if (!rol || rol === 'master') {
        return showToast('El rol Master no puede modificarse (siempre tiene acceso total)', 'error');
    }

    // 1. Construir filas a partir de los checkboxes renderizados en la tabla
    const rows = [];
    MODULOS_PERMISOS.forEach(m => {
        const row = { rol, modulo: m.key };
        PERMISOS_COLUMNAS.forEach(p => {
            const cb = document.querySelector(
                `input[data-matriz-rol="${rol}"][data-matriz-modulo="${m.key}"][data-matriz-perm="${p.key}"]`
            );
            row[`puede_${p.key}`] = cb ? cb.checked === true : false;
        });
        rows.push(row);
    });

    if (rows.length === 0) {
        return showToast('No hay módulos para guardar', 'error');
    }

    // 2. Upsert en la base de datos (onConflict por rol+modulo)
    const resultado = await safeQuery(
        apiClient.from('roles_permisos').upsert(rows, { onConflict: 'rol,modulo' }).select(),
        'upsert_roles_permisos'
    );

    // 3. Actualizar appState en memoria (aunque Supabase falle, la UI queda coherente)
    if (!Array.isArray(appState.rolesPermisos)) appState.rolesPermisos = [];
    appState.rolesPermisos = appState.rolesPermisos.filter(p => p.rol !== rol);
    rows.forEach(r => appState.rolesPermisos.push({ ...r }));
    try {
        lsSet('nomina_roles_permisos', JSON.stringify(appState.rolesPermisos));
    } catch (e) {}

    // 4. Recargar permisos desde BD si fue posible (para tener IDs/created_at reales)
    if (resultado && Array.isArray(resultado) && resultado.length > 0) {
        try {
            if (typeof cargarRolesPermisos === 'function') {
                await cargarRolesPermisos();
            }
        } catch (e) {
            console.warn('[Permisos] No se pudo recargar desde BD, usando memoria local:', e);
        }
    }

    // 5. Re-aplicar permisos al usuario actual (por si su propio rol cambió)
    if (typeof aplicarPermisosSegunRol === 'function') {
        aplicarPermisosSegunRol();
    }

    // 6. Refrescar tabla de usuarios (columna "Módulos Asignados")
    renderTablaUsuarios();

    if (resultado && Array.isArray(resultado) && resultado.length > 0) {
        showToast(`Matriz de permisos actualizada para "${rol}" en la base de datos`);
    } else {
        showToast(`Matriz guardada LOCAL para "${rol}" (Supabase no respondió, revise conexión)`, 'error');
    }
}

// Los modales abiertos desde la pantalla de modulos deben vivir en body y por encima del wrapper
function _mostrarModalSobreModulos(id){
  const m = gId(id);
  if (m) {
    if (m.parentElement !== document.body) document.body.appendChild(m);
    m.style.zIndex = '9999';
  }
  if (typeof openModal === 'function') openModal(id);
}
window._mostrarModalSobreModulos = _mostrarModalSobreModulos;
window.editarUsuario = editarUsuario;
window.guardarUsuario = guardarUsuario;
window.eliminarUsuario = eliminarUsuario;
window.toggleEstadoUsuario = toggleEstadoUsuario;


/* ---- Modal de confirmacion/input para roles (encima de pantalla de modulos) ---- */
function _modalRolPregunta(titulo, texto, valor, onAceptar, soloConfirmar){
  _mostrarModalSobreModulos('modal-rol-confirm');
  const t=gId('modal-rol-confirm-titulo'); if(t) t.textContent=titulo;
  const p=gId('modal-rol-confirm-texto'); if(p) p.textContent=texto;
  const inp=gId('modal-rol-confirm-valor'); if(inp){ inp.value=valor||''; inp.classList.toggle('hidden', !!soloConfirmar); }
  const btn=gId('modal-rol-confirm-ok');
  if(btn) btn.onclick=async ()=>{ const v=inp?inp.value.trim():''; closeModal('modal-rol-confirm'); await onAceptar(v); };
}
window._modalRolPregunta = _modalRolPregunta;
/* ---- Roles propios y rol por modulo ---- */
function _rolesCatalogo(){ return Array.isArray(appState.rolesCatalogo) ? appState.rolesCatalogo : []; }
function _rellenarSelectRoles(sel, actual){
  if(!sel) return;
  if(!sel.options){ if(actual) sel.value = actual; return; }
  const base = ['master','administrador','consulta'];
  const extras = _rolesCatalogo().filter(r=>!base.includes(String(r.nombre||'').toLowerCase())).map(r=>String(r.nombre));
  const vals = base.concat(extras);
  if (actual && !vals.includes(actual)) vals.push(actual);
  sel.innerHTML = vals.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
  if (actual) sel.value = actual;
}
function _rolFijo(n){ return ['master','administrador','consulta'].includes(String(n||'').toLowerCase()); }

function renderRolesPropiosPanel(){
  const wrap = gId('accesos-roles-lista'); if(!wrap) return;
  const propios = _rolesCatalogo().filter(r=>!_rolFijo(r.nombre));
  if(!propios.length){ wrap.innerHTML = '<span class="text-[11px]" style="color:#8A847C">No hay roles propios. Crea uno para configurarlo en la matriz.</span>'; return; }
  wrap.innerHTML = propios.map(r=>{
    const n = esc(String(r.nombre||''));
    return `<span class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px]" style="border-color:#D7DEE6;background:#F7F5F1;color:#17243B">
      <i class="fa-solid fa-id-badge" style="color:#2F5D8A"></i><b>${n}</b>
      <button type="button" onclick="editarRolPropio('${n}')" class="ml-1 text-amber-700 hover:text-amber-900" title="Renombrar"><i class="fa-solid fa-pen"></i></button>
      <button type="button" onclick="eliminarRolPropio('${n}')" class="text-rose-700 hover:text-rose-900" title="Eliminar"><i class="fa-solid fa-trash"></i></button>
    </span>`;
  }).join('');
}

function _refrescarRolesEnUI(){
  renderRolesPropiosPanel();
  ['panel-matriz-rol','panel-matriz-rol-prod'].forEach(id=>{
    const sel=gId(id); if(!sel) return;
    const actual=sel.value;
    const base=(id==='panel-matriz-rol-prod') ? ['administrador','consulta'] : ['administrador','consulta'];
    const extras=_rolesCatalogo().filter(r=>!_rolFijo(r.nombre)).map(r=>String(r.nombre));
    const vals=base.concat(extras);
    vals.forEach(n=>{ if(!Array.from(sel.options).some(o=>o.value===n)){ const o=document.createElement('option'); o.value=n; o.textContent=n+' (propio)'; sel.appendChild(o); } });
    Array.from(sel.options).forEach(o=>{ if(!base.includes(o.value) && !_rolesCatalogo().some(r=>String(r.nombre).toLowerCase()===o.value.toLowerCase())) o.remove(); });
    if(actual && Array.from(sel.options).some(o=>o.value===actual)) sel.value=actual;
  });
  if (typeof renderRolesPorModulo === 'function' && gId('usr-rol-modulos-body')) renderRolesPorModulo();
}

async function crearRolPropio(){
  _modalRolPregunta('Nuevo rol', 'Nombre del nuevo rol (nace sin permisos):', '', async(nombre)=>{ if(!nombre) return;
  const r = await fetch('/api/roles',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({nombre})});
  const d = await r.json().catch(()=>null);
  if(!r.ok) return showToast((d&&d.error)||'No se pudo crear el rol','error');
  await cargarCatalogoRoles();
  _refrescarRolesEnUI();
    showToast('Rol creado sin permisos. Configúralo en la matriz.');
  });
}
async function editarRolPropio(nombreArg){
  let viejo = nombreArg || gId('usr-rol')?.value;
  if(!viejo || _rolFijo(viejo)) return showToast('Los roles fijos no se pueden renombrar','error');
  _modalRolPregunta('Renombrar rol', 'Nuevo nombre para el rol "'+viejo+'":', viejo, async(nombre)=>{
    if(!nombre || nombre===viejo) return;
    const row = _rolesCatalogo().find(r=>String(r.nombre).toLowerCase()===String(viejo).toLowerCase());
    if(!row) return showToast('Rol no encontrado','error');
    const r = await fetch('/api/roles',{method:'PATCH',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:row.id,nombre})});
    const d = await r.json().catch(()=>null);
    if(!r.ok) return showToast((d&&d.error)||'No se pudo renombrar','error');
    await cargarCatalogoRoles(); _refrescarRolesEnUI(); showToast('Rol renombrado');
  });
}
async function eliminarRolPropio(nombreArg){
  let nombre = nombreArg || gId('usr-rol')?.value;
  if(!nombre || _rolFijo(nombre)) return showToast('Los roles fijos no se pueden eliminar','error');
  _modalRolPregunta('Eliminar rol', 'Eliminar el rol "'+nombre+'"? Se bloqueará si tiene usuarios asignados.', '', async()=>{
    const row = _rolesCatalogo().find(r=>String(r.nombre).toLowerCase()===String(nombre).toLowerCase());
    if(!row) return showToast('Rol no encontrado','error');
    const r = await fetch('/api/roles',{method:'DELETE',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:row.id})});
    const d = await r.json().catch(()=>null);
    if(!r.ok) return showToast((d&&d.error)||'No se pudo eliminar','error');
    await cargarCatalogoRoles(); _refrescarRolesEnUI(); showToast('Rol eliminado');
  }, true);
}
async function cargarCatalogoRoles(){
  try {
    const r = await fetch('/api/roles',{credentials:'include'});
    const d = await r.json().catch(()=>null);
    if(r.ok && d && Array.isArray(d.roles)) { appState.rolesCatalogo = d.roles; _refrescarRolesEnUI(); }
  } catch(e){}
}

function _modulosParaRol(){
  return Array.isArray(PRODUCT_MODULES_UI) ? PRODUCT_MODULES_UI : (Array.isArray(PRODUCT_MODULES) ? PRODUCT_MODULES : [{key:'mod_produccion',name:'Producción'},{key:'mod_ventas',name:'Ventas'},{key:'mod_nomina',name:'Nómina'}]);
}
function _modIdParaKey(key){
  const m = {mod_produccion:'usr-mod-produccion', mod_ventas:'usr-mod-ventas', mod_nomina:'usr-mod-nomina'};
  return m[key] || ('usr-mod-' + String(key||'').replace(/^mod_/, ''));
}
function _toggleRolModulo(key){
  const cb = gId(_modIdParaKey(key));
  const sel = document.querySelector('#usr-rol-modulos-body select[data-urm-mod="'+CSS.escape(String(key))+'"]');
  if(!sel) return;
  const on = !!(cb && cb.checked);
  sel.classList.toggle('hidden', !on);
  sel.disabled = !on;
  if(!on) sel.value = '(usar rol global)';
}
function renderRolesPorModulo(){
  const cont = gId('usr-rol-modulos-body'); if(!cont) return;
  const uid = Number(gId('usr-id')?.value || 0);
  const asignados = Array.isArray(appState.usuarioRolModulo) ? appState.usuarioRolModulo : [];
  const opts = ['(usar rol global)','master','administrador','consulta'].concat(_rolesCatalogo().filter(r=>!_rolFijo(r.nombre)).map(r=>String(r.nombre)));
  // preservar estado actual (checkboxes/selects) antes de re-renderizar
  const prev = {};
  _modulosParaRol().forEach(m=>{
    const cb = gId(_modIdParaKey(m.key));
    const sel = document.querySelector('#usr-rol-modulos-body select[data-urm-mod="'+CSS.escape(String(m.key))+'"]');
    prev[m.key] = { checked: cb ? !!cb.checked : null, rol: sel ? sel.value : null };
  });
  cont.innerHTML = _modulosParaRol().map(m=>{
    const idMod = _modIdParaKey(m.key);
    const asignado = (asignados.find(x=>Number(x.usuario_id)===uid && x.modulo===m.key)||{}).rol || '';
    const prevRol = prev[m.key] ? prev[m.key].rol : null;
    const actual = (prevRol && prevRol !== '(usar rol global)') ? prevRol : (asignado || '(usar rol global)');
    const prevChecked = prev[m.key] ? prev[m.key].checked : null;
    const checked = prevChecked !== null ? prevChecked : (actual !== '(usar rol global)' ? true : !!(gId(idMod)?.checked));
    const selHidden = checked ? '' : 'hidden';
    const dis = checked ? '' : 'disabled';
    return `<div class="flex items-center gap-2">
      <label class="flex items-center gap-2 min-w-0 flex-1">
        <input type="checkbox" id="${esc(idMod)}" class="w-4 h-4 rounded border-slate-700 shrink-0" ${checked?'checked':''} onchange="_toggleRolModulo('${esc(m.key)}')">
        <span class="text-slate-300 truncate">${esc(m.name)}</span>
      </label>
      <select data-urm-mod="${esc(m.key)}" class="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] text-white w-40 max-w-[45%] ${selHidden}" ${dis}>${opts.map(o=>`<option value="${esc(o)}" ${o===actual?'selected':''}>${esc(o)}</option>`).join('')}</select>
    </div>`;
  }).join('');
}
async function _cargarAccesosModulosUsuario(id){
  try {
    const r = await fetch('/api/accesos',{credentials:'include'});
    const d = await r.json().catch(()=>null);
    if(r.ok && d){
      if(Array.isArray(d.usuarioRolModulo)) appState.usuarioRolModulo = d.usuarioRolModulo;
      if(Array.isArray(d.rows)) appState.accesosProducto = d.rows;
      if(Array.isArray(d.roles)) appState.rolesCatalogo = d.roles;
      _rellenarSelectRoles(gId('usr-rol'), gId('usr-rol')?.value);
      const rows = Array.isArray(d.rows) ? d.rows : (appState.accesosProducto||[]);
      const set = (mod, idEl) => {
        const row = rows.find(x=>Number(x.usuario_id)===Number(id) && x.modulo===mod);
        const cb=gId(idEl); if(cb) cb.checked = !!(row && (row.puede_ver===1||row.puede_ver===true||row.puede_ver==='1'));
      };
      set('mod_produccion','usr-mod-produccion');
      set('mod_ventas','usr-mod-ventas');
      set('mod_nomina','usr-mod-nomina');
      renderRolesPorModulo();
    }
  } catch(e){}
}
async function guardarRolesPorModulo(id){
  const uid = Number(id || gId('usr-id')?.value || 0); if(!uid) return;
  const selects = Array.from(document.querySelectorAll('#usr-rol-modulos-body select[data-urm-mod]'));
  const rows = selects.map(s=>{
    const mod = s.getAttribute('data-urm-mod');
    const cb = gId(_modIdParaKey(mod));
    const activo = cb ? !!cb.checked : true;
    return {usuario_id:uid, modulo:mod, rol:(activo ? s.value : '(usar rol global)')};
  }).filter(r=>r.rol && r.rol!=='(usar rol global)');
  const r = await fetch('/api/accesos',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({usuarioRolModulo:rows})});
  if(!r.ok){ const d=await r.json().catch(()=>null); showToast((d&&d.error)||'Error guardando roles por modulo','error'); }
}
window._toggleRolModulo = _toggleRolModulo;
window.renderRolesPropiosPanel = renderRolesPropiosPanel;
window._refrescarRolesEnUI = _refrescarRolesEnUI;
window.crearRolPropio=crearRolPropio; window.editarRolPropio=editarRolPropio; window.eliminarRolPropio=eliminarRolPropio;
window.cargarCatalogoRoles=cargarCatalogoRoles; window.renderRolesPorModulo=renderRolesPorModulo;