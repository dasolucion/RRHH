window.addEventListener('unhandledrejection', function(e){ try{ console.error('Unhandled rejection:', e.reason); if(typeof showToast==='function') showToast('Error: '+((e.reason&&e.reason.message)||e.reason||'desconocido'),'error'); }catch(_){} });
var _prodSacosLegacyBase = { sacos: 0, kg: 0 };
/* js/produccion.js - Producción V1 (P1): Recepción de café + Selección café verde */
window.appState = window.appState || {};
appState.prodRecepciones = appState.prodRecepciones || [];
appState.prodSelecciones = appState.prodSelecciones || [];

function _prodFnRow(modulo) {
  const uid = Number((appState.usuarioActual && appState.usuarioActual.id) || 0);
  const urm = (appState.usuarioRolModulo || []).find(x => Number(x.usuario_id) === uid && x.modulo === modulo && x.rol);
  if (urm) {
    const fila = (appState.rolesPermisos || []).find(r => r.modulo === modulo && String(r.rol||'').toLowerCase() === String(urm.rol).toLowerCase() && !r.usuario_id);
    if (fila) return fila;
    return { __cerrado: true };
  }
  const rol = String((appState.usuarioActual && appState.usuarioActual.rol) || '').toLowerCase();
  const rows = Array.isArray(appState.rolesPermisos) ? appState.rolesPermisos : [];
  return rows.find(r => r.modulo === modulo && Number(r.usuario_id || 0) === uid && uid > 0)
      || rows.find(r => r.modulo === modulo && !r.usuario_id && String(r.rol||'').toLowerCase() === rol)
      || null;
}
function _prodFnVal(modulo, key) {
  const rol = String((appState.usuarioActual && appState.usuarioActual.rol) || '').toLowerCase();
  if (rol === 'master') return true;
  const row = _prodFnRow(modulo);
  if (row && row.__cerrado) return false;
  if (!row) {
    // sin fila: heredar permisos del modulo Produccion (compatibilidad)
    const mods = (appState.usuarioActual && appState.usuarioActual.modulos) || appState.modulos || {};
    const m = mods.mod_produccion || {};
    if (key === 'ver') return !!m.ver;
    if (key === 'crear' || key === 'editar') return !!m.escribir;
    if (key === 'borrar') return rol === 'administrador' ? true : !!m.borrar;
    if (key === 'sensorial') return !!m.escribir;
    if (key === 'documento') return !!m.ver;
    return false;
  }
  const v = row['puede_' + key];
  return v === true || v === 1 || v === '1' || v === 'true';
}
function _prodPuede(accion) {
  const rol = String((appState.usuarioActual && appState.usuarioActual.rol) || '').toLowerCase();
  if (rol === 'master') return true;
  const ver = _prodFnVal('prod_fn_recepcion', 'ver');
  const crear = _prodFnVal('prod_fn_recepcion', 'crear');
  const editar = _prodFnVal('prod_fn_recepcion', 'editar');
  const borrar = _prodFnVal('prod_fn_recepcion', 'borrar');
  const sensorial = _prodFnVal('prod_fn_recepcion', 'sensorial');
  const documento = _prodFnVal('prod_fn_recepcion', 'documento');
  if (accion === 'ver') return ver || crear || editar || borrar || sensorial || documento;
  if (accion === 'crear') return crear || editar || borrar;
  if (accion === 'editar') return editar || borrar;
  if (accion === 'borrar') return borrar;
  if (accion === 'sensorial') return sensorial;
  if (accion === 'documento') return documento;
  return false;
}

function _prodPuedeAprobar() {
  const rol = String((appState.usuarioActual && appState.usuarioActual.rol) || '').toLowerCase();
  return rol === 'master' || rol === 'administrador';
}

function _prodGetTiposCafe() {
  const p = appState.parametros || {};
  const arr = Array.isArray(p.prod_tipos_cafe) ? p.prod_tipos_cafe : [];
  return arr.map(x => String(x || '').trim()).filter(Boolean);
}

function _prodSetTiposCafe(arr) {
  if (!appState.parametros) appState.parametros = {};
  appState.parametros.prod_tipos_cafe = Array.from(new Set((arr || []).map(x => String(x||'').trim()).filter(Boolean)));
}

function _prodGetTiposLavado() {
  const p = appState.parametros || {};
  const arr = Array.isArray(p.prod_tipos_lavado) ? p.prod_tipos_lavado : [];
  return arr.map(x => String(x || '').trim()).filter(Boolean);
}

function _prodSetTiposLavado(arr) {
  if (!appState.parametros) appState.parametros = {};
  appState.parametros.prod_tipos_lavado = Array.from(new Set((arr || []).map(x => String(x||'').trim()).filter(Boolean)));
}

async function _prodGuardarTiposCafe() {
  if (typeof guardarParametrosGenerales === 'function') {
    await guardarParametrosGenerales();
  }
}

function _prodGetProveedores() {
  const p = appState.parametros || {};
  const arr = Array.isArray(p.prod_proveedores) ? p.prod_proveedores : [];
  // normaliza: strings heredados -> objetos
  return arr.map(x => {
    if (typeof x === 'string') return { id: ('p_' + Math.random().toString(36).slice(2,9)), nombre: x.trim(), rif: '', telefono: '' };
    return { id: String(x.id || ('p_' + Math.random().toString(36).slice(2,9))), nombre: String(x.nombre||'').trim(), rif: String(x.rif||'').trim(), telefono: String(x.telefono||'').trim() };
  }).filter(x => x.nombre);
}
function _prodSetProveedores(arr) {
  if (!appState.parametros) appState.parametros = {};
  // dedupe por nombre (case-insensitive), conserva primero
  const seen = new Set();
  appState.parametros.prod_proveedores = (arr || []).filter(x => {
    const n = String(x.nombre||'').trim().toLowerCase();
    if (!n || seen.has(n)) return false;
    seen.add(n); return true;
  }).map(x => ({ id: String(x.id || ('p_' + Math.random().toString(36).slice(2,9))), nombre: String(x.nombre||'').trim(), rif: String(x.rif||'').trim(), telefono: String(x.telefono||'').trim() }));
}

function _prodProveedoresDesdeRecepciones() {
  const set = new Set();
  _prodGetProveedores().forEach(p => { if (p.nombre) set.add(p.nombre); });
  (appState.prodRecepciones || []).forEach(r => { const v = String(r.proveedor || '').trim(); if (v) set.add(v); });
  return Array.from(set).sort((a,b)=>a.localeCompare(b,'es'));
}

function prodCargarProveedoresTipos(selProveedor, selTipo, selLavado) {
  const provSel = gId('pr-proveedor');
  const tipoSel = gId('pr-tipo-cafe');
  const lavadoSel = gId('pr-tipo-lavado');
  const proveedores = _prodProveedoresDesdeRecepciones();
  const tipos = _prodGetTiposCafe();
  const lavados = _prodGetTiposLavado();

  if (provSel) {
    const actual = selProveedor !== undefined ? selProveedor : provSel.value;
    provSel.innerHTML = '<option value="">Seleccione proveedor...</option>' +
      proveedores.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('') +
      (actual && !proveedores.includes(actual) ? `<option value="${esc(actual)}">${esc(actual)}</option>` : '');
    if (actual) provSel.value = actual;
  }
  if (tipoSel) {
    const actualT = selTipo !== undefined ? selTipo : tipoSel.value;
    tipoSel.innerHTML = '<option value="">Seleccione tipo...</option>' +
      tipos.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('') +
      (actualT && !tipos.includes(actualT) ? `<option value="${esc(actualT)}">${esc(actualT)}</option>` : '');
    if (actualT) tipoSel.value = actualT;
  }
  if (lavadoSel) {
    const actualL = selLavado !== undefined ? selLavado : lavadoSel.value;
    lavadoSel.innerHTML = '<option value="">Seleccione lavado...</option>' +
      lavados.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('') +
      (actualL && !lavados.includes(actualL) ? `<option value="${esc(actualL)}">${esc(actualL)}</option>` : '');
    if (actualL) lavadoSel.value = actualL;
  }
}

async function prodAgregarProveedorRapido() {
  const nombre = prompt('Nombre del proveedor:');
  if (!nombre) return;
  const v = String(nombre).trim();
  if (!v) return;
  const lista = _prodGetProveedores();
  if (!lista.some(p => p.nombre.toLowerCase() === v.toLowerCase())) {
    lista.push({ id: 'p_' + Date.now().toString(36), nombre: v, rif: '', telefono: '' });
    _prodSetProveedores(lista);
    try { await _prodGuardarTiposCafe(); } catch(e) { console.warn('No se pudo guardar proveedor', e); }
  }
  prodCargarProveedoresTipos(v, undefined);
  renderProdProveedoresParametros();
  showToast('Proveedor agregado');
}

async function prodAgregarTipoCafeRapido() {
  const nombre = prompt('Nuevo tipo de café (ej: Verde, Pergamino):');
  if (!nombre) return;
  const v = String(nombre).trim();
  if (!v) return;
  const tipos = _prodGetTiposCafe();
  if (!tipos.some(t => t.toLowerCase() === v.toLowerCase())) {
    tipos.push(v);
    _prodSetTiposCafe(tipos);
    try { await _prodGuardarTiposCafe(); } catch (e) { console.warn('No se pudo guardar tipo de café en parámetros', e); }
  }
  prodCargarProveedoresTipos(undefined, v, undefined);
  showToast('Tipo de café guardado');
}

async function prodAgregarTipoLavadoRapido() {
  const nombre = prompt('Nuevo tipo de lavado (ej: Lavado, Natural, Honey):');
  if (!nombre) return;
  const v = String(nombre).trim();
  if (!v) return;
  const tipos = _prodGetTiposLavado();
  if (!tipos.some(t => t.toLowerCase() === v.toLowerCase())) {
    tipos.push(v);
    _prodSetTiposLavado(tipos);
    try { await _prodGuardarTiposCafe(); } catch (e) { console.warn('No se pudo guardar tipo de lavado en parámetros', e); }
  }
  prodCargarProveedoresTipos(undefined, undefined, v);
  showToast('Tipo de lavado guardado');
}

function prodToggleMotivoRechazo() {
  const estado = gId('pr-estado')?.value;
  const wrap = gId('pr-motivo-wrap');
  if (wrap) wrap.classList.toggle('hidden', estado !== 'No aprobado');
}

function _prodParseObs(obs) {
  const s = String(obs || '');
  const m = s.match(/^Motivo:\s*(.+?)(?:\n|$)([\s\S]*)$/);
  if (m) return { motivo: m[1].trim(), nota: (m[2] || '').replace(/^\s*Nota:\s*/, '').trim() };
  return { motivo: '', nota: s.trim() };
}

function _prodComposeObs(motivo, nota) {
  const mot = String(motivo||'').trim();
  const n = String(nota||'').trim();
  if (mot && n) return `Motivo: ${mot}\nNota: ${n}`;
  if (mot) return `Motivo: ${mot}`;
  return n;
}

async function _prodSiguienteNumero(tipo) {
  const { data } = await apiClient.from('ventas_secuencias').select('*').eq('empresa_id', 'default').eq('tipo', tipo).limit(1);
  const fila = (data || [])[0];
  if (fila) {
    const next = Number(fila.ultimo_num || 0) + 1;
    await apiClient.from('ventas_secuencias').update({ ultimo_num: next, updated_at: new Date().toISOString() }).eq('empresa_id', 'default').eq('tipo', tipo);
    return next;
  }
  return (Date.now() % 100000);
}

/* ---------------- Sacos recepción ---------------- */
let _prodSacosRows = [];
let _prodSacosLegacy = false;

function _prodSacoNuevoId() {
  return 's_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2,8);
}

function prodRenderSacosRows() {
  const tbody = gId('pr-sacos-body'); if (!tbody) return;
  if (!_prodSacosRows.length) {
    tbody.innerHTML = '<tr><td colspan="3" class="p-3 text-center text-slate-500">Sin sacos. Usa "+ Agregar saco".</td></tr>';
    prodRecalcSacos();
    return;
  }
  tbody.innerHTML = _prodSacosRows.map((r, idx) => `
    <tr class="border-t border-slate-800">
      <td class="p-2"><input type="number" min="0" step="1" value="${esc(r.nro_saco ?? '')}" oninput="prodActualizarSaco(${idx},'nro_saco',this.value)" class="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-white outline-none" placeholder="Nro"></td>
      <td class="p-2"><input type="number" min="0" step="0.01" value="${esc(r.kg ?? '')}" oninput="prodActualizarSaco(${idx},'kg',this.value)" class="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-white outline-none" placeholder="Kg"></td>
      <td class="p-2 text-right"><button type="button" onclick="prodQuitarFilaSaco(${idx})" class="text-rose-400 hover:text-rose-300 px-2 py-1" title="Quitar"><i class="fa-solid fa-trash"></i></button></td>
    </tr>`).join('');
  prodRecalcSacos();
}

function prodActualizarSaco(idx, field, value) {
  if (!_prodSacosRows[idx]) return;
  if (field === 'nro_saco') _prodSacosRows[idx].nro_saco = value === '' ? '' : parseInt(value, 10);
  if (field === 'kg') _prodSacosRows[idx].kg = value === '' ? '' : parseFloat(value);
  _prodSacosLegacy = false;
  prodRecalcSacos();
}

function prodAgregarFilaSaco(nroSugerido) {
  // Sugerencia: si hay sacos, siguiente = (máximo nro actual + 1); si no, vacío (usuario lo ingresa)
  let nro = nroSugerido;
  if (nro === undefined || nro === null || nro === '') {
    const nums = _prodSacosRows
      .map(r => (r.nro_saco !== '' && r.nro_saco !== null && r.nro_saco !== undefined && !isNaN(Number(r.nro_saco))) ? Number(r.nro_saco) : null)
      .filter(v => v !== null);
    if (nums.length) nro = Math.max(...nums) + 1;
    else nro = ''; // primera fila: usuario lo ingresa manualmente
  }
  // Nueva fila ARRIBA (prepend) para no obligar a bajar
  _prodSacosRows.unshift({ _id: _prodSacoNuevoId(), nro_saco: nro, kg: '' });
  _prodSacosLegacy = false;
  prodRenderSacosRows();
}

function prodQuitarFilaSaco(idx) {
  _prodSacosRows.splice(idx, 1);
  _prodSacosLegacy = false;
  prodRenderSacosRows();
}

function prodRecalcSacos() {
  const totalSacos = _prodSacosRows.length;
  const kgBruto = _prodSacosRows.reduce((sum, r) => sum + (parseFloat(r.kg) || 0), 0);
  const yuteKg = Math.max(0, parseFloat(gId('pr-yute-kg')?.value || '0') || 0);
  const netoKg = Math.max(0, kgBruto - yuteKg);
  const elS = gId('pr-total-sacos'); if (elS) elS.textContent = String(totalSacos);
  const elB = gId('pr-total-kg-bruto'); if (elB) elB.textContent = kgBruto.toFixed(2);
  const elY = gId('pr-total-yute'); if (elY) elY.textContent = yuteKg.toFixed(2);
  const elK = gId('pr-total-kg'); if (elK) elK.textContent = netoKg.toFixed(2);
  const inS = gId('pr-sacos'); if (inS) inS.value = String(totalSacos);
  const inK = gId('pr-cantidad'); if (inK) inK.value = netoKg.toFixed(2);
}

function prodSetSacosDesdeHeader(cantidadKg, sacos) {
  if (gId('pr-yute-kg')) gId('pr-yute-kg').value = '0';
  if (gId('pr-saco-desc-kg')) gId('pr-saco-desc-kg').value = '0';
  _prodSacosRows = [];
  _prodSacosLegacy = (Number(cantidadKg) > 0 || Number(sacos) > 0);
  _prodSacosLegacyBase = { sacos: Number(sacos || 0), kg: Number(cantidadKg || 0) };
  const tbody = gId('pr-sacos-body');
  if (tbody) {
    if (_prodSacosLegacy) {
      tbody.innerHTML = '<tr><td colspan="3" class="p-3 text-center text-slate-400">Registro anterior sin detalle de sacos. Puedes agregar filas para detallar; si no, se conservan los totales.</td></tr>';
    } else {
      tbody.innerHTML = '<tr><td colspan="3" class="p-3 text-center text-slate-500">Sin sacos. Usa "+ Agregar saco".</td></tr>';
    }
  }
  const elS = gId('pr-total-sacos'); if (elS) elS.textContent = String(Number(sacos || 0));
  const elK = gId('pr-total-kg'); if (elK) elK.textContent = Number(cantidadKg || 0).toFixed(2);
  const inS = gId('pr-sacos'); if (inS) inS.value = String(Number(sacos || 0));
  const inK = gId('pr-cantidad'); if (inK) inK.value = Number(cantidadKg || 0).toFixed(2);
}

async function _prodCargarSacosRecepcion(recepcionId) {
  if (!recepcionId) return [];
  try {
    const { data, error } = await apiClient.from('prod_recepcion_cafe_sacos').select('*').eq('recepcion_id', String(recepcionId)).order('orden', { ascending: true });
    if (error) { console.warn('sacos recepcion:', error); return []; }
    return data || [];
  } catch (e) { console.warn('sacos recepcion:', e); return []; }
}

async function _prodGuardarSacosRecepcion(recepcionId, rows) {
  // reemplazo completo (delete + insert)
  const { error: eDel0 } = await apiClient.from('prod_recepcion_cafe_sacos').delete().eq('recepcion_id', String(recepcionId));
  if (eDel0) throw eDel0;
  if (!rows.length) return;
  const base = (r, idx) => ({
    id: r._id || _prodSacoNuevoId(),
    recepcion_id: String(recepcionId),
    nro_saco: (r.nro_saco === '' || r.nro_saco === null || r.nro_saco === undefined) ? null : parseInt(r.nro_saco, 10),
    kg: parseFloat(r.kg) || 0,
    orden: idx + 1,
    created_at: new Date().toISOString()
  });
  let payload = rows.map((r, idx) => ({ ...base(r, idx), eval_sensorial: r.eval_sensorial || null, eval_motivo: r.eval_motivo || null }));
  let { error } = await apiClient.from('prod_recepcion_cafe_sacos').insert(payload);
  if (error && /eval_sensorial|eval_motivo|column/i.test(String(error.message||error))) {
    // fallback si la migración de evaluación no está aplicada
    payload = rows.map((r, idx) => base(r, idx));
    ({ error } = await apiClient.from('prod_recepcion_cafe_sacos').insert(payload));
  }
  if (error) throw error;
}

/* ---------------- Recepción de café ---------------- */
async function cargarProdRecepciones() {
  if (!_prodPuede('ver')) return;
  const { data, error } = await apiClient.from('prod_recepcion_cafe').select('*').order('fecha', { ascending: false }).limit(500);
  if (error) { console.warn('prod_recepcion_cafe:', error); showToast('No se pudieron cargar recepciones', 'error'); return; }
  appState.prodRecepciones = data || [];
  renderProdRecepciones();
}

function renderProdRecepciones() {
  const tbody = gId('prod-recepcion-body'); if (!tbody) return;
  const q = ((gId('prod-recepcion-buscar')?.value) || '').toLowerCase().trim();
  const rows = (appState.prodRecepciones || []).filter(r => {
    if (!q) return true;
    return [r.numero, r.proveedor, r.tipo_cafe, r.estado, r.fecha, r.observaciones].some(v => String(v||'').toLowerCase().includes(q));
  });
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="8" class="p-4 text-center text-slate-500">Sin recepciones registradas.</td></tr>'; return; }
  const puedeEditar = _prodPuede('editar');
  tbody.innerHTML = rows.map(r => {
    const est = String(r.estado || '');
    const badge = est === 'Aprobado' ? 'bg-emerald-900/40 text-emerald-300'
      : (est === 'No aprobado' ? 'bg-rose-900/40 text-rose-300'
      : (est === 'Anulado' ? 'bg-slate-800 text-slate-400' : 'bg-amber-900/40 text-amber-300'));
    const puedeBorrar = _prodPuede('borrar');
    const btnCls = 'inline-flex items-center justify-center min-h-[36px] px-2.5 py-1.5 rounded-md border text-[11px] font-semibold leading-none transition whitespace-nowrap';
    const acciones = (_prodPuede('documento') ? `<button onclick="abrirOrdenCompraRecepcion('${r.id}')" class="${btnCls} border-emerald-700/60 bg-emerald-900/25 text-emerald-300 hover:bg-emerald-800/40 mr-1.5 mb-1" title="Ver orden de compra"><i class="fa-solid fa-file-invoice mr-1"></i>Doc</button>` : '')
      + (puedeEditar ? `<button onclick="editarProdRecepcion('${r.id}')" class="${btnCls} border-sky-700/60 bg-sky-900/25 text-sky-300 hover:bg-sky-800/40 mr-1.5 mb-1" title="Editar"><i class="fa-solid fa-pen mr-1"></i>Editar</button>` : '')
      + (_prodPuede('sensorial') ? `<button onclick="abrirEvaluacionSensorial('${r.id}')" class="${btnCls} border-amber-700/60 bg-amber-900/25 text-amber-300 hover:bg-amber-800/40 mr-1.5 mb-1" title="Evaluación sensorial"><i class="fa-solid fa-mug-hot mr-1"></i>Sensorial</button>` : '')
      + (puedeBorrar ? `<button onclick="eliminarProdRecepcion('${r.id}')" class="${btnCls} border-rose-700/60 bg-rose-900/25 text-rose-300 hover:bg-rose-800/40 mb-1" title="Eliminar"><i class="fa-solid fa-trash mr-1"></i>Borrar</button>` : '');
    return `<tr class="hover:bg-slate-800/40">
      <td class="p-3 font-mono text-sky-300">${esc(r.numero ?? '')}</td>
      <td class="p-3 text-slate-300">${esc(r.fecha||'')}</td>
      <td class="p-3 text-white">${esc(r.proveedor||'')}</td>
      <td class="p-3 text-slate-300">${esc(r.tipo_cafe||'')}</td>
      <td class="p-3 text-right text-white">${Number(r.cantidad_kg||0).toFixed(2)}</td>
      <td class="p-3 text-slate-300">${esc(r.sacos ?? '')}</td>
      <td class="p-3"><span class="px-2 py-0.5 rounded text-[10px] ${badge}">${esc(est||'')}</span>${String(r.observaciones||'').includes('[Sensorial]') ? '<div class="text-[10px] text-amber-400 mt-1 truncate max-w-[180px]" title="'+esc(String(r.observaciones||''))+'"><i class="fa-solid fa-mug-hot mr-1"></i>Eval. sensorial</div>' : ''}</td>
      <td class="p-3 text-right">${acciones || '-'}</td>
    </tr>`;
  }).join('');
}

function abrirModalProdRecepcion() {
  if (!_prodPuede('crear')) return showToast('Sin permiso para crear', 'error');
  gId('pr-id').value = '';
  gId('form-prod-recepcion').reset();
  gId('pr-fecha').value = new Date().toISOString().slice(0,10);
  gId('pr-estado').value = 'Recibido';
  gId('pr-estado').disabled = true;
  gId('pr-estado-hint').innerText = 'Al registrar queda como «Recibido». Luego un usuario autorizado puede aprobar o no aprobar.';
  prodCargarProveedoresTipos('', '', '');
  gId('pr-motivo-rechazo').value = '';
  _prodSacosRows = [];
  _prodSacosLegacy = false;
  _prodSacosLegacyBase = { sacos: 0, kg: 0 };
  prodRenderSacosRows();
  prodAgregarFilaSaco(); // primera fila: nro vacío/editable (lo ingresa el usuario)
  prodToggleMotivoRechazo();
  gId('modal-prod-recepcion-titulo').innerText = 'Nueva recepción de café';
  openModal('modal-prod-recepcion');
}


function _prodFmtKg(n){ const x = Number(n||0); return x.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2}); }
async function abrirOrdenCompraRecepcion(id) {
  const r = (appState.prodRecepciones || []).find(x => String(x.id) === String(id));
  if (!r) return showToast('Recepcion no encontrada', 'error');

  // proveedor: buscar datos asociados en parametros
  const provNombre = String(r.proveedor || '').trim();
  const prov = _prodGetProveedores().find(p => String(p.nombre||'').trim().toLowerCase() === provNombre.toLowerCase());
  const provEl = gId('oc-rec-proveedor');
  if (provEl) {
    if (prov) {
      const tel = prov.telefono ? `<div><span class="text-slate-500">Telefono:</span> ${esc(prov.telefono)}</div>` : '';
      const rif = prov.rif ? `<div><span class="text-slate-500">RIF/ID:</span> ${esc(prov.rif)}</div>` : '';
      provEl.innerHTML = `<div><span class="text-slate-500">Nombre:</span> <span class="text-white font-medium">${esc(prov.nombre)}</span></div>${rif}${tel}`;
    } else {
      provEl.innerHTML = `<div><span class="text-slate-500">Nombre:</span> <span class="text-white font-medium">${esc(provNombre || '-')}</span></div><div class="text-slate-500">Sin datos adicionales registrados en proveedores.</div>`;
    }
  }

  // datos recepcion
  const datosEl = gId('oc-rec-datos');
  if (datosEl) {
    datosEl.innerHTML = `
      <div><span class="text-slate-500">Nro recepcion:</span> <span class="text-sky-300 font-mono">${esc(String(r.numero ?? '-'))}</span></div>
      <div><span class="text-slate-500">Fecha:</span> ${esc(r.fecha || '-')}</div>
      <div><span class="text-slate-500">Tipo cafe:</span> ${esc(r.tipo_cafe || '-')}</div>
      <div><span class="text-slate-500">Tipo lavado:</span> ${esc(r.tipo_lavado || '-')}</div>
      <div><span class="text-slate-500">Estado:</span> ${esc(r.estado || '-')}</div>`;
  }

  // kg desglose (totales del encabezado; neto = bruto - yute - descuento sacos)
  const sacos = Number(r.sacos || 0);
  const neto = Number(r.cantidad_kg || 0);
  const yute = Number(r.yute_kg || 0);
  const descSaco = Number(r.saco_descuento_kg || 0);
  const bruto = neto + yute + descSaco;
  const kgEl = gId('oc-rec-kg');
  if (kgEl) {
    kgEl.innerHTML = `
      <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div class="bg-slate-900/60 border border-slate-800 rounded p-3"><div class="text-[10px] text-slate-500 uppercase">Sacos</div><div class="text-lg font-bold text-white">${sacos.toLocaleString('es-VE')}</div></div>
        <div class="bg-slate-900/60 border border-slate-800 rounded p-3"><div class="text-[10px] text-slate-500 uppercase">Kg bruto</div><div class="text-lg font-bold text-slate-200">${_prodFmtKg(bruto)}</div></div>
        <div class="bg-slate-900/60 border border-slate-800 rounded p-3"><div class="text-[10px] text-slate-500 uppercase">Descuentos</div><div class="text-sm text-amber-300">Yute: ${_prodFmtKg(yute)} kg</div><div class="text-sm text-amber-300">Sacos desc.: ${_prodFmtKg(descSaco)} kg</div></div>
        <div class="bg-slate-900/60 border border-slate-800 rounded p-3"><div class="text-[10px] text-slate-500 uppercase">Kg neto</div><div class="text-lg font-bold text-emerald-300">${_prodFmtKg(neto)}</div></div>
      </div>
      <p class="text-[10px] text-slate-500 mt-2">Kg neto = Kg bruto - Yute - Descuento sacos. Totales tomados del encabezado de la recepcion.</p>`;
  }

  const obsEl = gId('oc-rec-obs');
  if (obsEl) obsEl.textContent = r.observaciones || '(Sin observaciones)';

  const tit = gId('oc-rec-titulo');
  if (tit) tit.textContent = 'Orden de compra - Recepcion #' + (r.numero ?? '');
  const sub = gId('oc-rec-sub');
  if (sub) sub.textContent = (r.fecha ? ('Fecha: ' + r.fecha) : 'Recepcion de cafe');
  openModal('modal-prod-orden-compra');
}

async function eliminarProdRecepcion(id) {
  if (!_prodPuede('borrar')) return showToast('Sin permiso para eliminar', 'error');
  const r = (appState.prodRecepciones||[]).find(x => String(x.id)===String(id));
  const label = r ? (r.numero || r.fecha || id) : id;
  if (!confirm('Eliminar la recepción ' + label + '?\n\nSe borrarán también sus sacos y evaluación sensorial. Esta acción no se puede deshacer.')) return;
  try {
    await apiClient.from('prod_recepcion_cafe_sacos').delete().eq('recepcion_id', String(id));
    try { await apiClient.from('prod_evaluacion_sensorial').delete().eq('recepcion_id', String(id)); } catch(_e) {}
    const { error } = await apiClient.from('prod_recepcion_cafe').delete().eq('id', id);
    if (error) throw error;
    showToast('Recepción eliminada');
    await cargarProdRecepciones();
  } catch (e) {
    console.error('eliminar recepcion:', e);
    showToast('No se pudo eliminar: ' + (e.message||e), 'error');
  }
}
async function editarProdRecepcion(id) {
  if (!_prodPuede('editar')) return showToast('Sin permiso para editar', 'error');
  const r = (appState.prodRecepciones||[]).find(x => String(x.id)===String(id)); if (!r) return;
  const aprobador = _prodPuedeAprobar();
  gId('pr-id').value = r.id;
  gId('pr-fecha').value = r.fecha || '';
  prodCargarProveedoresTipos(r.proveedor || '', r.tipo_cafe || '', r.tipo_lavado || '');
  gId('pr-cantidad').value = r.cantidad_kg ?? 0;
  gId('pr-sacos').value = r.sacos ?? 0;
  if (gId('pr-yute-kg')) gId('pr-yute-kg').value = (r.yute_kg ?? 0);
  if (gId('pr-saco-desc-kg')) gId('pr-saco-desc-kg').value = (r.saco_descuento_kg ?? 0);
  const parsed = _prodParseObs(r.observaciones || '');
  gId('pr-observaciones').value = parsed.nota || '';
  gId('pr-motivo-rechazo').value = parsed.motivo || '';
  gId('pr-estado').value = r.estado || 'Recibido';
  gId('pr-estado').disabled = !aprobador;
  gId('pr-estado-hint').innerText = aprobador
    ? 'Puede cambiar a Aprobado o No aprobado.'
    : 'Solo un usuario autorizado puede aprobar o no aprobar.';
  prodToggleMotivoRechazo();
  // Cargar detalle de sacos (si no hay, conservar totales legacy)
  const detalle = await _prodCargarSacosRecepcion(r.id);
  if (detalle && detalle.length) {
    _prodSacosRows = detalle.map((d, i) => ({ _id: d.id || _prodSacoNuevoId(), nro_saco: d.nro_saco ?? '', kg: d.kg ?? '' , orden: d.orden ?? (i+1), eval_sensorial: d.eval_sensorial || '', eval_motivo: d.eval_motivo || '' }));
    _prodSacosLegacy = false;
    prodRenderSacosRows();
  } else {
    prodSetSacosDesdeHeader(r.cantidad_kg ?? 0, r.sacos ?? 0);
  }
  gId('modal-prod-recepcion-titulo').innerText = 'Editar recepción de café';
  openModal('modal-prod-recepcion');
}

async function guardarProdRecepcion(ev) {
  ev.preventDefault();
  const id = gId('pr-id').value;
  if (id && !_prodPuede('editar')) return showToast('Sin permiso', 'error');
  if (!id && !_prodPuede('crear')) return showToast('Sin permiso', 'error');

  const aprobador = _prodPuedeAprobar();
  let estado = gId('pr-estado').value;
  if (!id) estado = 'Recibido'; // siempre recibido al crear
  if (id && !aprobador) {
    const original = (appState.prodRecepciones||[]).find(x => String(x.id)===String(id));
    estado = original ? (original.estado || 'Recibido') : 'Recibido';
  }

  const motivo = gId('pr-motivo-rechazo').value;
  const nota = gId('pr-observaciones').value.trim();
  if (estado === 'No aprobado' && !motivo) return showToast('Seleccione el motivo de no aprobación', 'error');

    // Totales desde sacos (o legacy) - Yute se resta del total
  let cantidadKg = parseFloat(gId('pr-cantidad').value || '0') || 0;
  let sacosCount = parseInt(gId('pr-sacos').value || '0', 10) || 0;
  const yuteKg = Math.max(0, parseFloat(gId('pr-yute-kg')?.value || '0') || 0);
  const sacoDescKg = Math.max(0, parseFloat(gId('pr-saco-desc-kg')?.value || '0') || 0);
  const _legacyParcial = (_prodSacosLegacy && _prodSacosRows.length > 0);
  if (_legacyParcial) {
    // Recepción antigua sin detalle: no recalcular totales desde filas parciales (evita corrupción).
    sacosCount = Number(_prodSacosLegacyBase.sacos || sacosCount || 0);
    cantidadKg = Math.max(0, Number(_prodSacosLegacyBase.kg || cantidadKg || 0) - yuteKg - sacoDescKg);
  } else if (_prodSacosRows.length > 0) {
    sacosCount = _prodSacosRows.length;
    const kgBruto = _prodSacosRows.reduce((sum, r) => sum + (parseFloat(r.kg) || 0), 0);
    cantidadKg = Math.max(0, kgBruto - yuteKg - sacoDescKg); // neto = bruto - yute - sacos descuento
  } else {
    // legacy sin filas: conservar total, pero si hay descuentos restarlos
    if (yuteKg > 0 || sacoDescKg > 0) cantidadKg = Math.max(0, cantidadKg - yuteKg - sacoDescKg);
  }

  const payload = {
    fecha: gId('pr-fecha').value,
    proveedor: gId('pr-proveedor').value.trim(),
    lote_proveedor: '',
    tipo_cafe: gId('pr-tipo-cafe').value.trim(),
    tipo_lavado: (gId('pr-tipo-lavado')?.value || '').trim(),
    cantidad_kg: cantidadKg,
    sacos: sacosCount,
    yute_kg: yuteKg,
    saco_descuento_kg: sacoDescKg,
    humedad_pct: null,
    merma_pct: null,
    observaciones: estado === 'No aprobado' ? _prodComposeObs(motivo, nota) : nota,
    estado,
    empresa_id: (appState.empresaActivaId || appState.empresaActiva?.id || 'default')
  };
  if (!payload.fecha || !payload.proveedor) return showToast('Fecha y proveedor son requeridos', 'error');
  if (!payload.tipo_cafe) return showToast('Seleccione el tipo de café', 'error');
  if (payload.cantidad_kg <= 0) return showToast('La cantidad en kg debe ser mayor a 0', 'error');

  let error;
  let recepcionId = id;
  if (id) {
    ({ error } = await apiClient.from('prod_recepcion_cafe').update(payload).eq('id', id));
  } else {
    const numero = await _prodSiguienteNumero('prod_recepcion');
    recepcionId = (crypto.randomUUID ? crypto.randomUUID() : ('rc_' + Date.now().toString(36) + Math.random().toString(36).slice(2,8)));
    ({ error } = await apiClient.from('prod_recepcion_cafe').insert([{ ...payload, id: recepcionId, numero }]));
  }
  if (error) { console.error(error); return showToast('Error al guardar: ' + (error.message||error), 'error'); }

  // Guardar detalle de sacos (si hay filas). Si es legacy sin filas, no tocar detalle.
  let _sacosDetalleError = null;
  try {
    if (_legacyParcial) {
      // no guardar detalle parcial de una recepción antigua; evita corromper totales
      _sacosDetalleError = 'Recepción antigua sin detalle: para guardar detalle por saco debes cargar todos los sacos. Se conservaron los totales originales.';
    } else if (_prodSacosRows.length > 0) {
      await _prodGuardarSacosRecepcion(recepcionId, _prodSacosRows);
    } else if (!_prodSacosLegacy) {
      // sin filas y no legacy: limpiar detalle
      const { error: eDel } = await apiClient.from('prod_recepcion_cafe_sacos').delete().eq('recepcion_id', String(recepcionId));
      if (eDel) throw eDel;
    }
  } catch (e) {
    console.error('sacos detalle:', e);
    _sacosDetalleError = e.message || String(e);
  }

  closeModal('modal-prod-recepcion');
  if (_sacosDetalleError) {
    showToast((id ? 'Recepción actualizada' : 'Recepción registrada') + '. Detalle sacos: ' + _sacosDetalleError, 'error');
  } else {
    showToast(id ? 'Recepción actualizada' : 'Recepción registrada');
  }
  await cargarProdRecepciones();
}

/* ---------------- Seleccion de cafe verde (por sacos aprobados) ---------------- */
async function cargarProdSelecciones() {
  if (!_prodPuede('ver')) return;
  // asegurar recepciones cargadas (necesitamos numeros)
  if (!appState.prodRecepciones || !appState.prodRecepciones.length) {
    try { await cargarProdRecepciones(); } catch(_e) {}
  }
  const { data: sacosAll, error } = await apiClient.from('prod_recepcion_cafe_sacos')
    .select('id,recepcion_id,nro_saco,kg,eval_sensorial')
    .order('recepcion_id', { ascending: true });
  const sacos = (sacosAll||[]).filter(x => String(x.eval_sensorial||'').toLowerCase() === 'aprobado');
  if (error) { console.error('sacos aprobados:', error); showToast('No se pudieron cargar sacos aprobados: ' + (error.message||error), 'error'); return; }
  const { data: detalles, error: eDet } = await apiClient.from('prod_seleccion_detalle').select('*');
  if (eDet) { console.warn('seleccion detalle:', eDet); /* no bloquear listado */ }
  appState.prodSeleccionDetalles = detalles || [];

  const byRec = new Map();
  (sacos||[]).forEach(s => {
    const rid = String(s.recepcion_id||'');
    if (!rid) return;
    if (!byRec.has(rid)) byRec.set(rid, []);
    byRec.get(rid).push(s);
  });

  const rows = [];
  for (const [rid, list] of byRec.entries()) {
    const rec = (appState.prodRecepciones||[]).find(r => String(r.id) === rid) || {};
    const dets = (appState.prodSeleccionDetalles||[]).filter(d => String(d.recepcion_id) === rid);
    rows.push({
      recepcion_id: rid,
      numero: rec.numero ?? '',
      fecha: rec.fecha || '',
      proveedor: rec.proveedor || '',
      sacos_aprobados: list.length,
      con_detalle: dets.length
    });
  }
  // ordenar por numero desc
  rows.sort((a,b) => Number(b.numero||0) - Number(a.numero||0));
  appState.prodSelecciones = rows;
  renderProdSelecciones();
}

function renderProdSelecciones() {
  const tbody = gId('prod-seleccion-body'); if (!tbody) return;
  const q = ((gId('prod-seleccion-buscar')?.value) || '').toLowerCase().trim();
  const rows = (appState.prodSelecciones || []).filter(r => {
    if (!q) return true;
    return [r.numero, r.proveedor, r.fecha].some(v => String(v||'').toLowerCase().includes(q));
  });
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-slate-500">Sin recepciones con sacos aprobados.</td></tr>'; return; }
  const puedeEditar = _prodPuede('editar');
  tbody.innerHTML = rows.map(r => {
    const acciones = puedeEditar ? `<button onclick="editarProdSeleccion('${esc(String(r.recepcion_id))}')" class="text-sky-400 hover:text-sky-300" title="Editar seleccion"><i class="fa-solid fa-pen"></i></button>` : '-';
    return `<tr class="hover:bg-slate-800/40">
      <td class="p-3 font-mono text-sky-300">${esc(r.numero ?? '')}</td>
      <td class="p-3 text-slate-300">${esc(r.fecha||'')}</td>
      <td class="p-3 text-white">${esc(r.proveedor||'')}</td>
      <td class="p-3 text-right text-emerald-300 font-semibold">${Number(r.sacos_aprobados||0)}</td>
      <td class="p-3 text-right">${acciones}</td>
    </tr>`;
  }).join('');
}

function _psNum(v){ const n = parseFloat(v); return Number.isFinite(n) ? n : 0; }
function _psCalcRow(tr){
  const pesoIni = _psNum(tr.querySelector('[data-f="peso_inicial_kg"]').value);
  const m19 = _psNum(tr.querySelector('[data-f="malla_19"]').value);
  const m16 = _psNum(tr.querySelector('[data-f="malla_16"]').value);
  const m14 = _psNum(tr.querySelector('[data-f="malla_14"]').value);
  const m11 = _psNum(tr.querySelector('[data-f="malla_11"]').value);
  const des = _psNum(tr.querySelector('[data-f="descarte_kg"]').value);
  const mallas = m19 + m16 + m14 + m11;
  const pesoFinal = mallas; // peso final = solo mallas (descarte no suma)
  const merma = pesoIni - (mallas + des); // merma = inicial - (mallas + descarte)
  const out = tr.querySelector('[data-f="peso_final_kg"]');
  if (out) out.value = pesoFinal.toFixed(2);
  const outMerma = tr.querySelector('[data-f="merma_kg"]');
  if (outMerma) outMerma.value = merma.toFixed(2);
  const warn = tr.querySelector('[data-warn]');
  const over = (mallas + des) > pesoIni + 0.001; // mallas+descarte no puede superar peso inicial
  if (warn) warn.classList.toggle('hidden', !over);
  if (outMerma) outMerma.classList.toggle('text-rose-300', over);
  return { pesoFinal, merma, mallas, descarte: des, pesoIni, over };
}

async function editarProdSeleccion(recepcionId) {
  if (!_prodPuede('editar')) return showToast('Sin permiso para editar', 'error');
  const rec = (appState.prodRecepciones||[]).find(r => String(r.id) === String(recepcionId)) || {};
  // cargar sacos aprobados
  const { data: sacosAll, error } = await apiClient.from('prod_recepcion_cafe_sacos')
    .select('id,recepcion_id,nro_saco,kg,eval_sensorial,orden')
    .eq('recepcion_id', String(recepcionId))
    .order('orden', { ascending: true });
  const sacos = (sacosAll||[]).filter(x => String(x.eval_sensorial||'').toLowerCase() === 'aprobado');
  if (error) { console.error(error); return showToast('No se pudieron cargar sacos aprobados: ' + (error.message||error), 'error'); }
  const { data: detalles, error: eDet } = await apiClient.from('prod_seleccion_detalle')
    .select('*').eq('recepcion_id', String(recepcionId));
  if (eDet) { console.error(eDet); return showToast('No se pudo cargar detalle de seleccion: ' + (eDet.message||eDet), 'error'); }
  const detBySaco = new Map();
  (detalles||[]).forEach(d => detBySaco.set(String(d.nro_saco ?? ''), d));

  const rows = (sacos||[]).slice().sort((a,b)=> (Number(a.orden||0)-Number(b.orden||0)) || (Number(a.nro_saco||0)-Number(b.nro_saco||0)));
  const tbody = gId('ps-detalle-body');
  if (!tbody) return;
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="10" class="p-4 text-center text-slate-500">Esta recepcion no tiene sacos aprobados.</td></tr>';
  } else {
    const today = new Date().toISOString().slice(0,10);
    tbody.innerHTML = rows.map(s => {
      const nro = s.nro_saco ?? '';
      const det = detBySaco.get(String(nro)) || {};
      const pesoIni = Number(s.kg || 0);
      const fecha = det.fecha_proceso || today;
      const v = (k) => (det[k] === null || det[k] === undefined) ? '' : det[k];
      const m19 = _psNum(v('malla_19')), m16 = _psNum(v('malla_16')), m14 = _psNum(v('malla_14')), m11 = _psNum(v('malla_11')), des = _psNum(v('descarte_kg'));
      const mallas = m19+m16+m14+m11;
      const pesoFinal = (det.peso_final_kg !== null && det.peso_final_kg !== undefined) ? Number(det.peso_final_kg) : mallas; // final = solo mallas
      const merma = (det.merma_kg !== null && det.merma_kg !== undefined) ? Number(det.merma_kg) : (pesoIni - (mallas + des));
      return `<tr data-nro="${esc(String(nro))}" data-peso="${pesoIni}">
        <td class="p-2 font-mono text-sky-300">${esc(String(nro))}</td>
        <td class="p-2"><input type="date" data-f="fecha_proceso" value="${esc(fecha)}" class="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"></td>
        <td class="p-2 text-right"><input type="number" data-f="peso_inicial_kg" value="${pesoIni.toFixed(2)}" readonly class="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-300 text-right"></td>
        <td class="p-2 text-right"><input type="number" step="0.01" min="0" data-f="malla_19" value="${esc(String(v('malla_19')))}" oninput="_psCalcRow(this.closest('tr'))" class="w-24 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white text-right"></td>
        <td class="p-2 text-right"><input type="number" step="0.01" min="0" data-f="malla_16" value="${esc(String(v('malla_16')))}" oninput="_psCalcRow(this.closest('tr'))" class="w-24 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white text-right"></td>
        <td class="p-2 text-right"><input type="number" step="0.01" min="0" data-f="malla_14" value="${esc(String(v('malla_14')))}" oninput="_psCalcRow(this.closest('tr'))" class="w-24 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white text-right"></td>
        <td class="p-2 text-right"><input type="number" step="0.01" min="0" data-f="malla_11" value="${esc(String(v('malla_11')))}" oninput="_psCalcRow(this.closest('tr'))" class="w-24 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white text-right"></td>
        <td class="p-2 text-right"><input type="number" step="0.01" min="0" data-f="descarte_kg" value="${esc(String(v('descarte_kg')))}" oninput="_psCalcRow(this.closest('tr'))" class="w-24 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white text-right"></td>
        <td class="p-2 text-right">
          <input type="number" data-f="peso_final_kg" value="${Number(pesoFinal||0).toFixed(2)}" readonly class="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-emerald-300 text-right font-semibold">
          <div data-warn class="hidden text-[10px] text-rose-400 mt-1">Mallas+descarte supera peso inicial</div>
        </td>
        <td class="p-2 text-right"><input type="number" data-f="merma_kg" value="${Number(merma||0).toFixed(2)}" readonly class="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-amber-300 text-right font-semibold"></td>
      </tr>`;
    }).join('');
    // calcular inicial
    tbody.querySelectorAll('tr[data-nro]').forEach(tr => _psCalcRow(tr));
  }

  gId('ps-recepcion-id').value = String(recepcionId);
  gId('modal-prod-seleccion-titulo').innerText = 'Seleccion verde (malla) - Recepcion #' + (rec.numero ?? '');
  const sub = gId('modal-prod-seleccion-sub');
  if (sub) sub.textContent = (rec.proveedor ? ('Proveedor: ' + rec.proveedor + ' | ') : '') + 'Sacos aprobados: ' + rows.length;
  openModal('modal-prod-seleccion');
}

async function guardarProdSeleccion(ev) {
  ev.preventDefault();
  if (!_prodPuede('editar') && !_prodPuede('crear')) return showToast('Sin permiso', 'error');
  const recepcionId = gId('ps-recepcion-id').value;
  if (!recepcionId) return showToast('Recepcion no valida', 'error');
  const trs = Array.from(document.querySelectorAll('#ps-detalle-body tr[data-nro]'));
  if (!trs.length) return showToast('No hay sacos aprobados para guardar', 'error');

  const payload = [];
  for (const tr of trs) {
    const nro = tr.getAttribute('data-nro');
    const pesoIni = _psNum(tr.querySelector('[data-f="peso_inicial_kg"]').value);
    const m19 = _psNum(tr.querySelector('[data-f="malla_19"]').value);
    const m16 = _psNum(tr.querySelector('[data-f="malla_16"]').value);
    const m14 = _psNum(tr.querySelector('[data-f="malla_14"]').value);
    const m11 = _psNum(tr.querySelector('[data-f="malla_11"]').value);
    const des = _psNum(tr.querySelector('[data-f="descarte_kg"]').value);
    const mallas = m19 + m16 + m14 + m11;
    const pesoFinal = mallas; // peso final = solo mallas
    const cuenta = mallas + des; // mallas + descarte (base de merma)
    const merma = pesoIni - cuenta;
    if (cuenta > pesoIni + 0.001) {
      return showToast('Saco ' + nro + ': mallas + descarte (' + cuenta.toFixed(2) + ' kg) supera el peso inicial (' + pesoIni.toFixed(2) + ' kg). Ajusta para que la merma no sea negativa.', 'error');
    }
    payload.push({
      id: 'sel_' + String(recepcionId) + '_' + String(nro),
      recepcion_id: String(recepcionId),
      nro_saco: parseInt(nro, 10),
      fecha_proceso: tr.querySelector('[data-f="fecha_proceso"]').value || null,
      peso_inicial_kg: pesoIni,
      malla_19: m19,
      malla_16: m16,
      malla_14: m14,
      malla_11: m11,
      descarte_kg: des,
      peso_final_kg: Number(pesoFinal.toFixed(2)),
      merma_kg: Number(merma.toFixed(2)),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
  }

  // reemplazo completo por recepcion
  const { error: eDel } = await apiClient.from('prod_seleccion_detalle').delete().eq('recepcion_id', String(recepcionId));
  if (eDel) { console.error(eDel); return showToast('Error al limpiar detalle anterior: ' + (eDel.message||eDel), 'error'); }
  const { error: eIns } = await apiClient.from('prod_seleccion_detalle').insert(payload);
  if (eIns) { console.error(eIns); return showToast('Error al guardar detalle de seleccion: ' + (eIns.message||eIns), 'error'); }

  closeModal('modal-prod-seleccion');
  showToast('Seleccion guardada (' + payload.length + ' sacos)');
  await cargarProdSelecciones();
}

window.cargarProdRecepciones = cargarProdRecepciones;
window.renderProdRecepciones = renderProdRecepciones;
window.abrirModalProdRecepcion = abrirModalProdRecepcion;
window.abrirOrdenCompraRecepcion = abrirOrdenCompraRecepcion;
window.editarProdRecepcion = editarProdRecepcion;
window.guardarProdRecepcion = guardarProdRecepcion;
window.prodAgregarProveedorRapido = prodAgregarProveedorRapido;
window.prodAgregarTipoCafeRapido = prodAgregarTipoCafeRapido;
window.prodAgregarTipoLavadoRapido = prodAgregarTipoLavadoRapido;
window.prodAgregarFilaSaco = prodAgregarFilaSaco;
window.prodQuitarFilaSaco = prodQuitarFilaSaco;
window.prodActualizarSaco = prodActualizarSaco;
window.prodToggleMotivoRechazo = prodToggleMotivoRechazo;
window.cargarProdSelecciones = cargarProdSelecciones;
window.renderProdSelecciones = renderProdSelecciones;
// window.abrirModalProdSeleccion removed (seleccion por recepcion)
window.editarProdSeleccion = editarProdSeleccion;
window.guardarProdSeleccion = guardarProdSeleccion;
window._psCalcRow = _psCalcRow;


function renderTiposCafeParametros() {
  const wrap = gId('param-tipos-cafe-list');
  if (!wrap) return;
  const tipos = _prodGetTiposCafe();
  if (!tipos.length) { wrap.innerHTML = '<span class="text-slate-500">Sin tipos registrados.</span>'; return; }
  wrap.innerHTML = tipos.map(t => `<span class="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200">${esc(t)}<button onclick="eliminarTipoCafeParametro('${esc(t).replace(/'/g, "\\'")}')" class="text-rose-400 hover:text-rose-300" title="Quitar"><i class="fa-solid fa-xmark"></i></button></span>`).join('');
}

async function agregarTipoCafeParametro() {
  const inp = gId('param-nuevo-tipo-cafe');
  const v = String(inp?.value || '').trim();
  if (!v) return;
  const tipos = _prodGetTiposCafe();
  if (!tipos.some(t => t.toLowerCase() === v.toLowerCase())) tipos.push(v);
  _prodSetTiposCafe(tipos);
  if (inp) inp.value = '';
  renderTiposCafeParametros();
  try { await _prodGuardarTiposCafe(); showToast('Tipo de café agregado'); } catch(e){ console.warn(e); showToast('Tipo agregado (no se pudo guardar en servidor)', 'warn'); }
}

async function eliminarTipoCafeParametro(nombre) {
  const tipos = _prodGetTiposCafe().filter(t => t.toLowerCase() !== String(nombre||'').toLowerCase());
  _prodSetTiposCafe(tipos);
  renderTiposCafeParametros();
  try { await _prodGuardarTiposCafe(); } catch(e){ console.warn(e); }
}

window.renderTiposCafeParametros = renderTiposCafeParametros;
window.agregarTipoCafeParametro = agregarTipoCafeParametro;
window.eliminarTipoCafeParametro = eliminarTipoCafeParametro;


/* -------- Parámetros de Producción (tipos de café + proveedores) -------- */
function renderProdTiposCafeParametros() {
  const wrap = gId('prod-param-tipos-list');
  const tipos = _prodGetTiposCafe();
  if (typeof renderTiposCafeParametros === 'function') renderTiposCafeParametros();
  if (!wrap) return;
  if (!tipos.length) { wrap.innerHTML = '<div class="text-slate-500 text-xs">Sin tipos registrados.</div>'; return; }
  wrap.innerHTML = tipos.map(t =>
    '<div class="flex items-center justify-between gap-2 bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2">' +
      '<span class="text-slate-200 text-xs">' + esc(t) + '</span>' +
      '<button onclick="prodEliminarTipoCafe(\'' + esc(t).replace(/'/g, "\\'") + '\')" class="text-rose-400 hover:text-rose-300 text-xs" title="Eliminar"><i class="fa-solid fa-trash"></i></button>' +
    '</div>'
  ).join('');
}

async function prodGuardarTipoCafe() {
  const inp = gId('prod-param-tipo-nombre');
  const v = String(inp?.value || '').trim();
  if (!v) return showToast('Escribe el tipo de café', 'error');
  const tipos = _prodGetTiposCafe();
  if (tipos.some(t => t.toLowerCase() === v.toLowerCase())) return showToast('Ese tipo ya existe', 'error');
  tipos.push(v);
  _prodSetTiposCafe(tipos);
  if (inp) inp.value = '';
  renderProdTiposCafeParametros();
  prodCargarProveedoresTipos(undefined, undefined);
  try { await _prodGuardarTiposCafe(); showToast('Tipo de café agregado'); } catch(e){ console.warn(e); showToast('Tipo agregado (no se pudo guardar en servidor)', 'warn'); }
}

async function prodEliminarTipoCafe(nombre) {
  if (!confirm('¿Eliminar el tipo de caféé "' + nombre + '"?')) return;
  const tipos = _prodGetTiposCafe().filter(t => t.toLowerCase() !== String(nombre||'').toLowerCase());
  _prodSetTiposCafe(tipos);
  renderProdTiposCafeParametros();
  prodCargarProveedoresTipos(undefined, undefined);
  try { await _prodGuardarTiposCafe(); } catch(e){ console.warn(e); }
}

function renderProdProveedoresParametros() {
  const tbody = gId('prod-param-proveedores-body');
  const lista = _prodGetProveedores().sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
  if (!tbody) return;
  if (!lista.length) { tbody.innerHTML = '<tr><td colspan="4" class="p-3 text-center text-slate-500">Sin proveedores.</td></tr>'; return; }
  tbody.innerHTML = lista.map(p =>
    '<tr class="hover:bg-slate-800/40">' +
      '<td class="p-2.5 text-white">' + esc(p.nombre) + '</td>' +
      '<td class="p-2.5 text-slate-300">' + esc(p.rif||'-') + '</td>' +
      '<td class="p-2.5 text-slate-300">' + esc(p.telefono||'-') + '</td>' +
      '<td class="p-2.5 text-right whitespace-nowrap">' +
        '<button onclick="prodEditarProveedor(\'' + esc(p.id) + '\')" class="text-sky-400 hover:text-sky-300 mr-2" title="Editar"><i class="fa-solid fa-pen"></i></button>' +
        '<button onclick="prodEliminarProveedor(\'' + esc(p.id) + '\')" class="text-rose-400 hover:text-rose-300" title="Eliminar"><i class="fa-solid fa-trash"></i></button>' +
      '</td>' +
    '</tr>'
  ).join('');
}

function prodLimpiarProveedorForm() {
  if (gId('prod-prov-id')) gId('prod-prov-id').value = '';
  if (gId('prod-prov-nombre')) gId('prod-prov-nombre').value = '';
  if (gId('prod-prov-rif')) gId('prod-prov-rif').value = '';
  if (gId('prod-prov-telefono')) gId('prod-prov-telefono').value = '';
}

function prodEditarProveedor(id) {
  const p = _prodGetProveedores().find(x => String(x.id) === String(id));
  if (!p) return;
  gId('prod-prov-id').value = p.id;
  gId('prod-prov-nombre').value = p.nombre || '';
  gId('prod-prov-rif').value = p.rif || '';
  gId('prod-prov-telefono').value = p.telefono || '';
  gId('prod-prov-nombre')?.focus();
}

async function prodGuardarProveedor() {
  const id = String(gId('prod-prov-id')?.value || '').trim();
  const nombre = String(gId('prod-prov-nombre')?.value || '').trim();
  const rif = String(gId('prod-prov-rif')?.value || '').trim();
  const telefono = String(gId('prod-prov-telefono')?.value || '').trim();
  if (!nombre) return showToast('Nombre del proveedor es requerido', 'error');
  const lista = _prodGetProveedores();
  const dup = lista.find(p => p.nombre.toLowerCase() === nombre.toLowerCase() && String(p.id) !== id);
  if (dup) return showToast('Ya existe un proveedor con ese nombre', 'error');
  if (id) {
    const idx = lista.findIndex(p => String(p.id) === id);
    if (idx >= 0) lista[idx] = { ...lista[idx], nombre, rif, telefono };
    else lista.push({ id, nombre, rif, telefono });
  } else {
    lista.push({ id: 'p_' + Date.now().toString(36), nombre, rif, telefono });
  }
  _prodSetProveedores(lista);
  prodLimpiarProveedorForm();
  renderProdProveedoresParametros();
  prodCargarProveedoresTipos(undefined, undefined);
  try { await _prodGuardarTiposCafe(); showToast('Proveedor guardado'); } catch(e){ console.warn(e); showToast('Proveedor guardado localmente (no se pudo guardar en servidor)', 'warn'); }
}

async function prodEliminarProveedor(id) {
  const lista = _prodGetProveedores();
  const p = lista.find(x => String(x.id) === String(id));
  if (!p) return;
  if (!confirm('¿Eliminar el proveedor "' + p.nombre + '"?')) return;
  _prodSetProveedores(lista.filter(x => String(x.id) !== String(id)));
  renderProdProveedoresParametros();
  prodCargarProveedoresTipos(undefined, undefined);
  try { await _prodGuardarTiposCafe(); } catch(e){ console.warn(e); }
}

function cargarProdParametros() {
  renderProdTiposCafeParametros();
  renderProdProveedoresParametros();
}

window.prodGuardarTipoCafe = prodGuardarTipoCafe;
window.prodEliminarTipoCafe = prodEliminarTipoCafe;
window.renderProdProveedoresParametros = renderProdProveedoresParametros;
window.prodLimpiarProveedorForm = prodLimpiarProveedorForm;
window.prodEditarProveedor = prodEditarProveedor;
window.prodGuardarProveedor = prodGuardarProveedor;
window.prodEliminarProveedor = prodEliminarProveedor;
window.cargarProdParametros = cargarProdParametros;



/* ---------------- Evaluación sensorial (por saco) ---------------- */
let _evalRecepcionId = null;
let _evalRows = [];

async function abrirEvaluacionSensorial(recepcionId) {
  if (!recepcionId) return showToast('Guarda la recepción y usa el botón de evaluación en la lista.', 'error');
  const r = (appState.prodRecepciones||[]).find(x => String(x.id)===String(recepcionId));
  if (!r) return showToast('Recepción no encontrada', 'error');
  _evalRecepcionId = String(recepcionId);
  const cont = gId('eval-sensorial-body');
  if (!cont) { console.warn('eval-sensorial-body no encontrado'); return showToast('No se pudo abrir la evaluación (falta el formulario). Recarga la página.', 'error'); }
  cont.innerHTML = '<tr><td colspan="4" class="p-3 text-center text-slate-400">Cargando sacos...</td></tr>';
  openModal('modal-prod-evaluacion-sensorial');
  let detalle = [];
  try { detalle = await _prodCargarSacosRecepcion(recepcionId); } catch(e) { console.warn(e); }
  if (!detalle.length) {
    cont.innerHTML = '<tr><td colspan="4" class="p-3 text-center text-slate-400">Esta recepción no tiene detalle de sacos. Edita la recepción y agrega sacos para evaluarlos.</td></tr>';
    _evalRows = [];
    return;
  }
  _evalRows = detalle.map((d, idx) => ({
    _id: d.id || _prodSacoNuevoId(),
    nro_saco: d.nro_saco ?? '',
    kg: d.kg ?? '',
    orden: d.orden ?? (idx+1),
    eval_sensorial: d.eval_sensorial || '',
    eval_motivo: d.eval_motivo || ''
  })).sort((a,b) => {
    const na = parseFloat(a.nro_saco), nb = parseFloat(b.nro_saco);
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
    if (Number.isFinite(na)) return -1;
    if (Number.isFinite(nb)) return 1;
    return String(a.nro_saco||'').localeCompare(String(b.nro_saco||''));
  });
  cont.innerHTML = _evalRows.map((row, idx) => {
    const nro = (row.nro_saco !== '' && row.nro_saco != null) ? row.nro_saco : (idx+1);
    const kg = (row.kg !== '' && row.kg != null) ? Number(row.kg).toFixed(2) : '0.00';
    const res = row.eval_sensorial || '';
    const mot = row.eval_motivo || '';
    return '<tr class="border-t border-slate-800">'
      + '<td class="p-2 text-white font-mono">'+esc(String(nro))+'</td>'
      + '<td class="p-2 text-slate-300">'+kg+'</td>'
      + '<td class="p-2"><select data-eval-idx="'+idx+'" onchange="prodToggleEvalMotivo('+idx+')" class="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-white outline-none">'
      + '<option value=""'+(res===''?' selected':'')+'>En blanco</option>'
      + '<option value="Aprobado"'+(res==='Aprobado'?' selected':'')+'>Aprobado</option>'
      + '<option value="Rechazado"'+(res==='Rechazado'?' selected':'')+'>Rechazado</option>'
      + '</select></td>'
      + '<td class="p-2"><input data-eval-motivo="'+idx+'" value="'+esc(mot)+'" placeholder="Motivo (si rechazado)" class="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-white outline-none '+(res==='Rechazado'?'':'opacity-60')+'" /></td>'
      + '</tr>';
  }).join('');
}
function prodToggleEvalMotivo(idx){
  const sel = document.querySelector('[data-eval-idx="'+idx+'"]');
  const inp = document.querySelector('[data-eval-motivo="'+idx+'"]');
  if(!sel||!inp) return;
  const rej = sel.value === 'Rechazado';
  inp.classList.toggle('opacity-60', !rej);
  if(rej) inp.focus();
}
async function aplicarEvaluacionSensorial(){
  if(!_evalRecepcionId) return;
  const rows = _evalRows || [];
  if(!rows.length) { closeModal('modal-prod-evaluacion-sensorial'); return; }
  for(let i=0;i<rows.length;i++){
    const sel = document.querySelector('[data-eval-idx="'+i+'"]');
    const inp = document.querySelector('[data-eval-motivo="'+i+'"]');
    const val = sel ? sel.value : '';
    const mot = inp ? inp.value.trim() : '';
    if(val === 'Rechazado' && !mot){
      showToast('Indica el motivo para el saco rechazado (fila '+(i+1)+')','error');
      if(inp) inp.focus();
      return;
    }
    rows[i].eval_sensorial = val;
    rows[i].eval_motivo = (val === 'Rechazado') ? mot : '';
  }
  try {
    // guardar evaluación por saco (update por fila)
    for(const row of rows){
      const { error } = await apiClient.from('prod_recepcion_cafe_sacos')
        .update({ eval_sensorial: row.eval_sensorial || null, eval_motivo: row.eval_motivo || null })
        .eq('id', row._id);
      if(error) throw error;
    }
    // resumen en observaciones de la recepción
    const r = (appState.prodRecepciones||[]).find(x => String(x.id)===String(_evalRecepcionId));
    const baseObs = String(r?.observaciones || '').replace(/\n?\[Sensorial\][^\n]*/g,'').trim();
    const rech = rows.filter(x=>x.eval_sensorial==='Rechazado');
    let nuevaObs = baseObs;
    if(rech.length){
      const resumen = '[Sensorial] ' + rech.map(x=>('Saco '+(x.nro_saco??'?')+': Rechazado - '+(x.eval_motivo||'sin motivo'))).join('; ');
      nuevaObs = (baseObs ? baseObs + '\n' : '') + resumen;
    }
    const { error: e2 } = await apiClient.from('prod_recepcion_cafe').update({ observaciones: nuevaObs }).eq('id', _evalRecepcionId);
    if(e2) throw e2;
    closeModal('modal-prod-evaluacion-sensorial');
    showToast('Evaluación sensorial guardada');
    await cargarProdRecepciones();
  } catch(e) {
    console.error('eval sensorial:', e);
    showToast('No se pudo guardar la evaluación: ' + (e.message||e), 'error');
  }
}
window.abrirEvaluacionSensorial = abrirEvaluacionSensorial;
window.prodToggleEvalMotivo = prodToggleEvalMotivo;
window.aplicarEvaluacionSensorial = aplicarEvaluacionSensorial;
window.eliminarProdRecepcion = eliminarProdRecepcion;
