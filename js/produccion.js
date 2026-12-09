/* js/produccion.js - Producción V1 (P1): Recepción de café + Selección café verde */
window.appState = window.appState || {};
appState.prodRecepciones = appState.prodRecepciones || [];
appState.prodSelecciones = appState.prodSelecciones || [];

function _prodPuede(accion) {
  const mods = (appState.usuarioActual && appState.usuarioActual.modulos) || appState.modulos || {};
  const m = mods.mod_produccion;
  if (!m) {
    const rol = appState.usuarioActual?.rol;
    if (rol === 'master' || rol === 'administrador') return accion === 'ver' || accion === 'crear' || accion === 'editar';
    return false;
  }
  if (accion === 'ver') return !!m.ver;
  if (accion === 'crear' || accion === 'editar') return !!m.escribir;
  if (accion === 'borrar') return !!m.borrar;
  return false;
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
    return [r.numero, r.proveedor, r.lote_proveedor, r.tipo_cafe, r.estado, r.fecha].some(v => String(v||'').toLowerCase().includes(q));
  });
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="8" class="p-4 text-center text-slate-500">Sin recepciones registradas.</td></tr>'; return; }
  const puedeEditar = _prodPuede('editar');
  tbody.innerHTML = rows.map(r => {
    const badge = r.estado === 'Anulado' ? 'bg-rose-900/40 text-rose-300' : 'bg-emerald-900/40 text-emerald-300';
    return `<tr class="hover:bg-slate-800/40">
      <td class="p-3 font-mono text-sky-300">${esc(r.numero ?? '')}</td>
      <td class="p-3 text-slate-300">${esc(r.fecha||'')}</td>
      <td class="p-3 text-white">${esc(r.proveedor||'')}</td>
      <td class="p-3 text-slate-300">${esc(r.lote_proveedor||'')}</td>
      <td class="p-3 text-slate-300">${esc(r.tipo_cafe||'')}</td>
      <td class="p-3 text-right text-white">${Number(r.cantidad_kg||0).toFixed(2)}</td>
      <td class="p-3"><span class="px-2 py-0.5 rounded text-[10px] ${badge}">${esc(r.estado||'')}</span></td>
      <td class="p-3 text-right">${puedeEditar ? `<button onclick="editarProdRecepcion('${r.id}')" class="text-sky-400 hover:text-sky-300 mr-2" title="Editar"><i class="fa-solid fa-pen"></i></button>` : ''}</td>
    </tr>`;
  }).join('');
}

function abrirModalProdRecepcion() {
  if (!_prodPuede('crear')) return showToast('Sin permiso para crear', 'error');
  gId('pr-id').value = '';
  gId('form-prod-recepcion').reset();
  gId('pr-fecha').value = new Date().toISOString().slice(0,10);
  gId('pr-estado').value = 'Recibido';
  gId('modal-prod-recepcion-titulo').innerText = 'Nueva recepción de café';
  openModal('modal-prod-recepcion');
}

function editarProdRecepcion(id) {
  if (!_prodPuede('editar')) return showToast('Sin permiso para editar', 'error');
  const r = (appState.prodRecepciones||[]).find(x => String(x.id)===String(id)); if (!r) return;
  gId('pr-id').value = r.id;
  gId('pr-fecha').value = r.fecha || '';
  gId('pr-proveedor').value = r.proveedor || '';
  gId('pr-lote-proveedor').value = r.lote_proveedor || '';
  gId('pr-tipo-cafe').value = r.tipo_cafe || '';
  gId('pr-cantidad').value = r.cantidad_kg ?? 0;
  gId('pr-sacos').value = r.sacos ?? 0;
  gId('pr-humedad').value = r.humedad_pct ?? '';
  gId('pr-merma').value = r.merma_pct ?? '';
  gId('pr-observaciones').value = r.observaciones || '';
  gId('pr-estado').value = r.estado || 'Recibido';
  gId('modal-prod-recepcion-titulo').innerText = 'Editar recepción de café';
  openModal('modal-prod-recepcion');
}

async function guardarProdRecepcion(ev) {
  ev.preventDefault();
  const id = gId('pr-id').value;
  if (id && !_prodPuede('editar')) return showToast('Sin permiso', 'error');
  if (!id && !_prodPuede('crear')) return showToast('Sin permiso', 'error');
  const payload = {
    fecha: gId('pr-fecha').value,
    proveedor: gId('pr-proveedor').value.trim(),
    lote_proveedor: gId('pr-lote-proveedor').value.trim(),
    tipo_cafe: gId('pr-tipo-cafe').value.trim(),
    cantidad_kg: parseFloat(gId('pr-cantidad').value || '0') || 0,
    sacos: parseInt(gId('pr-sacos').value || '0', 10) || 0,
    humedad_pct: gId('pr-humedad').value === '' ? null : parseFloat(gId('pr-humedad').value),
    merma_pct: gId('pr-merma').value === '' ? null : parseFloat(gId('pr-merma').value),
    observaciones: gId('pr-observaciones').value.trim(),
    estado: gId('pr-estado').value,
    empresa_id: (appState.empresaActivaId || appState.empresaActiva?.id || 'default')
  };
  if (!payload.fecha || !payload.proveedor) return showToast('Fecha y proveedor son requeridos', 'error');
  let error;
  if (id) ({ error } = await apiClient.from('prod_recepcion_cafe').update(payload).eq('id', id));
  else {
    const numero = await _prodSiguienteNumero('prod_recepcion');
    ({ error } = await apiClient.from('prod_recepcion_cafe').insert([{ ...payload, numero }]));
  }
  if (error) { console.error(error); return showToast('Error al guardar: ' + (error.message||error), 'error'); }
  closeModal('modal-prod-recepcion');
  showToast(id ? 'Recepción actualizada' : 'Recepción registrada');
  await cargarProdRecepciones();
}

/* ---------------- Selección café verde ---------------- */
async function cargarProdSelecciones() {
  if (!_prodPuede('ver')) return;
  const { data, error } = await apiClient.from('prod_seleccion_cafe_verde').select('*').order('fecha', { ascending: false }).limit(500);
  if (error) { console.warn('prod_seleccion_cafe_verde:', error); showToast('No se pudieron cargar selecciones', 'error'); return; }
  appState.prodSelecciones = data || [];
  renderProdSelecciones();
}

function renderProdSelecciones() {
  const tbody = gId('prod-seleccion-body'); if (!tbody) return;
  const q = ((gId('prod-seleccion-buscar')?.value) || '').toLowerCase().trim();
  const rows = (appState.prodSelecciones || []).filter(r => {
    if (!q) return true;
    return [r.numero, r.lote, r.responsable, r.defecto_principal, r.estado, r.fecha].some(v => String(v||'').toLowerCase().includes(q));
  });
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="8" class="p-4 text-center text-slate-500">Sin selecciones registradas.</td></tr>'; return; }
  const puedeEditar = _prodPuede('editar');
  tbody.innerHTML = rows.map(r => {
    const badge = r.estado === 'Cerrado' ? 'bg-emerald-900/40 text-emerald-300' : (r.estado === 'Anulado' ? 'bg-rose-900/40 text-rose-300' : 'bg-amber-900/40 text-amber-300');
    return `<tr class="hover:bg-slate-800/40">
      <td class="p-3 font-mono text-sky-300">${esc(r.numero ?? '')}</td>
      <td class="p-3 text-slate-300">${esc(r.fecha||'')}</td>
      <td class="p-3 text-white">${esc(r.lote||'')}</td>
      <td class="p-3 text-right text-white">${Number(r.cantidad_entrada_kg||0).toFixed(2)}</td>
      <td class="p-3 text-right text-emerald-300">${Number(r.cantidad_seleccionada_kg||0).toFixed(2)}</td>
      <td class="p-3 text-right text-amber-300">${Number(r.merma_kg||0).toFixed(2)}</td>
      <td class="p-3"><span class="px-2 py-0.5 rounded text-[10px] ${badge}">${esc(r.estado||'')}</span></td>
      <td class="p-3 text-right">${puedeEditar ? `<button onclick="editarProdSeleccion('${r.id}')" class="text-sky-400 hover:text-sky-300 mr-2" title="Editar"><i class="fa-solid fa-pen"></i></button>` : ''}</td>
    </tr>`;
  }).join('');
}

function abrirModalProdSeleccion() {
  if (!_prodPuede('crear')) return showToast('Sin permiso para crear', 'error');
  gId('ps-id').value = '';
  gId('form-prod-seleccion').reset();
  gId('ps-fecha').value = new Date().toISOString().slice(0,10);
  gId('ps-estado').value = 'En proceso';
  _poblarRecepcionesSelect();
  gId('modal-prod-seleccion-titulo').innerText = 'Nueva selección de café verde';
  openModal('modal-prod-seleccion');
}

function _poblarRecepcionesSelect() {
  const sel = gId('ps-recepcion'); if (!sel) return;
  const actual = sel.value;
  const recs = (appState.prodRecepciones||[]).filter(r => r.estado !== 'Anulado');
  sel.innerHTML = '<option value="">(opcional) Seleccione recepción</option>' + recs.map(r => `<option value="${esc(r.id)}">#${esc(r.numero||'')} - ${esc(r.proveedor||'')} ${esc(r.lote_proveedor||'')}</option>`).join('');
  if ([...sel.options].some(o => o.value === actual)) sel.value = actual;
}

function editarProdSeleccion(id) {
  if (!_prodPuede('editar')) return showToast('Sin permiso para editar', 'error');
  const r = (appState.prodSelecciones||[]).find(x => String(x.id)===String(id)); if (!r) return;
  _poblarRecepcionesSelect();
  gId('ps-id').value = r.id;
  gId('ps-fecha').value = r.fecha || '';
  gId('ps-recepcion').value = r.recepcion_id || '';
  gId('ps-lote').value = r.lote || '';
  gId('ps-cant-entrada').value = r.cantidad_entrada_kg ?? 0;
  gId('ps-cant-seleccionada').value = r.cantidad_seleccionada_kg ?? 0;
  gId('ps-merma').value = r.merma_kg ?? 0;
  gId('ps-defecto').value = r.defecto_principal || '';
  gId('ps-responsable').value = r.responsable || '';
  gId('ps-observaciones').value = r.observaciones || '';
  gId('ps-estado').value = r.estado || 'En proceso';
  gId('modal-prod-seleccion-titulo').innerText = 'Editar selección de café verde';
  openModal('modal-prod-seleccion');
}

async function guardarProdSeleccion(ev) {
  ev.preventDefault();
  const id = gId('ps-id').value;
  if (id && !_prodPuede('editar')) return showToast('Sin permiso', 'error');
  if (!id && !_prodPuede('crear')) return showToast('Sin permiso', 'error');
  const payload = {
    fecha: gId('ps-fecha').value,
    recepcion_id: gId('ps-recepcion').value || null,
    lote: gId('ps-lote').value.trim(),
    cantidad_entrada_kg: parseFloat(gId('ps-cant-entrada').value || '0') || 0,
    cantidad_seleccionada_kg: parseFloat(gId('ps-cant-seleccionada').value || '0') || 0,
    merma_kg: parseFloat(gId('ps-merma').value || '0') || 0,
    defecto_principal: gId('ps-defecto').value.trim(),
    responsable: gId('ps-responsable').value.trim(),
    observaciones: gId('ps-observaciones').value.trim(),
    estado: gId('ps-estado').value,
    empresa_id: (appState.empresaActivaId || appState.empresaActiva?.id || 'default')
  };
  if (!payload.fecha) return showToast('Fecha requerida', 'error');
  let error;
  if (id) ({ error } = await apiClient.from('prod_seleccion_cafe_verde').update(payload).eq('id', id));
  else {
    const numero = await _prodSiguienteNumero('prod_seleccion');
    ({ error } = await apiClient.from('prod_seleccion_cafe_verde').insert([{ ...payload, numero }]));
  }
  if (error) { console.error(error); return showToast('Error al guardar: ' + (error.message||error), 'error'); }
  closeModal('modal-prod-seleccion');
  showToast(id ? 'Selección actualizada' : 'Selección registrada');
  await cargarProdSelecciones();
}

window.cargarProdRecepciones = cargarProdRecepciones;
window.renderProdRecepciones = renderProdRecepciones;
window.abrirModalProdRecepcion = abrirModalProdRecepcion;
window.editarProdRecepcion = editarProdRecepcion;
window.guardarProdRecepcion = guardarProdRecepcion;
window.cargarProdSelecciones = cargarProdSelecciones;
window.renderProdSelecciones = renderProdSelecciones;
window.abrirModalProdSeleccion = abrirModalProdSeleccion;
window.editarProdSeleccion = editarProdSeleccion;
window.guardarProdSeleccion = guardarProdSeleccion;
