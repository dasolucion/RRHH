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

async function cargarMatrizAccesos(){
  const tbody = gId('tabla-accesos-modulos'); if(!tbody) return;
  tbody.innerHTML = '<tr><td colspan="6" class="p-4 text-center text-slate-400">Cargando...</td></tr>';
  try{
    const r = await fetch('/api/accesos', {credentials:'include'});
    const d = await r.json();
    if(!r.ok){ tbody.innerHTML = `<tr><td colspan="6" class="p-4 text-center text-rose-500">${d.error||'Error'}</td></tr>`; return; }
    const rows = d.rows || [];
    const users = d.users || [];
    tbody.innerHTML = users.map(u => {
      const cell = (mod) => {
        const row = rows.find(x => Number(x.usuario_id)===Number(u.id) && x.modulo===mod);
        const ver = row ? Number(row.puede_ver)===1 : (u.rol==='master' || (mod==='mod_nomina'));
        const esc = row ? (Number(row.puede_crear)||Number(row.puede_editar)||Number(row.puede_borrar))===1 : (u.rol!=='consulta' && mod==='mod_nomina');
        const ro = (u.rol==='master');
        const chk = (type,val) => `<label class="inline-flex items-center gap-1 mr-2 text-[11px]"><input type="checkbox" ${val?'checked':''} ${ro?'disabled':''} onchange="guardarAccesoModulo(${u.id},'${mod}',this)" data-acc-user="${u.id}" data-acc-mod="${mod}" data-acc-type="${type}"> ${type}</label>`;
        if(ro) return '<span class="text-[11px] text-slate-400">Total</span>';
        return `<div class="flex justify-center flex-wrap">${chk('leer',ver)}${chk('escribir',esc)}</div>`;
      };
      return `<tr class="border-t border-slate-100">
        <td class="p-3"><div class="font-semibold text-slate-800">${u.nombre||u.usuario}</div><div class="text-[10px] text-slate-400">${u.usuario}</div></td>
        <td class="p-3"><span class="pill" style="padding:3px 8px;font-size:10px">${u.rol}</span></td>
        <td class="p-3 text-center">${cell('mod_nomina')}</td>
        <td class="p-3 text-center">${cell('mod_ventas')}</td>
        <td class="p-3 text-center">${cell('mod_produccion')}</td>
        <td class="p-3 text-right"><span class="text-[10px] text-slate-400">ID ${u.id}</span></td>
      </tr>`;
    }).join('');
  }catch(e){ tbody.innerHTML = `<tr><td colspan="6" class="p-4 text-center text-rose-500">Error de conexión</td></tr>`; }
}

async function guardarAccesoModulo(usuarioId, modulo, el){
  const row = el.closest('td');
  const leer = row.querySelector('[data-acc-type="leer"]')?.checked;
  let escribir = row.querySelector('[data-acc-type="escribir"]')?.checked;
  if(escribir && !leer){ row.querySelector('[data-acc-type="leer"]').checked = true; }
  if(!row.querySelector('[data-acc-type="leer"]').checked){ row.querySelector('[data-acc-type="escribir"]').checked = false; escribir=false; }
  const payload = { usuario_id: usuarioId, modulo, ver: row.querySelector('[data-acc-type="leer"]').checked, escribir: row.querySelector('[data-acc-type="escribir"]').checked };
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
