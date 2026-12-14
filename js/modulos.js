/* js/modulos.js - selector de módulos y gestión de accesos (master) */
// Recursos visuales reales (PNG extraídos de JPG). Ventas/Producción quedan preparados para cuando se activen.
const BOCA_ASSETS = {
  flor: 'assets/marca/flor-cafeto-blanco.png',
  marca: 'assets/marca/marca-bocanada-completa.png',
  sello: 'assets/marca/sello-no-es-de-tu-abuela.png',
  cafeteraA: 'assets/marca/cafetera-limpia-01-brand.png',
  cafeteraB: 'assets/marca/cafetera-esqueleto-blanca.png',
  cafeteraC: 'assets/marca/cafetera-voladora-limpia-03-brand.png', // Ventas (preparado)
  cafeteraD: 'assets/marca/taza-cara-limpia-03-brand.png'
};
const PRODUCT_MODULES_UI = [
  { key:'mod_ventas', name:'Ventas', desc:'Clientes, productos y catálogos comerciales.', icon:'fa-solid fa-cash-register', status:'active', num:'01', art: BOCA_ASSETS.cafeteraC },
  { key:'mod_produccion', name:'Producción', desc:'Recepción de café y selección de café verde.', icon:'fa-solid fa-industry', status:'active', num:'02', art: BOCA_ASSETS.cafeteraD },
  { key:'mod_nomina', name:'Nómina', desc:'RRHH, asistencia, nómina, vacaciones y reportes.', icon:'fa-solid fa-users', status:'active', num:'03', art: BOCA_ASSETS.cafeteraA },
];

function moduloEstado(key){
  const mods = appState.modulos || (appState.usuarioActual && appState.usuarioActual.modulos) || {};
  const m = mods[key];
  if (m) return { ver: !!m.ver, escribir: !!m.escribir, status: m.status || (key==='mod_nomina'?'active':'soon') };
  // Compatibilidad: sin filas/sin datos => default por rol.
  const rol = (appState.usuarioActual && appState.usuarioActual.rol) || 'consulta';
  if (key === 'mod_nomina') {
    if (rol === 'master' || rol === 'administrador') return { ver:true, escribir:true, status:'active' };
    if (rol === 'consulta') return { ver:true, escribir:false, status:'active' };
  }
  // Ventas/Producci?n: activos para master/admin aunque no exista fila en m?dulos.
  if ((key === 'mod_ventas' || key === 'mod_produccion') && (rol === 'master' || rol === 'administrador')) {
    return { ver:true, escribir:true, status:'active' };
  }
  return { ver:false, escribir:false, status:'soon' };
}

function _modulosAccesiblesUsuario() {
  return PRODUCT_MODULES_UI
    .map(mod => ({ mod, st: moduloEstado(mod.key) }))
    .filter(x => x.mod.status === 'active' && x.st && x.st.ver);
}

function renderSelectorModulos(opts){
  const wrap = gId('modulos-cards'); if(!wrap) return;
  const u = appState.usuarioActual || {};
  const name = gId('modulos-user-name'); if(name) name.textContent = `${u.nombre || u.usuario || 'Usuario'} (${u.rol||''})`;
  const panel = gId('modulos-admin-panel'); if(panel) panel.classList.toggle('hidden', !(u.rol === 'master' || u.rol === 'administrador'));

  const accesibles = _modulosAccesiblesUsuario();
  const visibles = accesibles.map(x => x.mod); // mostrar SOLO m?dulos permitidos

  // Auto-entrar si solo hay 1 m?dulo accesible (o 1 asignado por rol de m?dulo).
  const skipAuto = !!(opts && opts.skipAutoEnter) || window.__skipAutoEnterModuloOnce === true;
  if (window.__skipAutoEnterModuloOnce) window.__skipAutoEnterModuloOnce = false;
  const rpm = (u && u.rolPorModulo) || appState.rolPorModulo || {};
  const preferidos = accesibles.filter(x => rpm && rpm[x.mod.key]);
  const candidatosAuto = preferidos.length > 0 ? preferidos : accesibles;
  if (!skipAuto && candidatosAuto.length === 1) {
    const only = candidatosAuto[0].mod.key;
    const fn = only === 'mod_nomina' ? 'entrarModuloNomina' : (only === 'mod_ventas' ? 'entrarModuloVentas' : (only === 'mod_produccion' ? 'entrarModuloProduccion' : null));
    if (fn && typeof window[fn] === 'function') { setTimeout(() => window[fn](), 0); return; }
  }

  if (!visibles.length) {
    wrap.innerHTML = '<div class="bg-white border rounded-2xl p-6 text-sm" style="border-color:#E6E0D8;color:#6F6A63">No tienes m?dulos asignados. Solicita acceso a un administrador.</div>';
  } else {
    wrap.innerHTML = visibles.map(mod => {
      const st = moduloEstado(mod.key);
      const canEnter = mod.status === 'active' && st.ver;
      const badge = st.escribir ? '<span class="pill ok"><span class="dot"></span>Acceso escritura</span>' : '<span class="pill"><span class="dot"></span>Solo lectura</span>';
      const enterFn = mod.key === 'mod_nomina' ? 'entrarModuloNomina()' : (mod.key === 'mod_ventas' ? 'entrarModuloVentas()' : (mod.key === 'mod_produccion' ? 'entrarModuloProduccion()' : ''));
      const action = canEnter
        ? `<button onclick="${enterFn}" class="bg-sky-600 text-white text-xs px-4 py-2.5 rounded-full font-bold">Entrar <i class="fa-solid fa-arrow-right ml-1"></i></button>`
        : `<button disabled class="text-xs px-4 py-2.5 rounded-full font-bold" style="background:#FBEAEC;color:#C23A4A;border:1px solid #F2C9CE;cursor:not-allowed">Bloqueado</button>`;
      return `
        <div class="bg-white border rounded-2xl p-5" style="border-color:rgba(23,36,59,.08);box-shadow:0 2px 8px rgba(23,36,59,.06)">
          <div class="flex items-start justify-between gap-3 mb-2">
            <div class="brand-mark" style="width:42px;height:42px"><i class="${mod.icon}" style="font-size:16px"></i></div>
            <span style="font-family:'Playfair Display',Georgia,serif;font-size:28px;color:#CFC6BA;line-height:1">${mod.num}</span>
          </div>
          ${mod.art ? `<div class="modulo-art"><img src="${mod.art}" alt="Ilustraci?n de ${mod.name}" loading="lazy" /></div>` : ''}
          <div class="eyebrow"><span class="dot"></span>M?dulo</div>
          <h3 class="text-2xl font-bold mb-2" style="letter-spacing:-.03em;color:#17243B">${mod.name}</h3>
          <p class="text-sm mb-5" style="color:#6F6A63;min-height:42px">${mod.desc}</p>
          <div class="flex items-center justify-between gap-3 flex-wrap">
            ${badge}
            ${action}
          </div>
        </div>`;
    }).join('');
  }

  if(u.rol === 'master' || u.rol === 'administrador') cargarMatrizAccesos();
}

let _accesosModulo = 'mod_nomina';

function renderPillsAccesos(){
  const wrap = gId('accesos-mod-pills'); if(!wrap) return;
  wrap.innerHTML = PRODUCT_MODULES_UI.map(m => {
    const selected = _accesosModulo === m.key;
    const soon = m.status !== 'active';
    const base = 'px-3 py-2 rounded-full text-xs font-bold border transition inline-flex items-center gap-2 ';
    const style = selected
      ? 'background:#2F5D8A;color:#fff;border-color:#2F5D8A;box-shadow:0 2px 8px rgba(47,93,138,.25);'
      : soon
        ? 'background:#F3EEE6;color:#8A847C;border-color:#DDD4C8;cursor:not-allowed;opacity:.95;'
        : 'background:#fff;color:#42566D;border-color:#D7DEE6;';
    const dis = soon ? 'disabled' : '';
    const tag = soon ? '<span class="text-[10px] font-semibold" style="color:#8A847C">(Pr\u00f3ximamente)</span>' : (selected ? '<span class="text-[10px]" style="color:#D7E6F5">Activo</span>' : '');
    return `<button type="button" ${dis} onclick="seleccionarModuloAccesos('${m.key}')" class="${base}" style="${style}"><i class="${m.icon}"></i><span>${m.name}</span>${tag}</button>`;
  }).join('');
}

let _accesosData = { users: [], rows: [], modules: [], moduleFunctions: {} };

async function cargarAccesosProducto() {
  try {
    const r = await fetch('/api/accesos', { credentials: 'include' });
    const d = await r.json().catch(()=>null);
    if (r.ok && d) {
      _accesosData.users = Array.isArray(d.users) ? d.users : [];
      _accesosData.rows = Array.isArray(d.rows) ? d.rows : [];
      _accesosData.modules = Array.isArray(d.modules) ? d.modules : [];
      _accesosData.moduleFunctions = d.moduleFunctions || d.MODULES || {};
      if (Array.isArray(d.usuarioRolModulo)) appState.usuarioRolModulo = d.usuarioRolModulo;
      if (Array.isArray(d.roles)) { appState.rolesCatalogo = d.roles; if(typeof _refrescarRolesEnUI==='function') _refrescarRolesEnUI(); else if(typeof renderRolesPropiosPanel==='function') renderRolesPropiosPanel(); }
      if (typeof renderTablaUsuarios === 'function') renderTablaUsuarios();
    }
  } catch (e) { console.warn('accesos:', e); }
}

function _accRow(usuarioId, modulo) {
  return (_accesosData.rows || []).find(r => Number(r.usuario_id) === Number(usuarioId) && r.modulo === modulo) || null;
}
function _accVal(usuarioId, modulo, perm) {
  const row = _accRow(usuarioId, modulo);
  if (!row) return false;
  const v = row['puede_' + perm];
  return v === true || v === 1 || v === '1';
}
function _renderAccesosUsersTable(modKey, tbodyId) {
  const tbody = gId(tbodyId); if (!tbody) return;
  const showInactivos = !!(gId('accesos-ver-inactivos') && gId('accesos-ver-inactivos').checked);
  const actorRol = (appState.usuarioActual && appState.usuarioActual.rol) || '';
  const users = (_accesosData.users || []).filter(u => {
    const rol = String(u.rol||'').toLowerCase();
    if (rol === 'master') return false;
    const activo = (u.activo === true || u.activo === 1 || u.activo === '1' || u.activo === undefined);
    if (!showInactivos && !activo) return false;
    return true;
  });
  const perms = PERMISOS_COLUMNAS.map(p=>p.key);
  tbody.innerHTML = users.map(u => {
    const checks = perms.map(p => {
      const checked = _accVal(u.id, modKey, p);
      return '<td class="p-2.5 text-center"><input type="checkbox" data-acc-user="'+u.id+'" data-acc-mod="'+modKey+'" data-acc-perm="'+p+'" '+(checked?'checked':'')+' class="w-4 h-4 rounded border-slate-300 cursor-pointer" style="accent-color:#2F5D8A"></td>';
    }).join('');
    const rol = u.rol || 'consulta';
    const activo = (u.activo === true || u.activo === 1 || u.activo === '1');
    const estado = activo
      ? '<span class="px-2 py-0.5 rounded text-[10px] font-semibold" style="background:#E8F5EE;color:#2E7D57">Activo</span>'
      : '<span class="px-2 py-0.5 rounded text-[10px] font-semibold" style="background:#F3EEE6;color:#8A847C">Inactivo</span>';
    const puedeGestionar = (actorRol === 'master') || (actorRol === 'administrador' && rol.toLowerCase() !== 'master');
    const gestionar = puedeGestionar
      ? '<button onclick="editarUsuarioDesdeAccesos('+u.id+')" class="text-[11px] font-semibold px-2 py-1 rounded border" style="border-color:#D7DEE6;color:#2F5D8A">Gestionar</button>'
      : '<span class="text-[10px]" style="color:#8A847C">-</span>';
    return '<tr class="hover:bg-slate-50 '+(activo?'':'opacity-60')+'"><td class="p-2.5 font-semibold text-xs" style="color:#17243B">'+(u.nombre||u.usuario||'')+'<div class="text-[10px] font-normal" style="color:#6F6A63">'+(u.usuario||'')+'</div></td><td class="p-2.5 text-[11px]" style="color:#42566D">'+rol+'</td><td class="p-2.5 text-center">'+estado+'</td>'+checks+'<td class="p-2.5 text-center">'+gestionar+'</td></tr>';
  }).join('') || '<tr><td colspan="10" class="p-3 text-center text-slate-400">No hay usuarios.</td></tr>';
}
function _renderAccesosFunciones(modKey) {
  const wrap = gId('accesos-modulo-funciones-wrap');
  const cont = gId('accesos-modulo-funciones');
  if (!wrap || !cont) return;
  const funcs = (_accesosData.moduleFunctions && _accesosData.moduleFunctions[modKey]) || [];
  if (!funcs.length) { wrap.classList.add('hidden'); cont.innerHTML=''; return; }
  wrap.classList.remove('hidden');
  const perms = PERMISOS_COLUMNAS.map(p=>p.key);
  const showInactivos = !!(gId('accesos-ver-inactivos') && gId('accesos-ver-inactivos').checked);
  const actorRol = (appState.usuarioActual && appState.usuarioActual.rol) || '';
  cont.innerHTML = funcs.map(fn => {
    const rows = (_accesosData.users||[]).filter(u=>{
      const rol = String(u.rol||'').toLowerCase();
      if (rol==='master') return false;
      const activo = (u.activo === true || u.activo === 1 || u.activo === '1' || u.activo === undefined);
      if (!showInactivos && !activo) return false;
      return true;
    }).map(u=>{
      const checks = perms.map(p=>{
        const checked=_accVal(u.id, fn.key, p);
        return '<td class="p-2 text-center"><input type="checkbox" data-acc-user="'+u.id+'" data-acc-mod="'+fn.key+'" data-acc-perm="'+p+'" '+(checked?'checked':'')+' class="w-4 h-4 rounded border-slate-300 cursor-pointer" style="accent-color:#2F5D8A"></td>';
      }).join('');
      const activo = (u.activo === true || u.activo === 1 || u.activo === '1');
      const estado = activo ? '<span class="text-[10px]" style="color:#2E7D57">Activo</span>' : '<span class="text-[10px]" style="color:#8A847C">Inactivo</span>';
      const rol = String(u.rol||'consulta').toLowerCase();
      const puedeGestionar = (actorRol === 'master') || (actorRol === 'administrador' && rol !== 'master');
      const gestionar = puedeGestionar ? '<button onclick="editarUsuarioDesdeAccesos('+u.id+')" class="text-[10px] font-semibold" style="color:#2F5D8A">Gestionar</button>' : '<span class="text-[10px]" style="color:#8A847C">-</span>';
      return '<tr class="border-t border-slate-100 '+(activo?'':'opacity-60')+'"><td class="p-2.5 text-xs" style="color:#17243B">'+(u.nombre||u.usuario||'')+'</td><td class="p-2 text-center">'+estado+'</td>'+checks+'<td class="p-2 text-center">'+gestionar+'</td></tr>';
    }).join('');
    return '<div class="border border-slate-200 rounded-xl bg-white overflow-hidden">'+
      '<div class="px-3 py-2 border-b border-slate-100 text-xs font-bold" style="color:#17243B">'+fn.name+' <span class="font-normal text-[10px]" style="color:#6F6A63">('+fn.key+')</span></div>'+
      '<div class="overflow-x-auto"><table class="w-full text-left text-xs min-w-[780px]"><thead><tr class="text-[10px] uppercase tracking-wider" style="background:#F7F5F1;color:#5C6F82"><th class="p-2.5">Usuario</th><th class="p-2.5 text-center">Estado</th>'+perms.map(p=>'<th class="p-2.5 text-center">'+p+'</th>').join('')+'<th class="p-2.5 text-center">Gestión</th></tr></thead><tbody>'+
      (rows || '<tr><td colspan="9" class="p-2.5 text-center text-slate-400">No hay usuarios.</td></tr>')+
      '</tbody></table></div></div>';
  }).join('');
}

function renderAccesosModuloProducto() {
  const mod = PRODUCT_MODULES_UI.find(x=>x.key===_accesosModulo);
  const t = gId('accesos-modulo-titulo'); if (t) t.textContent = mod ? mod.name : _accesosModulo;
  const t2 = gId('accesos-modulo-titulo-rol'); if (t2) t2.textContent = mod ? mod.name : _accesosModulo;
  // Vista por rol (default) o por usuario (secundaria)
  if (_accesosVistaProd === 'rol') {
    renderMatrizRolesProducto();
  } else {
    _renderAccesosUsersTable(_accesosModulo, 'accesos-modulo-users-body');
    _renderAccesosFunciones(_accesosModulo);
  }
}

async function guardarAccesosModuloProducto() {
  const keys = [_accesosModulo];
  const funcs = (_accesosData.moduleFunctions && _accesosData.moduleFunctions[_accesosModulo]) || [];
  funcs.forEach(f=>keys.push(f.key));
  const perms = PERMISOS_COLUMNAS.map(p=>p.key);
  let saved = 0;
  for (const modKey of keys) {
    const users = (_accesosData.users||[]).filter(u=>String(u.rol||'').toLowerCase()!=='master');
    const rows = users.map(u => {
      const row = { usuario_id: u.id };
      perms.forEach(p=>{
        const cb = document.querySelector('input[data-acc-user="'+u.id+'"][data-acc-mod="'+modKey+'"][data-acc-perm="'+p+'"]');
        row['puede_'+p] = !!(cb && cb.checked);
      });
      return row;
    });
    const r = await fetch('/api/accesos', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ modulo: modKey, rows }) });
    const d = await r.json().catch(()=>null);
    if (!r.ok) { showToast((d && d.error) || 'Error guardando accesos de '+modKey, 'error'); return; }
    saved += (d && d.saved) || 0;
  }
  showToast('Accesos guardados ('+saved+' filas)');
  await cargarAccesosProducto();
  renderAccesosModuloProducto();
}

async function seleccionarModuloAccesos(key){
  const mod = PRODUCT_MODULES_UI.find(x=>x.key===key);
  if(!mod || mod.status !== 'active') return;
  _accesosModulo = key;
  renderPillsAccesos();
  const nomina = gId('accesos-panel-nomina');
  const soon = gId('accesos-panel-soon');
  const panel = gId('accesos-panel-ventas');
  if(nomina) nomina.classList.toggle('hidden', key !== 'mod_nomina');
  if(soon) soon.classList.add('hidden');
  if(panel) panel.classList.toggle('hidden', key === 'mod_nomina');
  if (key !== 'mod_nomina') {
    if (!(_accesosData.users || []).length) { try { await cargarAccesosProducto(); } catch(e) { console.warn('accesos:', e); } }
    // Por defecto mostrar matriz por rol (igual que Nómina); vista por usuario queda como secundaria
    cambiarVistaAccesosProducto(_accesosVistaProd || 'rol');
  }
}

async function cargarMatrizAccesos(){
  // Fuente original: roles_permisos (rol + modulo/subm?dulo) como la matriz de Usuarios.
  try { if (typeof cargarRolesPermisos === 'function') await cargarRolesPermisos(); } catch(e) { console.warn('roles_permisos:', e); }
  try { await cargarAccesosProducto(); } catch(e) { console.warn('accesos_producto:', e); }
  renderPillsAccesos();
  const sel = gId('panel-matriz-rol');
  renderMatrizPermisosPanel(sel ? sel.value : 'administrador');
  renderUsuariosActivosPanel();
  if (_accesosModulo !== 'mod_nomina') {
    cambiarVistaAccesosProducto(_accesosVistaProd || 'rol');
  }
}

function renderMatrizPermisosPanel(rol){
  const tbody = gId('panel-matriz-body'); if(!tbody) return;
  const isMaster = rol === 'master';
  tbody.innerHTML = MODULOS_PERMISOS.map(m => {
    const dbRow = (appState.rolesPermisos||[]).find(p => p.rol === rol && p.modulo === m.key);
    const def = (PERMISOS_DEFAULT_POR_ROL[rol] && PERMISOS_DEFAULT_POR_ROL[rol][m.key]) || {};
    const getVal = (perm) => dbRow ? (dbRow[`puede_${perm}`] === true || dbRow[`puede_${perm}`] === 1 || dbRow[`puede_${perm}`] === '1') : def[perm] === true;
    const checks = PERMISOS_COLUMNAS.map(p => {
      const checked = isMaster ? true : getVal(p.key);
      return `<td class="p-2.5 text-center">
        <input type="checkbox"
          data-matriz-rol="${rol}"
          data-matriz-modulo="${m.key}"
          data-matriz-perm="${p.key}"
          ${checked ? 'checked' : ''}
          ${isMaster ? 'disabled' : ''}
          class="w-4 h-4 rounded border-slate-300 cursor-pointer disabled:opacity-50" style="accent-color:#2F5D8A">
      </td>`;
    }).join('');
    return `<tr class="hover:bg-slate-50 ${isMaster ? 'opacity-70' : ''}">
      <td class="p-2.5">
        <div class="flex items-center gap-2">
          <i class="fa-solid ${m.icon} text-xs w-4 text-center" style="color:#2F5D8A"></i>
          <span class="font-semibold text-xs" style="color:#17243B">${m.label}</span>
        </div>
      </td>
      ${checks}
    </tr>`;
  }).join('');
}

function renderMatrizPermisosPanelConDefaults(rol){
  const tbody = gId('panel-matriz-body'); if(!tbody) return;
  tbody.innerHTML = MODULOS_PERMISOS.map(m => {
    const def = (PERMISOS_DEFAULT_POR_ROL[rol] && PERMISOS_DEFAULT_POR_ROL[rol][m.key]) || {};
    const checks = PERMISOS_COLUMNAS.map(p => {
      const checked = def[p.key] === true;
      return `<td class="p-2.5 text-center">
        <input type="checkbox" data-matriz-rol="${rol}" data-matriz-modulo="${m.key}" data-matriz-perm="${p.key}" ${checked ? 'checked' : ''} class="w-4 h-4 rounded border-slate-300 cursor-pointer" style="accent-color:#2F5D8A">
      </td>`;
    }).join('');
    return `<tr class="hover:bg-slate-50">
      <td class="p-2.5"><div class="flex items-center gap-2"><i class="fa-solid ${m.icon} text-xs w-4 text-center" style="color:#2F5D8A"></i><span class="font-semibold text-xs" style="color:#17243B">${m.label}</span></div></td>
      ${checks}
    </tr>`;
  }).join('');
}

function restaurarPermisosDefaultPanel(){
  const rol = gId('panel-matriz-rol')?.value;
  if (!rol || rol === 'master') return;
  if (!confirm(`?Restaurar los permisos por defecto del rol "${rol}"?\n\nNo se guardará hasta presionar "Guardar Matriz".`)) return;
  renderMatrizPermisosPanelConDefaults(rol);
  showToast('Defaults cargados en pantalla. Presione "Guardar Matriz" para aplicarlos.');
}

async function guardarMatrizPermisosPanel(){
  const rol = gId('panel-matriz-rol')?.value;
  if (!rol || rol === 'master') {
    return showToast('El rol Master no puede modificarse (siempre tiene acceso total)', 'error');
  }
  const rows = [];
  MODULOS_PERMISOS.forEach(m => {
    const row = { rol, modulo: m.key };
    PERMISOS_COLUMNAS.forEach(p => {
      const cb = document.querySelector(`input[data-matriz-rol="${rol}"][data-matriz-modulo="${m.key}"][data-matriz-perm="${p.key}"]`);
      row[`puede_${p.key}`] = cb ? cb.checked === true : false;
    });
    rows.push(row);
  });
  if (rows.length === 0) return showToast('No hay módulos para guardar', 'error');

  const resultado = await safeQuery(
    apiClient.from('roles_permisos').upsert(rows, { onConflict: 'rol,modulo' }).select(),
    'upsert_roles_permisos'
  );

  if (!Array.isArray(appState.rolesPermisos)) appState.rolesPermisos = [];
  appState.rolesPermisos = appState.rolesPermisos.filter(p => p.rol !== rol);
  rows.forEach(r => appState.rolesPermisos.push({ ...r }));
  try { lsSet('nomina_roles_permisos', JSON.stringify(appState.rolesPermisos)); } catch (e) {}

  if (resultado && Array.isArray(resultado) && resultado.length > 0) {
    try { if (typeof cargarRolesPermisos === 'function') await cargarRolesPermisos(); } catch (e) { console.warn('[Permisos] No se pudo recargar desde BD, usando memoria local:', e); }
  }
  if (typeof aplicarPermisosSegunRol === 'function') aplicarPermisosSegunRol();

  if (resultado && Array.isArray(resultado) && resultado.length > 0) {
    showToast(`Matriz de permisos actualizada para "${rol}"`);
  } else {
    showToast(`Matriz guardada LOCAL para "${rol}" (sin respuesta BD, revise conexión)`, 'error');
  }
}

function abrirModalCrearUsuarioModulos(){
  const modal = gId('modal-usuario');
  if(typeof openModal==='function' && modal){
    if (modal.parentElement !== document.body) document.body.appendChild(modal);
    modal.style.zIndex = '9999';
    ['usr-id','usr-nombre','usr-login','usr-clave'].forEach(id=>{ const el=gId(id); if(el) el.value=''; });
    const rol=gId('usr-rol'); if(rol){ rol.value='consulta'; if(rol.options) Array.from(rol.options).forEach(o=>{ o.disabled = (appState.usuarioActual?.rol !== 'master' && o.value==='master'); }); }
    const act=gId('usr-activo'); if(act) act.checked=true;
    const t=gId('modal-usr-titulo'); if(t) t.innerHTML='<i class="fa-solid fa-user-shield text-indigo-400 mr-2"></i> Crear usuario';
    if (typeof renderRolesPorModulo === 'function') renderRolesPorModulo();
    ['usr-mod-produccion','usr-mod-ventas','usr-mod-nomina'].forEach(id=>{ const cb=gId(id); if(cb){ cb.checked=false; if(typeof _toggleRolModulo==='function') _toggleRolModulo(id.replace('usr-mod-','mod_')); } });
    openModal('modal-usuario');
    if (typeof cargarCatalogoRoles === 'function') cargarCatalogoRoles().then(()=>{ if(typeof _cargarAccesosModulosUsuario==='function') _cargarAccesosModulosUsuario(0); else if(typeof renderRolesPorModulo==='function') renderRolesPorModulo(); });
    setTimeout(()=>{ const n=gId('usr-nombre'); if(n) n.focus(); },100);
    return;
  }
  const nombre = prompt('Nombre del usuario:'); if(!nombre) return;
  const usuario = prompt('Usuario (login):'); if(!usuario) return;
  const clave = prompt('Clave temporal:'); if(!clave) return;
  const rol = prompt('Rol (master/administrador/consulta):','consulta') || 'consulta';
  crearUsuarioRapido({nombre,usuario,clave,rol});
}

function generarClaveTemporal(){
  const chars='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#';
  let out=''; for(let i=0;i<12;i++) out+=chars[Math.floor(Math.random()*chars.length)];
  const el=gId('usr-clave'); if(el){ el.value=out; el.type='text'; }
  showToast('Clave temporal generada');
}
async function copiarClaveTemporal(){
  const el=gId('usr-clave'); const v=el?el.value:'';
  if(!v){ showToast('No hay clave para copiar','error'); return; }
  try{ await navigator.clipboard.writeText(v); showToast('Clave copiada'); }
  catch(e){ el.select(); document.execCommand('copy'); showToast('Clave copiada'); }
}
window.generarClaveTemporal=generarClaveTemporal;
window.copiarClaveTemporal=copiarClaveTemporal;

async function crearUsuarioRapido(payload){
  try{
    const r = await fetch('/api/db/usuarios', {method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const d = await r.json();
    if(!r.ok) throw new Error(d.error||'Error');
    showToast('Usuario creado. Asigna sus m\u00f3dulos en la matriz.');
    cargarMatrizAccesos();
  }catch(e){ showToast('No se pudo crear usuario: '+e.message,'error'); }
}

window.renderSelectorModulos = renderSelectorModulos;
window.cargarMatrizAccesos = cargarMatrizAccesos;
window.abrirModalCrearUsuarioModulos = abrirModalCrearUsuarioModulos;
window.seleccionarModuloAccesos = seleccionarModuloAccesos;
window.renderMatrizPermisosPanel = renderMatrizPermisosPanel;
window.restaurarPermisosDefaultPanel = restaurarPermisosDefaultPanel;
window.guardarMatrizPermisosPanel = guardarMatrizPermisosPanel;
window.guardarAccesoModulo = function(){};
function renderUsuariosActivosPanel() {
  const tbody = gId('accesos-usuarios-body'); if (!tbody) return;
  const showInactivos = !!(gId('accesos-ver-inactivos') && gId('accesos-ver-inactivos').checked);
  const actorRol = (appState.usuarioActual && appState.usuarioActual.rol) || '';
  const users = (_accesosData.users || []).filter(u => {
    const activo = (u.activo === true || u.activo === 1 || u.activo === '1');
    if (!showInactivos && !activo) return false;
    return true;
  });
  tbody.innerHTML = users.map(u => {
    const rol = String(u.rol || 'consulta').toLowerCase();
    const activo = (u.activo === true || u.activo === 1 || u.activo === '1');
    const estado = activo
      ? '<span class="px-2 py-0.5 rounded text-[10px] font-semibold" style="background:#E8F5EE;color:#2E7D57">Activo</span>'
      : '<span class="px-2 py-0.5 rounded text-[10px] font-semibold" style="background:#F3EEE6;color:#8A847C">Inactivo</span>';
    const puedeGestionar = (actorRol === 'master') || (actorRol === 'administrador' && rol !== 'master');
    const acciones = !puedeGestionar
      ? '<span class="text-[10px]" style="color:#8A847C"><i class="fa-solid fa-lock mr-1"></i>Solo master</span>'
      : '<div class="flex items-center gap-2 justify-end">'+
          '<button onclick="editarUsuarioDesdeAccesos('+u.id+')" class="text-[11px] font-semibold px-2 py-1 rounded border" style="border-color:#D7DEE6;color:#2F5D8A">Editar</button>'+
          '<button onclick="toggleUsuarioDesdeAccesos('+u.id+')" class="text-[11px] font-semibold px-2 py-1 rounded border" style="border-color:#D7DEE6;color:'+(activo?'#9A6700':'#2E7D57')+'">'+(activo?'Desactivar':'Activar')+'</button>'+
          (rol !== 'master' ? '<button onclick="eliminarUsuarioDesdeAccesos('+u.id+')" class="text-[11px] font-semibold px-2 py-1 rounded border" style="border-color:#F2C9CE;color:#C23A4A">Eliminar</button>' : '')+
        '</div>';
    return '<tr class="hover:bg-slate-50 '+(activo?'':'opacity-60')+'">'+
      '<td class="p-2.5 text-xs" style="color:#17243B"><div class="font-semibold">'+(u.nombre||'')+'</div><div class="text-[10px]" style="color:#6F6A63">'+(u.usuario||'')+'</div></td>'+
      '<td class="p-2.5 text-[11px]" style="color:#42566D">'+rol+'</td>'+
      '<td class="p-2.5 text-center">'+estado+'</td>'+
      '<td class="p-2.5 text-right">'+acciones+'</td>'+
    '</tr>';
  }).join('') || '<tr><td colspan="4" class="p-3 text-center text-slate-400">No hay usuarios.</td></tr>';
}

async function editarUsuarioDesdeAccesos(id) {
  if (typeof editarUsuario === 'function') editarUsuario(id);
  if (typeof _cargarAccesosModulosUsuario === 'function') await _cargarAccesosModulosUsuario(id);
}
async function toggleUsuarioDesdeAccesos(id) {
  const u = (_accesosData.users||[]).find(x => Number(x.id) === Number(id));
  if (!u) return;
  if (typeof toggleEstadoUsuario === 'function') await toggleEstadoUsuario(id, !!(u.activo===true||u.activo===1||u.activo==='1'));
  await cargarAccesosProducto();
  renderUsuariosActivosPanel();
  renderAccesosModuloProducto();
}
async function eliminarUsuarioDesdeAccesos(id) {
  if (typeof eliminarUsuario === 'function') await eliminarUsuario(id);
  await cargarAccesosProducto();
  renderUsuariosActivosPanel();
  renderAccesosModuloProducto();
}
function toggleVerInactivosAccesos() {
  renderUsuariosActivosPanel();
  renderAccesosModuloProducto();
}

window.renderUsuariosActivosPanel = renderUsuariosActivosPanel;
window.editarUsuarioDesdeAccesos = editarUsuarioDesdeAccesos;
window.toggleUsuarioDesdeAccesos = toggleUsuarioDesdeAccesos;
window.eliminarUsuarioDesdeAccesos = eliminarUsuarioDesdeAccesos;
// --- Matriz por ROL para Ventas/Producción (igual que Nómina) + vista por usuario secundaria ---
let _accesosVistaProd = 'rol'; // 'rol' | 'usuario'

function cambiarVistaAccesosProducto(vista){
  _accesosVistaProd = (vista === 'usuario') ? 'usuario' : 'rol';
  const rolWrap = gId('accesos-prod-rol-wrap');
  const usrWrap = gId('accesos-prod-usuario-wrap');
  if (rolWrap) rolWrap.classList.toggle('hidden', _accesosVistaProd !== 'rol');
  if (usrWrap) usrWrap.classList.toggle('hidden', _accesosVistaProd !== 'usuario');
  const bRol = gId('accesos-vista-rol-btn');
  const bUsr = gId('accesos-vista-usuario-btn');
  const on = 'background:#2F5D8A;color:#fff;border-color:#2F5D8A;box-shadow:0 2px 8px rgba(47,93,138,.18);';
  const off = 'background:#fff;color:#42566D;border-color:#D7DEE6;';
  if (bRol) bRol.style.cssText = (_accesosVistaProd==='rol' ? on : off);
  if (bUsr) bUsr.style.cssText = (_accesosVistaProd==='usuario' ? on : off);
  if (_accesosVistaProd === 'rol') renderMatrizRolesProducto();
  else { _renderAccesosUsersTable(_accesosModulo, 'accesos-modulo-users-body'); _renderAccesosFunciones(_accesosModulo); }
}
function _funcsModuloActual(){
  return (_accesosData.moduleFunctions && _accesosData.moduleFunctions[_accesosModulo]) || [];
}
function renderMatrizRolesProducto(rol){
  const tbody = gId('panel-matriz-prod-body'); if(!tbody) return;
  const sel = gId('panel-matriz-rol-prod');
  const r = rol || (sel ? sel.value : 'administrador');
  if (sel && rol) sel.value = rol;
  const funcs = _funcsModuloActual();
  const isMaster = r === 'master';
  if (!funcs.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="p-3 text-center text-slate-400">Sin secciones para este m\u00f3dulo.</td></tr>';
    return;
  }
  tbody.innerHTML = funcs.map(fn => {
    const dbRow = (appState.rolesPermisos||[]).find(p => p.rol === r && p.modulo === fn.key);
    const def = (r === 'administrador') ? {ver:true,crear:true,editar:true,borrar:true,imprimir:true,firmar:true}
      : (r === 'consulta') ? {ver:true,crear:false,editar:false,borrar:false,imprimir:true,firmar:false,sensorial:false,documento:true}
      : {ver:true,crear:true,editar:true,borrar:true,imprimir:true,firmar:true,sensorial:true,documento:true};
    const getVal = (perm) => dbRow ? (dbRow['puede_'+perm] === true || dbRow['puede_'+perm] === 1 || dbRow['puede_'+perm] === '1') : def[perm] === true;
    const checks = PERMISOS_COLUMNAS.map(p => {
      const checked = isMaster ? true : getVal(p.key);
      return '<td class="p-2.5 text-center">'
        + '<input type="checkbox" data-matriz-prod-rol="'+r+'" data-matriz-prod-mod="'+fn.key+'" data-matriz-prod-perm="'+p.key+'" '+(checked?'checked':'')+' '+(isMaster?'disabled':'')+' class="w-4 h-4 rounded border-slate-300 cursor-pointer disabled:opacity-50" style="accent-color:#2F5D8A">'
        + '</td>';
    }).join('');
    return '<tr class="hover:bg-slate-50 '+(isMaster?'opacity-70':'')+'">'
      + '<td class="p-2.5"><div class="flex items-center gap-2"><i class="fa-solid '+(fn.icon||'fa-circle')+' text-xs w-4 text-center" style="color:#2F5D8A"></i><span class="font-semibold text-xs" style="color:#17243B">'+fn.name+'</span><span class="text-[10px] font-normal" style="color:#8A847C">('+fn.key+')</span></div></td>'
      + checks + '</tr>';
  }).join('');
}
async function guardarMatrizRolesProducto(){
  const sel = gId('panel-matriz-rol-prod');
  const rol = sel ? sel.value : null;
  if (!rol || rol === 'master') return showToast('El rol Master no puede modificarse (siempre tiene acceso total)', 'error');
  const funcs = _funcsModuloActual();
  if (!funcs.length) return showToast('No hay secciones para guardar', 'error');
  const rows = [];
  funcs.forEach(fn => {
    const row = { rol, modulo: fn.key };
    PERMISOS_COLUMNAS.forEach(p => {
      const cb = document.querySelector('input[data-matriz-prod-rol="'+rol+'"][data-matriz-prod-mod="'+fn.key+'"][data-matriz-prod-perm="'+p.key+'"]');
      row['puede_'+p.key] = cb ? cb.checked === true : false;
    });
    rows.push(row);
  });
  const resultado = await safeQuery(
    apiClient.from('roles_permisos').upsert(rows, { onConflict: 'rol,modulo' }).select(),
    'upsert_roles_permisos_producto'
  );
  if (!Array.isArray(appState.rolesPermisos)) appState.rolesPermisos = [];
  appState.rolesPermisos = appState.rolesPermisos.filter(p => !(p.rol === rol && rows.some(r => r.modulo === p.modulo)));
  rows.forEach(r => appState.rolesPermisos.push({ ...r }));
  try { lsSet('nomina_roles_permisos', JSON.stringify(appState.rolesPermisos)); } catch (e) {}
  if (resultado && Array.isArray(resultado) && resultado.length > 0) {
    try { if (typeof cargarRolesPermisos === 'function') await cargarRolesPermisos(); } catch (e) { console.warn('[Permisos] recarga:', e); }
  }
  if (typeof aplicarPermisosSegunRol === 'function') aplicarPermisosSegunRol();
  const nombreMod = (_accesosModulo === 'mod_ventas') ? 'Ventas' : (_accesosModulo === 'mod_produccion' ? 'Producción' : 'Módulo');
  showToast((resultado && Array.isArray(resultado) && resultado.length > 0)
    ? 'Matriz de '+nombreMod+' actualizada para "'+rol+'"'
    : 'Matriz guardada LOCAL para "'+rol+'" (sin respuesta BD, revise conexión)',
    (resultado && Array.isArray(resultado) && resultado.length > 0) ? 'success' : 'error');
}

window.toggleVerInactivosAccesos = toggleVerInactivosAccesos;
window.guardarAccesosModuloProducto = guardarAccesosModuloProducto;
window.cargarAccesosProducto = cargarAccesosProducto;
window.cambiarVistaAccesosProducto = cambiarVistaAccesosProducto;
window.renderMatrizRolesProducto = renderMatrizRolesProducto;
window.guardarMatrizRolesProducto = guardarMatrizRolesProducto;
