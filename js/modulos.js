/* js/modulos.js - selector de módulos y gestión de accesos (master) */
const PRODUCT_MODULES_UI = [
  { key:'mod_nomina', name:'Nómina', desc:'RRHH, asistencia, nómina, vacaciones y reportes.', icon:'fa-solid fa-users', status:'active', num:'01' },
  { key:'mod_ventas', name:'Ventas', desc:'Pedidos, clientes y cobros. (Próximamente)', icon:'fa-solid fa-cash-register', status:'soon', num:'02' },
  { key:'mod_produccion', name:'Producción', desc:'Órdenes y control de planta. (Próximamente)', icon:'fa-solid fa-industry', status:'soon', num:'03' },
];

function moduloEstado(key){
  const mods = appState.modulos || (appState.usuarioActual && appState.usuarioActual.modulos) || {};
  const m = mods[key];
  if (m) return { ver: !!m.ver, escribir: !!m.escribir, status: m.status || (key==='mod_nomina'?'active':'soon') };
  // Compatibilidad: sin filas/sin datos => default por rol solo para n?mina; ventas/producci?n cerrados
  const rol = (appState.usuarioActual && appState.usuarioActual.rol) || 'consulta';
  if (key === 'mod_nomina') {
    if (rol === 'master' || rol === 'administrador') return { ver:true, escribir:true, status:'active' };
    if (rol === 'consulta') return { ver:true, escribir:false, status:'active' };
  }
  return { ver:false, escribir:false, status:'soon' };
}

function renderSelectorModulos(){
  const wrap = gId('modulos-cards'); if(!wrap) return;
  const u = appState.usuarioActual || {};
  const name = gId('modulos-user-name'); if(name) name.textContent = `${u.nombre || u.usuario || 'Usuario'} (${u.rol||''})`;
  const panel = gId('modulos-admin-panel'); if(panel) panel.classList.toggle('hidden', u.rol !== 'master');

  wrap.innerHTML = PRODUCT_MODULES_UI.map(mod => {
    const st = moduloEstado(mod.key);
    const active = mod.status === 'active';
    const canEnter = active && st.ver;
    const locked = active && !st.ver;
    const soon = !active;
    const badge = soon ? '<span class="pill" style="background:#F3EEE6;color:#6F6A63;border-color:#DDD4C8"><span class="dot" style="background:#8A847C"></span>Próximamente</span>'
      : locked ? '<span class="pill warn"><span class="dot"></span>Sin acceso</span>'
      : st.escribir ? '<span class="pill ok"><span class="dot"></span>Acceso escritura</span>'
      : '<span class="pill"><span class="dot"></span>Solo lectura</span>';
    const action = canEnter
      ? `<button onclick="entrarModuloNomina()" class="bg-sky-600 text-white text-xs px-4 py-2.5 rounded-full font-bold">Entrar <i class="fa-solid fa-arrow-right ml-1"></i></button>`
      : soon ? `<button disabled class="text-xs px-4 py-2.5 rounded-full font-bold" style="background:#EEE8DF;color:#8A847C;border:1px solid #DDD4C8;cursor:not-allowed">Próximamente</button>`
      : `<button disabled class="text-xs px-4 py-2.5 rounded-full font-bold" style="background:#FBEAEC;color:#C23A4A;border:1px solid #F2C9CE;cursor:not-allowed">Bloqueado</button>`;
    return `
      <div class="bg-white border rounded-2xl p-5" style="border-color:rgba(23,36,59,.08);box-shadow:0 2px 8px rgba(23,36,59,.06);opacity:${(locked||soon)?'.92':'1'}">
        <div class="flex items-start justify-between gap-3 mb-4">
          <div class="brand-mark" style="width:42px;height:42px"><i class="${mod.icon}" style="font-size:16px"></i></div>
          <span style="font-family:'Playfair Display',Georgia,serif;font-size:28px;color:#CFC6BA;line-height:1">${mod.num}</span>
        </div>
        <div class="eyebrow"><span class="dot"></span>Módulo</div>
        <h3 class="text-2xl font-bold mb-2" style="letter-spacing:-.03em;color:#17243B">${mod.name}</h3>
        <p class="text-sm mb-5" style="color:#6F6A63;min-height:42px">${mod.desc}</p>
        <div class="flex items-center justify-between gap-3 flex-wrap">
          ${badge}
          ${action}
        </div>
      </div>`;
  }).join('');

  if(u.rol === 'master') cargarMatrizAccesos();
}

let _accesosData = { users: [], rows: [] };
let _accesosModulo = 'mod_nomina';

function _accDefault(rol, modulo){
  if (modulo === 'mod_nomina') {
    if (rol === 'master' || rol === 'administrador') return { puede_ver:1, puede_crear:1, puede_editar:1, puede_borrar:1, puede_imprimir:1, puede_firmar:1, _src:'default' };
    if (rol === 'consulta') return { puede_ver:1, puede_crear:0, puede_editar:0, puede_borrar:0, puede_imprimir:0, puede_firmar:0, _src:'default' };
  }
  return { puede_ver:0, puede_crear:0, puede_editar:0, puede_borrar:0, puede_imprimir:0, puede_firmar:0, _src:'default' };
}

function _accRowFor(user, modulo){
  const row = (_accesosData.rows||[]).find(x => Number(x.usuario_id)===Number(user.id) && x.modulo===modulo);
  if(row) return { puede_ver:+row.puede_ver||0, puede_crear:+row.puede_crear||0, puede_editar:+row.puede_editar||0, puede_borrar:+row.puede_borrar||0, puede_imprimir:+row.puede_imprimir||0, puede_firmar:+row.puede_firmar||0, _src:'explicit' };
  return _accDefault(user.rol, modulo);
}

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
    const tag = soon ? '<span class="text-[10px] font-semibold" style="color:#8A847C">(Próximamente)</span>' : (selected ? '<span class="text-[10px]" style="color:#D7E6F5">Activo</span>' : '');
    return `<button type="button" ${dis} onclick="seleccionarModuloAccesos('${m.key}')" class="${base}" style="${style}"><i class="${m.icon}"></i><span>${m.name}</span>${tag}</button>`;
  }).join('');
  const ctx = gId('accesos-mod-context');
  const mod = PRODUCT_MODULES_UI.find(x=>x.key===_accesosModulo);
  if(ctx) ctx.innerHTML = mod ? `Módulo seleccionado: <b style="color:#17243B">${mod.name}</b> ${mod.status!=='active'?'<span class="pill" style="margin-left:6px;background:#F3EEE6;color:#6F6A63;border-color:#DDD4C8">Próximamente</span>':''}` : '';
}

function seleccionarModuloAccesos(key){
  const mod = PRODUCT_MODULES_UI.find(x=>x.key===key);
  if(!mod || mod.status !== 'active') return; // deshabilitadas (Ventas/Producción)
  _accesosModulo = key;
  renderPillsAccesos();
  renderMatrizAccesosModulo();
}

function _accSyncInheritance(box){
  const row = box.closest('tr'); if(!row) return;
  const g = n => row.querySelector('[data-acc-f="'+n+'"]');
  const ver=g('puede_ver'), crear=g('puede_crear'), editar=g('puede_editar'), borrar=g('puede_borrar');
  const name = box.dataset.accF;
  if(name==='puede_borrar' && borrar.checked){ editar.checked=true; crear.checked=true; ver.checked=true; }
  if(name==='puede_editar'){ if(editar.checked){ crear.checked=true; ver.checked=true; } else { borrar.checked=false; } }
  if(name==='puede_crear'){ if(crear.checked){ ver.checked=true; } else { editar.checked=false; borrar.checked=false; } }
  if(name==='puede_ver'){ if(!ver.checked){ crear.checked=false; editar.checked=false; borrar.checked=false; } }
}

function renderMatrizAccesosModulo(){
  const tbody = gId('tabla-accesos-modulos'); if(!tbody) return;
  const users = _accesosData.users || [];
  const modulo = _accesosModulo;
  if(!users.length){ tbody.innerHTML = '<tr><td colspan="9" class="p-4 text-center text-slate-400">Sin usuarios</td></tr>'; return; }
  tbody.innerHTML = users.map(u => {
    const eff = _accRowFor(u, modulo);
    const ro = (u.rol === 'master');
    const src = ro ? '<span class="pill" style="padding:3px 8px;font-size:10px;background:#EAF2FA;color:#2F5D8A;border-color:#C9D9EA">Total</span>'
      : (eff._src==='explicit' ? '<span class="pill" style="padding:3px 8px;font-size:10px;background:#EAF7EE;color:#2F7A4B;border-color:#CBE6D3">Explícita</span>'
      : '<span class="pill" style="padding:3px 8px;font-size:10px;background:#F3EEE6;color:#6F6A63;border-color:#DDD4C8">Por defecto</span>');
    const chk = (field) => {
      const checked = ro ? true : !!eff[field];
      const dis = ro ? 'disabled' : '';
      return `<input type="checkbox" ${checked?'checked':''} ${dis} data-acc-user="${u.id}" data-acc-mod="${modulo}" data-acc-f="${field}" onchange="_accSyncInheritance(this);_accMarkDirty(this)" style="width:16px;height:16px;accent-color:#2F5D8A;cursor:${ro?'not-allowed':'pointer'}">`;
    };
    const note = ro ? '<div class="text-[10px] mt-1" style="color:#6F6A63">El master no se restringe aquí</div>' : '';
    return `<tr class="border-t border-slate-100" data-acc-row="${u.id}">
      <td class="p-3"><div class="font-semibold text-slate-800">${u.nombre||u.usuario}</div><div class="text-[10px] text-slate-400">${u.usuario}</div>${note}</td>
      <td class="p-3"><span class="pill" style="padding:3px 8px;font-size:10px">${u.rol}</span></td>
      <td class="p-3 text-center">${chk('puede_ver')}</td>
      <td class="p-3 text-center">${chk('puede_crear')}</td>
      <td class="p-3 text-center">${chk('puede_editar')}</td>
      <td class="p-3 text-center">${chk('puede_borrar')}</td>
      <td class="p-3 text-center">${chk('puede_imprimir')}</td>
      <td class="p-3 text-center">${chk('puede_firmar')}</td>
      <td class="p-3 text-center">${src}</td>
    </tr>`;
  }).join('');
}

function _accMarkDirty(el){
  const row = el && el.closest('tr');
  if(row){ const c = row.querySelector('td:last-child'); if(c) c.innerHTML = '<span class="pill" style="padding:3px 8px;font-size:10px;background:#FFF7E6;color:#9A6700;border-color:#F2D48A">Pendiente</span>'; }
  const b = gId('btn-guardar-accesos-mod'); if(b){ b.dataset.dirty='1'; b.textContent='Guardar permisos del módulo *'; }
}

async function cargarMatrizAccesos(){
  const tbody = gId('tabla-accesos-modulos'); if(!tbody) return;
  tbody.innerHTML = '<tr><td colspan="9" class="p-4 text-center text-slate-400">Cargando...</td></tr>';
  try{
    const r = await fetch('/api/accesos', {credentials:'include'});
    const d = await r.json();
    if(!r.ok){ tbody.innerHTML = `<tr><td colspan="9" class="p-4 text-center text-rose-500">${d.error||'Error'}</td></tr>`; return; }
    _accesosData = { users: d.users || [], rows: d.rows || [] };
    renderPillsAccesos();
    renderMatrizAccesosModulo();
  }catch(e){ tbody.innerHTML = `<tr><td colspan="9" class="p-4 text-center text-rose-500">Error de conexión</td></tr>`; }
}

async function guardarAccesosModuloActual(){
  const modulo = _accesosModulo;
  const mod = PRODUCT_MODULES_UI.find(x=>x.key===modulo);
  if(!mod || mod.status !== 'active'){ showToast('Módulo no disponible','error'); return; }
  const btn = gId('btn-guardar-accesos-mod');
  const rows = [];
  document.querySelectorAll('#tabla-accesos-modulos tr[data-acc-row]').forEach(tr => {
    const uid = Number(tr.getAttribute('data-acc-row'));
    const user = (_accesosData.users||[]).find(u=>Number(u.id)===uid);
    if(!user || user.rol==='master') return; // master no se restringe
    const get = f => !!tr.querySelector('[data-acc-f="'+f+'"]')?.checked;
    rows.push({ usuario_id: uid, puede_ver:get('puede_ver'), puede_crear:get('puede_crear'), puede_editar:get('puede_editar'), puede_borrar:get('puede_borrar'), puede_imprimir:get('puede_imprimir'), puede_firmar:get('puede_firmar') });
  });
  if(!rows.length){ showToast('No hay filas para guardar'); return; }
  const prev = btn ? btn.textContent : '';
  if(btn){ btn.disabled=true; btn.textContent='Guardando...'; }
  try{
    const r = await fetch('/api/accesos', {method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ modulo, rows })});
    const d = await r.json();
    if(!r.ok) throw new Error(d.error||'Error');
    showToast('Permisos guardados: '+(mod.name||modulo));
    // refrescar para reflejar origen expl?cito
    await cargarMatrizAccesos();
    // mantener m?dulo seleccionado
    _accesosModulo = modulo;
    renderPillsAccesos();
    renderMatrizAccesosModulo();
    const b2 = gId('btn-guardar-accesos-mod'); if(b2){ b2.dataset.dirty=''; b2.textContent='Guardar permisos del módulo'; b2.disabled=false; }
  }catch(e){ showToast('No se pudo guardar: '+(e.message||e),'error'); if(btn){ btn.disabled=false; btn.textContent=prev||'Guardar permisos del módulo'; } }
}

// Compat: guardado individual (ya no se usa en UI, se conserva)
async function guardarAccesoModulo(usuarioId, modulo, el){
  const row = el.closest('tr') || el.closest('td');
  const get = f => !!row.querySelector('[data-acc-f="'+f+'"]')?.checked;
  const payload = { usuario_id: usuarioId, modulo, puede_ver:get('puede_ver'), puede_crear:get('puede_crear'), puede_editar:get('puede_editar'), puede_borrar:get('puede_borrar'), puede_imprimir:get('puede_imprimir'), puede_firmar:get('puede_firmar') };
  try{
    const r = await fetch('/api/accesos', {method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)});
    const d = await r.json();
    if(!r.ok) throw new Error(d.error||'Error');
    showToast('Acceso actualizado');
  }catch(e){ showToast('No se pudo guardar acceso', 'error'); }
}

function abrirModalCrearUsuarioModulos(){
  if(typeof openModal==='function' && gId('modal-usuario')){
    ['usr-id','usr-nombre','usr-login','usr-clave'].forEach(id=>{ const el=gId(id); if(el) el.value=''; });
    const rol=gId('usr-rol'); if(rol) rol.value='consulta';
    const act=gId('usr-activo'); if(act) act.checked=true;
    const t=gId('modal-usr-titulo'); if(t) t.innerHTML='<i class="fa-solid fa-user-shield text-indigo-400 mr-2"></i> Crear usuario';
    openModal('modal-usuario');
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
    showToast('Usuario creado. Asigna sus módulos en la matriz.');
    cargarMatrizAccesos();
  }catch(e){ showToast('No se pudo crear usuario: '+e.message,'error'); }
}

window.renderSelectorModulos = renderSelectorModulos;
window.cargarMatrizAccesos = cargarMatrizAccesos;
window.guardarAccesoModulo = guardarAccesoModulo;
window.abrirModalCrearUsuarioModulos = abrirModalCrearUsuarioModulos;
window.seleccionarModuloAccesos = seleccionarModuloAccesos;
window.guardarAccesosModuloActual = guardarAccesosModuloActual;
window._accSyncInheritance = _accSyncInheritance;
window._accMarkDirty = _accMarkDirty;
