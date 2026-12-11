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

    tbody.innerHTML = appState.usuarios.map(u => {
        let rolBadge = '';
        let modulosTxt = '';
        const puedeGestionar = _puedeGestionarUsuarioObjetivo(u);

        if (u.rol === 'master') {
            rolBadge = `<span class="bg-emerald-950 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded text-[10px] font-bold"><i class="fa-solid fa-shield-halved mr-1"></i>Master (Total + Licencias)</span>`;
            modulosTxt = `<span class="text-emerald-300">Acceso total (${MODULOS_PERMISOS.length}/${MODULOS_PERMISOS.length} m?dulos) + Licencias</span>`;
        } else if (u.rol === 'administrador') {
            rolBadge = `<span class="bg-indigo-950 text-indigo-300 border border-indigo-800 px-2 py-0.5 rounded text-[10px] font-bold"><i class="fa-solid fa-user-gear mr-1"></i>Administrador (Empresa)</span>`;
            modulosTxt = `<span class="text-slate-300">${contarModulosVisibles('administrador')}/${MODULOS_PERMISOS.length} m?dulos visibles</span>`;
        } else {
            rolBadge = `<span class="bg-sky-950 text-sky-300 border border-sky-800 px-2 py-0.5 rounded text-[10px] font-semibold"><i class="fa-solid fa-eye mr-1"></i>Consulta / Auditor</span>`;
            modulosTxt = `<span class="text-sky-300/80">${contarModulosVisibles('consulta')}/${MODULOS_PERMISOS.length} m?dulos visibles</span>`;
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
    gId('usr-rol').value = 'consulta';
    // Admin no puede crear master
    const rolSel = gId('usr-rol');
    if (rolSel) { Array.from(rolSel.options).forEach(o => { o.disabled = (appState.usuarioActual?.rol !== 'master' && o.value === 'master'); }); }
    gId('usr-activo').checked = true;
    ['usr-mod-produccion','usr-mod-ventas','usr-mod-nomina'].forEach(id=>{ const cb=gId(id); if(cb) cb.checked=false; });
    gId('modal-usr-titulo').innerText = 'Nuevo Usuario';
    openModal('modal-usuario');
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
    gId('usr-clave').value = u.clave;
    gId('usr-rol').value = u.rol;
    gId('usr-activo').checked = u.activo;
    const rolSel = gId('usr-rol');
    if (rolSel) { Array.from(rolSel.options).forEach(o => { o.disabled = (appState.usuarioActual?.rol !== 'master' && o.value === 'master'); }); if (rolSel.options[rolSel.selectedIndex]?.disabled) rolSel.value = 'consulta'; }
    ['usr-mod-produccion','usr-mod-ventas','usr-mod-nomina'].forEach(mid=>{ const cb=gId(mid); if(cb) cb.checked=false; });
    gId('modal-usr-titulo').innerText = `Editar Usuario: ${u.usuario}`;
    openModal('modal-usuario');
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

    if (!nom || !log || !cla) return showToast('Complete todos los campos requeridos', 'error');

    const repetido = appState.usuarios.find(
        u => u.usuario.toLowerCase() === log && String(u.id) !== String(id)
    );
    if (repetido) return showToast('Ese nombre de usuario ya está en uso', 'error');

    const usuarioData = { nombre: nom, usuario: log, clave: cla, rol: rol, activo: act };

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
