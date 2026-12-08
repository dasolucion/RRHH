/* js/ventas.js - Etapa 1: Catálogos Clientes y Productos (Ventas) */
window.appState = window.appState || {};
appState.ventasClientes = appState.ventasClientes || [];
appState.ventasProductos = appState.ventasProductos || [];

function _ventasPuede(accion) {
  const mods = (appState.usuarioActual && appState.usuarioActual.modulos) || appState.modulos || {};
  const m = mods.mod_ventas;
  if (!m) {
    const rol = appState.usuarioActual?.rol;
    if (rol === 'master' || rol === 'administrador') return accion === 'ver' || accion === 'crear' || accion === 'editar';
    return false;
  }
  if (accion === 'ver') return !!m.ver;
  if (accion === 'crear' || accion === 'editar') return !!m.escribir;
  if (accion === 'borrar') return !!m.borrar; // NO encendido por default
  return false;
}

/* ---------------- Datos maestros ---------------- */
const VENTAS_MAESTROS = {
  categorias: { tabla: 'ventas_categorias', tbody: 'ventas-cat-body', input: 'ventas-cat-nuevo', label: 'categoría' },
  grupos:     { tabla: 'ventas_grupos', tbody: 'ventas-grupo-body', input: 'ventas-grupo-nuevo', label: 'grupo' },
  tipos:      { tabla: 'ventas_tipos_cliente', tbody: 'ventas-tipo-body', input: 'ventas-tipo-nuevo', label: 'tipo de cliente' }
};
appState.ventasMaestros = appState.ventasMaestros || { categorias: [], grupos: [], tipos: [] };

async function cargarVentasMaestros() {
  if (!_ventasPuede('ver')) return;
  for (const [k, cfg] of Object.entries(VENTAS_MAESTROS)) {
    const { data, error } = await apiClient.from(cfg.tabla).select('*').order('nombre', { ascending: true }).limit(500);
    if (error) { console.warn(cfg.tabla, error); continue; }
    appState.ventasMaestros[k] = data || [];
    renderVentasMaestro(k);
  }
  _poblarSelectsMaestros();
}

function renderVentasMaestro(k) {
  const cfg = VENTAS_MAESTROS[k];
  const tbody = gId(cfg.tbody); if (!tbody) return;
  const rows = (appState.ventasMaestros[k] || []).filter(r => String(r.estado||'Activo') === 'Activo');
  if (!rows.length) { tbody.innerHTML = `<tr><td colspan="4" class="p-3 text-center text-slate-500">Sin ${cfg.label}s.</td></tr>`; return; }
  const puedeEditar = _ventasPuede('editar');
  tbody.innerHTML = rows.map(r => `<tr class="hover:bg-slate-800/40">
    <td class="p-2.5 font-mono text-slate-500 text-[10px] truncate">${esc(String(r.id).slice(0,8))}</td>
    <td class="p-2.5 text-white">${esc(r.nombre||'')}</td>
    <td class="p-2.5 text-slate-400 text-[10px]">${esc(r.estado||'Activo')}</td>
    <td class="p-2.5 text-right whitespace-nowrap">${puedeEditar ? `<button onclick="renombrarVentasMaestro('${k}','${r.id}')" class="text-sky-400 mr-2" title="Renombrar"><i class="fa-solid fa-pen"></i></button><button onclick="desactivarVentasMaestro('${k}','${r.id}')" class="text-amber-400 mr-2" title="Desactivar"><i class="fa-solid fa-power-off"></i></button>` : ''}<button onclick="confirmarBorrarVentasMaestro('${k}','${r.id}','${esc(r.nombre||'')}')" class="text-rose-400 hover:text-rose-300" title="Eliminar"><i class="fa-solid fa-trash"></i></button></td>
  </tr>`).join('');
}

async function crearVentasMaestro(k) {
  if (!_ventasPuede('crear')) return showToast('Sin permiso para crear', 'error');
  const input = gId(VENTAS_MAESTROS[k].input);
  const nombre = (input?.value || '').trim();
  if (!nombre) return showToast('Escriba el nombre', 'error');
  const { error } = await apiClient.from(VENTAS_MAESTROS[k].tabla).insert([{ id: 'usr-' + Date.now() + '-' + Math.floor(Math.random()*1000), nombre, estado: 'Activo' }]);
  if (error) return showToast('Error: ' + (error.message||error), 'error');
  input.value = '';
  showToast(`${VENTAS_MAESTROS[k].label} creado`);
  await cargarVentasMaestros();
}

async function renombrarVentasMaestro(k, id) {
  if (!_ventasPuede('editar')) return showToast('Sin permiso para editar', 'error');
  const item = (appState.ventasMaestros[k]||[]).find(x => String(x.id) === String(id));
  const nombre = prompt('Nuevo nombre:', item?.nombre || '');
  if (!nombre || !nombre.trim()) return;
  const { error } = await apiClient.from(VENTAS_MAESTROS[k].tabla).update({ nombre: nombre.trim() }).eq('id', id);
  if (error) return showToast('Error: ' + (error.message||error), 'error');
  showToast('Actualizado');
  await cargarVentasMaestros();
}

async function desactivarVentasMaestro(k, id) {
  if (!_ventasPuede('editar')) return showToast('Sin permiso', 'error');
  const { error } = await apiClient.from(VENTAS_MAESTROS[k].tabla).update({ estado: 'Inactivo' }).eq('id', id);
  if (error) return showToast('Error: ' + (error.message||error), 'error');
  showToast('Desactivado');
  await cargarVentasMaestros();
}

function _poblarSelectsMaestros() {
  const llenar = (id, lista, placeholder) => {
    const sel = gId(id); if (!sel) return;
    const actual = sel.value;
    sel.innerHTML = `<option value="">${placeholder}</option>` + (lista||[]).filter(r => String(r.estado||'Activo')==='Activo').map(r => `<option value="${esc(r.nombre)}">${esc(r.nombre)}</option>`).join('');
    if ([...sel.options].some(o => o.value === actual)) sel.value = actual;
  };
  llenar('vp-categoria', appState.ventasMaestros.categorias, 'Seleccione categoría');
  llenar('vp-grupo', appState.ventasMaestros.grupos, 'Seleccione grupo');
  llenar('vc-tipo', appState.ventasMaestros.tipos, 'Seleccione tipo');
  const dl = gId('vc-tipo-list');
  if (dl) dl.innerHTML = (appState.ventasMaestros.tipos||[]).map(r => `<option value="${esc(r.nombre)}">`).join('');
}

function _enUso(tablas) {
  // devuelve cuántos registros activos usan un valor
  return tablas;
}

async function contarUsoMaestro(k, nombre) {
  const checks = {
    categorias: [['ventas_productos','categoria',nombre]],
    grupos: [['ventas_productos','grupo_id',nombre]],
    tipos: [['ventas_clientes','tipo_cliente',nombre]]
  }[k] || [];
  let total = 0;
  for (const [tabla, col, val] of checks) {
    const { data, error } = await apiClient.from(tabla).select('id').eq(col, val).limit(1000);
    if (!error && data) total += data.length;
  }
  return total;
}

window.crearVentasMaestro = crearVentasMaestro;
window.renombrarVentasMaestro = renombrarVentasMaestro;
window.desactivarVentasMaestro = desactivarVentasMaestro;
window.cargarVentasMaestros = cargarVentasMaestros;

async function cargarVentasClientes() {
  if (!_ventasPuede('ver')) return;
  const { data, error } = await apiClient.from('ventas_clientes').select('*').order('created_at', { ascending: false }).limit(500);
  if (error) { console.warn('ventas_clientes:', error); showToast('No se pudieron cargar clientes', 'error'); return; }
  appState.ventasClientes = data || [];
  renderVentasClientes();
}

function renderVentasClientes() {
  const tbody = gId('ventas-clientes-body'); if (!tbody) return;
  const q = ((gId('ventas-cli-buscar')?.value) || '').toLowerCase().trim();
  const rows = (appState.ventasClientes || []).filter(c => {
    if (!q) return true;
    return [c.cod_cliente, c.razon_social, c.rif, c.telefono, c.tipo_cliente, c.status].some(v => String(v||'').toLowerCase().includes(q));
  });
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="8" class="p-4 text-center text-slate-500">Sin clientes.</td></tr>'; return; }
  const puedeEditar = _ventasPuede('editar');
  tbody.innerHTML = rows.map(c => {
    const st = String(c.status||'Activo');
    const badge = st === 'Activo' ? '<span class="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded font-bold">Activo</span>' : '<span class="text-[10px] bg-slate-800 text-slate-300 border border-slate-700 px-2 py-0.5 rounded font-bold">Inactivo</span>';
    return `<tr class="hover:bg-slate-800/40">
      <td class="p-3 font-mono text-sky-300">${esc(c.cod_cliente||'')}</td>
      <td class="p-3 font-medium text-white">${esc(c.razon_social||'')}</td>
      <td class="p-3 text-slate-400">${esc((c.letra?c.letra+'-':'') + (c.rif||''))}</td>
      <td class="p-3 text-slate-400">${esc(c.telefono||'')}</td>
      <td class="p-3 text-slate-400">${esc(c.tipo_cliente||'')}</td>
      <td class="p-3 text-slate-400">${esc(c.vendedor_id||'')}</td>
      <td class="p-3">${badge}</td>
      <td class="p-3 text-right">${puedeEditar ? `<button onclick="editarVentaCliente('${c.id}')" class="text-sky-400 hover:text-sky-300 mr-2" title="Editar"><i class="fa-solid fa-pen"></i></button><button onclick="toggleVentaCliente('${c.id}')" class="text-amber-400 hover:text-amber-300 mr-2" title="Activar/Desactivar"><i class="fa-solid fa-power-off"></i></button>` : ''}${_ventasPuede('borrar') ? `<button onclick="confirmarBorrarVentaCliente('${c.id}','${esc(c.cod_cliente||'')}')" class="text-rose-400 hover:text-rose-300" title="Eliminar"><i class="fa-solid fa-trash"></i></button>` : (puedeEditar?'':'<span class="text-slate-600">—</span>')}</td>
    </tr>`;
  }).join('');
}

async function _siguienteCodigoCliente() {
  // Busca el máximo numérico existente CL-XXXXXX
  const { data } = await apiClient.from('ventas_clientes').select('cod_cliente').order('cod_cliente', { ascending: false }).limit(200);
  let max = 0;
  (data||[]).forEach(r => { const m = String(r.cod_cliente||'').match(/CL-(\d+)/i); if (m) max = Math.max(max, parseInt(m[1],10)||0); });
  const next = max + 1;
  return 'CL-' + String(next).padStart(6,'0');
}

async function abrirModalVentaCliente() {
  if (!_ventasPuede('crear')) return showToast('Sin permiso para crear clientes', 'error');
  gId('vc-id').value = '';
  gId('form-venta-cliente').reset();
  gId('vc-status').value = 'Activo';
  gId('vc-letra').value = 'J';
  gId('vc-tipo-precio').value = 'Distribuidor';
  gId('modal-venta-cliente-titulo').innerText = 'Nuevo cliente';
  gId('vc-codigo').value = await _siguienteCodigoCliente();
  openModal('modal-venta-cliente');
}

function editarVentaCliente(id) {
  if (!_ventasPuede('editar')) return showToast('Sin permiso para editar', 'error');
  const c = (appState.ventasClientes||[]).find(x => String(x.id) === String(id));
  if (!c) return;
  gId('vc-id').value = c.id;
  gId('vc-codigo').value = c.cod_cliente || '';
  gId('vc-razon').value = c.razon_social || '';
  gId('vc-letra').value = c.letra || 'J';
  gId('vc-rif').value = c.rif || '';
  gId('vc-telefono').value = c.telefono || '';
  gId('vc-direccion').value = c.direccion || '';
  gId('vc-email').value = c.email || '';
  gId('vc-tipo').value = c.tipo_cliente || '';
  gId('vc-tipo-precio').value = c.tipo_precio || 'Distribuidor';
  gId('vc-status').value = c.status || 'Activo';
  gId('vc-credito-dias').value = c.credito_dias ?? 0;
  gId('vc-credito-monto').value = c.credito_monto ?? 0;
  gId('vc-notas').value = c.notas || '';
  gId('modal-venta-cliente-titulo').innerText = 'Editar cliente';
  openModal('modal-venta-cliente');
}

async function guardarVentaCliente(ev) {
  ev.preventDefault();
  const id = gId('vc-id').value;
  if (id && !_ventasPuede('editar')) return showToast('Sin permiso para editar', 'error');
  if (!id && !_ventasPuede('crear')) return showToast('Sin permiso para crear', 'error');
  const payload = {
    cod_cliente: gId('vc-codigo').value.trim(),
    razon_social: gId('vc-razon').value.trim(),
    letra: gId('vc-letra').value,
    rif: gId('vc-rif').value.trim(),
    telefono: gId('vc-telefono').value.trim(),
    direccion: gId('vc-direccion').value.trim(),
    email: gId('vc-email').value.trim(),
    tipo_cliente: gId('vc-tipo').value.trim(),
    tipo_precio: gId('vc-tipo-precio').value,
    status: gId('vc-status').value,
    credito_dias: parseInt(gId('vc-credito-dias').value || '0', 10) || 0,
    credito_monto: parseFloat(gId('vc-credito-monto').value || '0') || 0,
    notas: gId('vc-notas').value.trim(),
    empresa_id: (appState.empresaActivaId || appState.empresaActiva?.id || 'default')
  };
  if (!payload.razon_social) return showToast('Razón social requerida', 'error');
  let error;
  if (id) {
    ({ error } = await apiClient.from('ventas_clientes').update(payload).eq('id', id));
  } else {
    ({ error } = await apiClient.from('ventas_clientes').insert([payload]));
  }
  if (error) { console.error(error); return showToast('Error al guardar cliente: ' + (error.message||error), 'error'); }
  closeModal('modal-venta-cliente');
  showToast(id ? 'Cliente actualizado' : 'Cliente creado');
  await cargarVentasClientes();
}

async function toggleVentaCliente(id) {
  if (!_ventasPuede('editar')) return showToast('Sin permiso', 'error');
  const c = (appState.ventasClientes||[]).find(x => String(x.id) === String(id));
  if (!c) return;
  const nuevo = String(c.status) === 'Activo' ? 'Inactivo' : 'Activo';
  const { error } = await apiClient.from('ventas_clientes').update({ status: nuevo }).eq('id', id);
  if (error) return showToast('Error: ' + (error.message||error), 'error');
  showToast(`Cliente ${nuevo.toLowerCase()}`);
  await cargarVentasClientes();
}

/* ---------------- Productos ---------------- */
async function cargarVentasProductos() {
  if (!_ventasPuede('ver')) return;
  const { data, error } = await apiClient.from('ventas_productos').select('*').order('created_at', { ascending: false }).limit(500);
  if (error) { console.warn('ventas_productos:', error); showToast('No se pudieron cargar productos', 'error'); return; }
  appState.ventasProductos = data || [];
  renderVentasProductos();
}

function renderVentasProductos() {
  const tbody = gId('ventas-productos-body'); if (!tbody) return;
  const q = ((gId('ventas-prod-buscar')?.value) || '').toLowerCase().trim();
  const rows = (appState.ventasProductos || []).filter(p => {
    if (!q) return true;
    return [p.codigo, p.descripcion, p.categoria, p.grupo_id, p.status].some(v => String(v||'').toLowerCase().includes(q));
  });
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="9" class="p-4 text-center text-slate-500">Sin productos.</td></tr>'; return; }
  const puedeEditar = _ventasPuede('editar');
  tbody.innerHTML = rows.map(p => {
    const st = String(p.status||'Activo');
    const badge = st === 'Activo' ? '<span class="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded font-bold">Activo</span>' : '<span class="text-[10px] bg-slate-800 text-slate-300 border border-slate-700 px-2 py-0.5 rounded font-bold">Inactivo</span>';
    const iva = p.iva_tipo === 'E' ? '<span class="text-amber-300">(E)</span>' : `<span class="text-slate-300">(G ${p.iva_pct ?? 16}%)</span>`;
    const n = v => (v === null || v === undefined || v === '') ? '—' : Number(v).toFixed(2);
    return `<tr class="hover:bg-slate-800/40">
      <td class="p-3 font-mono text-sky-300">${esc(p.codigo||'')}</td>
      <td class="p-3 font-medium text-white">${esc(p.descripcion||'')}</td>
      <td class="p-3 text-slate-400">${esc(p.categoria||p.grupo_id||'')}</td>
      <td class="p-3">${iva}</td>
      <td class="p-3 text-right font-mono">${n(p.precio_distribuidor)}</td>
      <td class="p-3 text-right font-mono">${n(p.precio_mayor)}</td>
      <td class="p-3 text-right font-mono">${n(p.precio_retail)}</td>
      <td class="p-3">${badge}</td>
      <td class="p-3 text-right">${puedeEditar ? `<button onclick="editarVentaProducto('${p.id}')" class="text-sky-400 hover:text-sky-300 mr-2" title="Editar"><i class="fa-solid fa-pen"></i></button><button onclick="toggleVentaProducto('${p.id}')" class="text-amber-400 hover:text-amber-300 mr-2" title="Activar/Desactivar"><i class="fa-solid fa-power-off"></i></button>` : ''}${_ventasPuede('borrar') ? `<button onclick="confirmarBorrarVentaProducto('${p.id}','${esc(p.codigo||'')}')" class="text-rose-400 hover:text-rose-300" title="Eliminar"><i class="fa-solid fa-trash"></i></button>` : (puedeEditar?'':'<span class="text-slate-600">—</span>')}</td>
    </tr>`;
  }).join('');
}

function abrirModalVentaProducto() {
  if (!_ventasPuede('crear')) return showToast('Sin permiso para crear productos', 'error');
  gId('vp-id').value = '';
  gId('form-venta-producto').reset();
  gId('vp-status').value = 'Activo';
  gId('vp-iva-tipo').value = 'G';
  gId('vp-iva-pct').value = '16';
  gId('modal-venta-producto-titulo').innerText = 'Nuevo producto';
  openModal('modal-venta-producto');
}

function editarVentaProducto(id) {
  if (!_ventasPuede('editar')) return showToast('Sin permiso para editar', 'error');
  const p = (appState.ventasProductos||[]).find(x => String(x.id) === String(id));
  if (!p) return;
  gId('vp-id').value = p.id;
  gId('vp-codigo').value = p.codigo || '';
  gId('vp-descripcion').value = p.descripcion || '';
  gId('vp-categoria').value = p.categoria || '';
  gId('vp-grupo').value = p.grupo_id || '';
  gId('vp-presentacion').value = p.presentacion ?? '';
  gId('vp-iva-tipo').value = p.iva_tipo || 'G';
  gId('vp-iva-pct').value = p.iva_pct ?? 16;
  gId('vp-status').value = p.status || 'Activo';
  gId('vp-pdist').value = p.precio_distribuidor ?? 0;
  gId('vp-pmayor').value = p.precio_mayor ?? 0;
  gId('vp-pretail').value = p.precio_retail ?? 0;
  gId('modal-venta-producto-titulo').innerText = 'Editar producto';
  openModal('modal-venta-producto');
}

async function guardarVentaProducto(ev) {
  ev.preventDefault();
  const id = gId('vp-id').value;
  if (id && !_ventasPuede('editar')) return showToast('Sin permiso para editar', 'error');
  if (!id && !_ventasPuede('crear')) return showToast('Sin permiso para crear', 'error');
  const payload = {
    codigo: gId('vp-codigo').value.trim(),
    descripcion: gId('vp-descripcion').value.trim(),
    categoria: gId('vp-categoria').value.trim(),
    grupo_id: gId('vp-grupo').value.trim(),
    presentacion: gId('vp-presentacion').value === '' ? null : parseFloat(gId('vp-presentacion').value),
    iva_tipo: gId('vp-iva-tipo').value,
    iva_pct: parseFloat(gId('vp-iva-pct').value || '0') || 0,
    status: gId('vp-status').value,
    precio_distribuidor: parseFloat(gId('vp-pdist').value || '0') || 0,
    precio_mayor: parseFloat(gId('vp-pmayor').value || '0') || 0,
    precio_retail: parseFloat(gId('vp-pretail').value || '0') || 0,
    empresa_id: (appState.empresaActivaId || appState.empresaActiva?.id || 'default')
  };
  if (!payload.codigo || !payload.descripcion) return showToast('Código y descripción son requeridos', 'error');
  let error;
  if (id) {
    ({ error } = await apiClient.from('ventas_productos').update(payload).eq('id', id));
  } else {
    ({ error } = await apiClient.from('ventas_productos').insert([payload]));
  }
  if (error) { console.error(error); return showToast('Error al guardar producto: ' + (error.message||error), 'error'); }
  closeModal('modal-venta-producto');
  showToast(id ? 'Producto actualizado' : 'Producto creado');
  await cargarVentasProductos();
}

async function toggleVentaProducto(id) {
  if (!_ventasPuede('editar')) return showToast('Sin permiso', 'error');
  const p = (appState.ventasProductos||[]).find(x => String(x.id) === String(id));
  if (!p) return;
  const nuevo = String(p.status) === 'Activo' ? 'Inactivo' : 'Activo';
  const { error } = await apiClient.from('ventas_productos').update({ status: nuevo }).eq('id', id);
  if (error) return showToast('Error: ' + (error.message||error), 'error');
  showToast(`Producto ${nuevo.toLowerCase()}`);
  await cargarVentasProductos();
}

/* ---------------- Borrado físico (requiere permiso BORRAR explícito) ---------------- */
let _ventasBorrarPendiente = null;

function confirmarBorrarVenta(tabla, id, codigo, tipo) {
  if (!_ventasPuede('borrar')) return showToast('Su rol no tiene permiso BORRAR en Ventas', 'error');
  _ventasBorrarPendiente = { tabla, id, codigo, tipo };
  gId('ventas-borrar-codigo').innerText = codigo;
  gId('ventas-borrar-tipo').innerText = tipo;
  openModal('modal-ventas-borrar');
}

function confirmarBorrarVentaCliente(id, codigo) { confirmarBorrarVenta('ventas_clientes', id, codigo, 'cliente'); }
function confirmarBorrarVentaProducto(id, codigo) { confirmarBorrarVenta('ventas_productos', id, codigo, 'producto'); }

async function confirmarBorrarVentasMaestro(k, id, nombre) {
  if (!_ventasPuede('borrar')) return showToast('Su rol no tiene permiso BORRAR en Ventas', 'error');
  const n = await contarUsoMaestro(k, nombre);
  if (n > 0) return showToast(`En uso por ${n} registro(s); no se puede eliminar`, 'error');
  _ventasBorrarPendiente = { tabla: VENTAS_MAESTROS[k].tabla, id, codigo: nombre, tipo: VENTAS_MAESTROS[k].label, maestro: k };
  gId('ventas-borrar-codigo').innerText = nombre;
  gId('ventas-borrar-tipo').innerText = VENTAS_MAESTROS[k].label;
  openModal('modal-ventas-borrar');
}

async function ejecutarBorrarVenta() {
  if (!_ventasBorrarPendiente) return;
  const p = _ventasBorrarPendiente;
  const { error } = await apiClient.from(p.tabla).delete().eq('id', p.id);
  _ventasBorrarPendiente = null;
  closeModal('modal-ventas-borrar');
  if (error) return showToast('No se pudo eliminar: ' + (error.message||error), 'error');
  showToast(`${p.tipo} ${p.codigo} eliminado`);
  if (p.maestro) { await cargarVentasMaestros(); return; }
  if (p.tabla === 'ventas_productos') await cargarVentasProductos();
  else await cargarVentasClientes();
}

window.confirmarBorrarVentaCliente = confirmarBorrarVentaCliente;
window.confirmarBorrarVentaProducto = confirmarBorrarVentaProducto;
window.confirmarBorrarVentasMaestro = confirmarBorrarVentasMaestro;
window.ejecutarBorrarVenta = ejecutarBorrarVenta;
window.contarUsoMaestro = contarUsoMaestro;

window.cargarVentasClientes = cargarVentasClientes;
window.renderVentasClientes = renderVentasClientes;
window.abrirModalVentaCliente = abrirModalVentaCliente;
window.editarVentaCliente = editarVentaCliente;
window.guardarVentaCliente = guardarVentaCliente;
window.toggleVentaCliente = toggleVentaCliente;
window.cargarVentasProductos = cargarVentasProductos;
window.renderVentasProductos = renderVentasProductos;
window.abrirModalVentaProducto = abrirModalVentaProducto;
window.editarVentaProducto = editarVentaProducto;
window.guardarVentaProducto = guardarVentaProducto;
window.toggleVentaProducto = toggleVentaProducto;
