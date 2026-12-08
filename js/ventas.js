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
  if (!rows.length) { tbody.innerHTML = `<tr><td colspan="3" class="p-3 text-center text-slate-500">Sin ${cfg.label}s.</td></tr>`; return; }
  const puedeEditar = _ventasPuede('editar');
  tbody.innerHTML = rows.map(r => `<tr class="hover:bg-slate-800/40">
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
  else if (p.tabla === 'ventas_pedidos') await cargarVentasPedidos();
  else if (p.tabla === 'ventas_entregas') await cargarVentasEntregas();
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

/* =====================================================================
   ETAPA 2a — Pedidos y Notas de Entrega
   Decisiones simples (para revisar con el usuario):
   - Pedido/Nota = número entero secuencial (usa ventas_secuencias).
   - Estado Pedido: Pendiente / Entregado / Anulado. Entrega: Activa / Recibida / Anulada.
   - Precio de línea según tipo_precio del cliente; si no hay, retail.
   - "Anular" cambia el estado; el borrado físico sigue pidiendo permiso BORRAR.
   ===================================================================== */
appState.ventasPedidos = appState.ventasPedidos || [];
appState.ventasEntregas = appState.ventasEntregas || [];
let _vpLineas = [];
let _veLineas = [];

async function _ventasSiguienteNumero(tipo) {
  // Secuencia central; si falla, cae al máximo existente para no romper la numeración.
  const { data } = await apiClient.from('ventas_secuencias').select('*').eq('empresa_id', 'default').eq('tipo', tipo).limit(1);
  const fila = (data || [])[0];
  if (fila) {
    const next = Number(fila.ultimo_num || 0) + 1;
    await apiClient.from('ventas_secuencias').update({ ultimo_num: next, updated_at: new Date().toISOString() }).eq('empresa_id', 'default').eq('tipo', tipo);
    return next;
  }
  const tabla = tipo === 'pedido' ? 'ventas_pedidos' : 'ventas_entregas';
  const { data: docs } = await apiClient.from(tabla).select('numero').order('numero', { ascending: false }).limit(1);
  return (Number(docs?.[0]?.numero || 0)) + 1;
}

function _vpCliente() {
  const id = gId('vp-cliente')?.value;
  return (appState.ventasClientes || []).find(c => String(c.id) === String(id));
}
function _precioParaCliente(p) {
  const c = _vpCliente();
  const tp = String(c?.tipo_precio || '').toLowerCase();
  if (tp.includes('distrib')) return Number(p.precio_distribuidor || 0);
  if (tp.includes('mayor')) return Number(p.precio_mayor || 0);
  if (tp.includes('emple')) return Number(p.precio_empleado || 0);
  return Number(p.precio_retail || 0);
}

async function cargarVentasPedidos() {
  if (!_ventasPuede('ver')) return;
  const { data, error } = await apiClient.from('ventas_pedidos').select('*').order('numero', { ascending: false }).limit(500);
  if (error) { console.warn('ventas_pedidos:', error); return showToast('No se pudieron cargar pedidos', 'error'); }
  appState.ventasPedidos = data || [];
  renderVentasPedidos();
}

function renderVentasPedidos() {
  const tbody = gId('ventas-pedidos-body'); if (!tbody) return;
  const q = (gId('vp-buscar')?.value || '').toLowerCase().trim();
  const estado = gId('vp-filtro-estado')?.value || '';
  const mes = gId('vp-filtro-mes')?.value || '';
  const nombreCliente = id => (appState.ventasClientes || []).find(c => String(c.id) === String(id))?.razon_social || '—';
  const rifCliente = id => (appState.ventasClientes || []).find(c => String(c.id) === String(id))?.rif || '';
  const rows = (appState.ventasPedidos || []).filter(p => {
    if (estado && String(p.status) !== estado) return false;
    if (mes && String(p.fecha || '').slice(0, 7) !== mes) return false;
    if (!q) return true;
    return [p.numero, nombreCliente(p.cliente_id), rifCliente(p.cliente_id), p.comentarios].some(v => String(v || '').toLowerCase().includes(q));
  });
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="7" class="p-4 text-center text-slate-500">Sin pedidos.</td></tr>'; return; }
  const puedeEditar = _ventasPuede('editar');
  tbody.innerHTML = rows.map(p => {
    const st = String(p.status || 'Pendiente');
    const badge = `<span class="px-2 py-0.5 rounded text-[10px] ${st === 'Entregado' ? 'bg-emerald-900/40 text-emerald-300' : st === 'Anulado' ? 'bg-rose-900/40 text-rose-300' : 'bg-amber-900/40 text-amber-300'}">${esc(st)}</span>`;
    const pendiente = Number(p.total || 0) - _entregadoDePedido(p.id);
    return `<tr class="hover:bg-slate-800/40">
      <td class="p-3 font-mono text-white">#${esc(p.numero)}</td>
      <td class="p-3">${esc(p.fecha || '')}</td>
      <td class="p-3">${esc(nombreCliente(p.cliente_id))}</td>
      <td class="p-3 text-slate-400">${esc(p.vendedor_id || '—')}</td>
      <td class="p-3 text-right text-white">$${Number(p.total || 0).toFixed(2)} <span class="text-[9px] text-slate-500">pend. $${pendiente.toFixed(2)}</span></td>
      <td class="p-3">${badge}</td>
      <td class="p-3 text-right whitespace-nowrap">
        ${puedeEditar && st === 'Pendiente' ? `<button onclick="abrirModalVentaEntrega('${p.id}')" class="text-emerald-400 hover:text-emerald-300 mr-2" title="Generar nota de entrega"><i class="fa-solid fa-truck-arrow-right"></i></button>` : ''}
        ${puedeEditar && st !== 'Anulado' ? `<button onclick="anularVentaPedido('${p.id}')" class="text-amber-400 hover:text-amber-300 mr-2" title="Anular"><i class="fa-solid fa-ban"></i></button>` : ''}
        ${_ventasPuede('borrar') ? `<button onclick="confirmarBorrarVentaPedido('${p.id}','${esc(String(p.numero))}')" class="text-rose-400 hover:text-rose-300" title="Eliminar"><i class="fa-solid fa-trash"></i></button>` : (puedeEditar ? '' : '<span class="text-slate-600">—</span>')}
      </td>
    </tr>`;
  }).join('');
}

function _entregadoDePedido(pedidoId) {
  return (appState.ventasEntregas || [])
    .filter(e => String(e.pedido_id) === String(pedidoId) && String(e.status) !== 'Anulada')
    .reduce((s, e) => s + Number(e.monto || 0), 0);
}

async function cargarVentasEntregas() {
  if (!_ventasPuede('ver')) return;
  const { data, error } = await apiClient.from('ventas_entregas').select('*').order('numero', { ascending: false }).limit(500);
  if (error) { console.warn('ventas_entregas:', error); return showToast('No se pudieron cargar entregas', 'error'); }
  appState.ventasEntregas = data || [];
  renderVentasEntregas();
}

function renderVentasEntregas() {
  const tbody = gId('ventas-entregas-body'); if (!tbody) return;
  const q = (gId('ve-buscar')?.value || '').toLowerCase().trim();
  const estado = gId('ve-filtro-estado')?.value || '';
  const mes = gId('ve-filtro-mes')?.value || '';
  const nombreCliente = id => (appState.ventasClientes || []).find(c => String(c.id) === String(id))?.razon_social || '—';
  const numPedido = id => (appState.ventasPedidos || []).find(p => String(p.id) === String(id))?.numero || '—';
  const rows = (appState.ventasEntregas || []).filter(e => {
    if (estado && String(e.status) !== estado) return false;
    if (mes && String(e.fecha || '').slice(0, 7) !== mes) return false;
    if (!q) return true;
    return [e.numero, numPedido(e.pedido_id), nombreCliente(e.cliente_id)].some(v => String(v || '').toLowerCase().includes(q));
  });
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="7" class="p-4 text-center text-slate-500">Sin entregas.</td></tr>'; return; }
  const puedeEditar = _ventasPuede('editar');
  tbody.innerHTML = rows.map(e => {
    const st = String(e.status || 'Activa');
    const badge = `<span class="px-2 py-0.5 rounded text-[10px] ${st === 'Recibida' ? 'bg-emerald-900/40 text-emerald-300' : st === 'Anulada' ? 'bg-rose-900/40 text-rose-300' : 'bg-sky-900/40 text-sky-300'}">${esc(st)}</span>`;
    return `<tr class="hover:bg-slate-800/40">
      <td class="p-3 font-mono text-white">#${esc(e.numero)}</td>
      <td class="p-3">#${esc(numPedido(e.pedido_id))}</td>
      <td class="p-3">${esc(nombreCliente(e.cliente_id))}</td>
      <td class="p-3">${esc(e.fecha || '')}</td>
      <td class="p-3 text-right text-white">$${Number(e.monto || 0).toFixed(2)}</td>
      <td class="p-3">${badge} ${e.recibida ? '<span class="text-[9px] text-emerald-400 ml-1">Recibido</span>' : ''}</td>
      <td class="p-3 text-right whitespace-nowrap">
        ${puedeEditar && st !== 'Anulada' ? `<button onclick="marcarRecibidaVentaEntrega('${e.id}')" class="text-emerald-400 hover:text-emerald-300 mr-2" title="Marcar recibida"><i class="fa-solid fa-check"></i></button><button onclick="anularVentaEntrega('${e.id}')" class="text-amber-400 hover:text-amber-300 mr-2" title="Anular"><i class="fa-solid fa-ban"></i></button>` : ''}
        ${_ventasPuede('borrar') ? `<button onclick="confirmarBorrarVentaEntrega('${e.id}','${esc(String(e.numero))}')" class="text-rose-400 hover:text-rose-300" title="Eliminar"><i class="fa-solid fa-trash"></i></button>` : (puedeEditar ? '' : '<span class="text-slate-600">—</span>')}
      </td>
    </tr>`;
  }).join('');
}

/* ---------------- Pedido: formulario ---------------- */
function _vpLlenarSelects() {
  const sc = gId('vp-cliente');
  if (sc) sc.innerHTML = '<option value="">Seleccione cliente</option>' + (appState.ventasClientes || []).filter(c => String(c.status || 'Activo') === 'Activo').map(c => `<option value="${esc(c.id)}">${esc(c.razon_social)} ${esc(c.rif || '')}</option>`).join('');
  const sv = gId('vp-vendedor');
  if (sv) sv.innerHTML = '<option value="">—</option>' + (appState.ventasClientes || []).map(c => c.vendedor_id).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
}

async function abrirModalVentaPedido() {
  if (!_ventasPuede('crear')) return showToast('Sin permiso para crear pedidos', 'error');
  if (!gId('vp-cliente')?.options.length || gId('vp-cliente')?.options.length === 1) {
    if (typeof cargarVentasClientes === 'function') await cargarVentasClientes();
    if (typeof cargarVentasProductos === 'function') await cargarVentasProductos();
  }
  _vpLlenarSelects();
  gId('vp-fecha').value = new Date().toISOString().slice(0, 10);
  gId('vp-comentarios').value = '';
  gId('vp-direccion-entrega').value = '';
  gId('vp-tasa').value = '0';
  gId('vp-numero').innerText = '...';
  _vpLineas = [];
  _vpRenderLineas();
  openModal('modal-venta-pedido');
  const num = await _ventasSiguienteNumero('pedido');
  gId('vp-numero').innerText = '#' + num;
  gId('vp-numero').dataset.numero = num;
}

function _vpClienteCambio() {
  const c = _vpCliente();
  if (c) {
    gId('vp-direccion-entrega').value = c.direccion_entrega || c.direccion || '';
    gId('vp-vendedor').value = c.vendedor_id || '';
  }
  _vpLineas.forEach(l => {
    const p = (appState.ventasProductos || []).find(x => String(x.id) === String(l.producto_id));
    if (p) l.pvp = _precioParaCliente(p);
  });
  _vpRenderLineas();
}

function _vpAgregarLinea() {
  _vpLineas.push({ producto_id: '', descripcion: '', cantidad: 1, pvp: 0, p_dcto: 0, iva_pct: 16, iva_tipo: 'G', iva: 0, total_linea: 0, obsequio: 0 });
  _vpRenderLineas();
}
function _vpRenderLineas() {
  const tb = gId('vp-lineas'); if (!tb) return;
  const opts = '<option value="">Seleccione producto</option>' + (appState.ventasProductos || []).filter(p => String(p.status || 'Activo') === 'Activo').map(p => `<option value="${esc(p.id)}">${esc(p.codigo)} ${esc(p.descripcion)}</option>`).join('');
  tb.innerHTML = _vpLineas.map((l, i) => `<tr>
    <td class="p-1"><select onchange="_vpLineaProducto(${i},this.value)" class="bg-slate-800 border border-slate-700 rounded px-1 py-1 text-[11px] text-white w-48">${opts}</select></td>
    <td class="p-1"><input type="number" step="0.01" value="${l.cantidad}" onchange="_vpLineaCalc(${i},'cantidad',this.value)" class="w-16 bg-slate-800 border border-slate-700 rounded px-1 py-1 text-right text-white"></td>
    <td class="p-1"><input type="number" step="0.01" value="${l.pvp}" onchange="_vpLineaCalc(${i},'pvp',this.value)" class="w-20 bg-slate-800 border border-slate-700 rounded px-1 py-1 text-right text-white"></td>
    <td class="p-1"><input type="number" step="0.01" value="${l.p_dcto}" onchange="_vpLineaCalc(${i},'p_dcto',this.value)" class="w-14 bg-slate-800 border border-slate-700 rounded px-1 py-1 text-right text-white"></td>
    <td class="p-1"><input type="number" step="0.01" value="${l.iva_pct}" onchange="_vpLineaCalc(${i},'iva_pct',this.value)" class="w-14 bg-slate-800 border border-slate-700 rounded px-1 py-1 text-right text-white"></td>
    <td class="p-1 text-right text-white" id="vp-lt-${i}">$${Number(l.total_linea || 0).toFixed(2)}</td>
    <td class="p-1 text-center"><input type="checkbox" ${l.obsequio ? 'checked' : ''} onchange="_vpLineaCalc(${i},'obsequio',this.checked?1:0)" class="accent-sky-500"></td>
    <td class="p-1"><button onclick="_vpQuitarLinea(${i})" class="text-rose-400" title="Quitar"><i class="fa-solid fa-xmark"></i></button></td>
  </tr>`).join('');
  gId('vp-total').innerText = '$' + _vpLineas.reduce((s, l) => s + Number(l.total_linea || 0), 0).toFixed(2);
}
function _vpLineaProducto(i, id) {
  const p = (appState.ventasProductos || []).find(x => String(x.id) === String(id));
  const l = _vpLineas[i];
  l.producto_id = id;
  l.descripcion = p?.descripcion || '';
  l.pvp = p ? _precioParaCliente(p) : 0;
  l.iva_tipo = p?.iva_tipo || 'G';
  l.iva_pct = Number(p?.iva_pct || 16);
  _vpCalcLinea(i); _vpRenderLineas();
}
function _vpLineaCalc(i, campo, val) {
  _vpLineas[i][campo] = (campo === 'cantidad' || campo === 'pvp' || campo === 'p_dcto' || campo === 'iva_pct') ? Number(val || 0) : val;
  _vpCalcLinea(i);
  const cell = gId('vp-lt-' + i); if (cell) cell.innerText = '$' + Number(_vpLineas[i].total_linea || 0).toFixed(2);
  gId('vp-total').innerText = '$' + _vpLineas.reduce((s, l) => s + Number(l.total_linea || 0), 0).toFixed(2);
}
function _vpCalcLinea(i) {
  const l = _vpLineas[i];
  const base = Number(l.cantidad || 0) * Number(l.pvp || 0) * (1 - Number(l.p_dcto || 0) / 100);
  l.iva = String(l.iva_tipo).toUpperCase() === 'E' ? 0 : base * Number(l.iva_pct || 0) / 100;
  l.total_linea = l.obsequio ? 0 : base + l.iva;
}
function _vpQuitarLinea(i) { _vpLineas.splice(i, 1); _vpRenderLineas(); }

async function guardarVentaPedido() {
  if (!_ventasPuede('crear')) return showToast('Sin permiso', 'error');
  const cliente_id = gId('vp-cliente').value;
  if (!cliente_id) return showToast('Seleccione el cliente', 'error');
  if (!gId('vp-fecha').value) return showToast('Seleccione la fecha', 'error');
  if (!_vpLineas.length) return showToast('Agregue al menos una línea', 'error');
  const id = 'vp-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  const total = _vpLineas.reduce((s, l) => s + Number(l.total_linea || 0), 0);
  const { error } = await apiClient.from('ventas_pedidos').insert([{
    id, empresa_id: 'default', numero: Number(gId('vp-numero').dataset.numero || 0), fecha: gId('vp-fecha').value,
    cliente_id, vendedor_id: gId('vp-vendedor').value || null, tienda_id: gId('vp-tienda').value || null,
    tipo_tasa: gId('vp-tipo-tasa').value, tasa_cambio: Number(gId('vp-tasa').value || 0),
    status: 'Pendiente', total, comentarios: gId('vp-comentarios').value, direccion_entrega: gId('vp-direccion-entrega').value,
    facturaok: 0, created_at: new Date().toISOString(), created_by: appState.usuarioActual?.nombre || null
  }]);
  if (error) return showToast('No se pudo guardar: ' + (error.message || error), 'error');
  for (const l of _vpLineas) {
    await apiClient.from('ventas_pedido_items').insert([{ id: 'vpi-' + Date.now() + '-' + Math.floor(Math.random() * 10000), pedido_id: id, ...l }]);
  }
  showToast('Pedido guardado');
  closeModal('modal-venta-pedido');
  await cargarVentasPedidos();
}

async function anularVentaPedido(id) {
  if (!_ventasPuede('editar')) return showToast('Sin permiso', 'error');
  if (!confirm('¿Anular este pedido? Queda marcado como Anulado, no se borra.')) return;
  const { error } = await apiClient.from('ventas_pedidos').update({ status: 'Anulado', updated_at: new Date().toISOString() }).eq('id', id);
  if (error) return showToast('No se pudo anular: ' + (error.message || error), 'error');
  showToast('Pedido anulado');
  await cargarVentasPedidos();
}

/* ---------------- Entrega: formulario ---------------- */
function _veLlenarSelects() {
  const sp = gId('ve-pedido');
  if (sp) sp.innerHTML = '<option value="">Seleccione pedido</option>' + (appState.ventasPedidos || []).filter(p => String(p.status) === 'Pendiente').map(p => {
    const cli = (appState.ventasClientes || []).find(c => String(c.id) === String(p.cliente_id));
    return `<option value="${esc(p.id)}">#${esc(p.numero)} - ${esc(cli?.razon_social || 'Cliente')}</option>`;
  }).join('');
  const sv = gId('ve-vendedor');
  if (sv) sv.innerHTML = '<option value="">—</option>' + (appState.ventasClientes || []).map(c => c.vendedor_id).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
}

async function abrirModalVentaEntrega(pedidoId) {
  if (!_ventasPuede('crear')) return showToast('Sin permiso para crear entregas', 'error');
  if (!gId('ve-pedido')?.options.length || gId('ve-pedido')?.options.length === 1) {
    await cargarVentasPedidos(); await cargarVentasClientes(); await cargarVentasProductos();
  }
  _veLlenarSelects();
  gId('ve-fecha').value = new Date().toISOString().slice(0, 10);
  gId('ve-observacion').value = '';
  gId('ve-tasa').value = '0';
  gId('ve-numero').innerText = '...';
  _veLineas = [];
  _veRenderLineas();
  openModal('modal-venta-entrega');
  const num = await _ventasSiguienteNumero('entrega');
  gId('ve-numero').innerText = '#' + num;
  gId('ve-numero').dataset.numero = num;
  if (pedidoId) { gId('ve-pedido').value = pedidoId; await _vePedidoCambio(); }
}

async function _vePedidoCambio() {
  const p = (appState.ventasPedidos || []).find(x => String(x.id) === String(gId('ve-pedido').value));
  if (!p) return;
  const cli = (appState.ventasClientes || []).find(c => String(c.id) === String(p.cliente_id));
  gId('ve-direccion-entrega').value = p.direccion_entrega || cli?.direccion_entrega || '';
  gId('ve-tasa').value = String(p.tasa_cambio || 0);
  gId('ve-vendedor').value = p.vendedor_id || '';
  gId('ve-tienda').value = p.tienda_id || '';
  const items = await apiClient.from('ventas_pedido_items').select('*').eq('pedido_id', p.id).limit(500);
  _veLineas = (items.data || []).map(it => ({
    pedido_item_id: it.id, producto_id: it.producto_id, descripcion: it.descripcion || '',
    pvp: Number(it.pvp || 0), cantidad_pedido: Number(it.cantidad || 0), cantidad_entrega: 0,
    p_dcto: Number(it.p_dcto || 0), iva_tipo: it.iva_tipo || 'G', iva_pct: Number(it.iva_pct || 16),
    iva: 0, total: 0, obsequio: Number(it.obsequio || 0)
  }));
  _veRenderLineas();
}

function _veRellenar() {
  _veLineas.forEach(l => { l.cantidad_entrega = l.cantidad_pedido; _veCalcLinea(l); });
  _veRenderLineas();
}
function _veCalcLinea(l) {
  const base = Number(l.cantidad_entrega || 0) * Number(l.pvp || 0) * (1 - Number(l.p_dcto || 0) / 100);
  l.iva = String(l.iva_tipo).toUpperCase() === 'E' ? 0 : base * Number(l.iva_pct || 0) / 100;
  l.total = l.obsequio ? 0 : base + l.iva;
}
function _veRenderLineas() {
  const tb = gId('ve-lineas'); if (!tb) return;
  tb.innerHTML = _veLineas.map((l, i) => `<tr>
    <td class="p-1">${esc(l.descripcion || l.producto_id || '')}</td>
    <td class="p-1 text-right">${Number(l.cantidad_pedido || 0)}</td>
    <td class="p-1"><input type="number" step="0.01" value="${l.cantidad_entrega}" onchange="_veLineaCant(${i},this.value)" class="w-20 bg-slate-800 border border-slate-700 rounded px-1 py-1 text-right text-white"></td>
    <td class="p-1 text-right">$${Number(l.pvp || 0).toFixed(2)}</td>
    <td class="p-1 text-right text-white" id="ve-lt-${i}">$${Number(l.total || 0).toFixed(2)}</td>
  </tr>`).join('');
  gId('ve-total').innerText = '$' + _veLineas.reduce((s, l) => s + Number(l.total || 0), 0).toFixed(2);
}
function _veLineaCant(i, val) {
  _veLineas[i].cantidad_entrega = Number(val || 0);
  _veCalcLinea(_veLineas[i]);
  const cell = gId('ve-lt-' + i); if (cell) cell.innerText = '$' + Number(_veLineas[i].total || 0).toFixed(2);
  gId('ve-total').innerText = '$' + _veLineas.reduce((s, l) => s + Number(l.total || 0), 0).toFixed(2);
}

// Entregas parciales: permite entregar menos de lo pedido, nunca más.
async function guardarVentaEntrega() {
  if (!_ventasPuede('crear')) return showToast('Sin permiso', 'error');
  const pedido = (appState.ventasPedidos || []).find(x => String(x.id) === String(gId('ve-pedido').value));
  if (!pedido) return showToast('Seleccione el pedido de origen', 'error');
  if (!_veLineas.some(l => Number(l.cantidad_entrega) > 0)) return showToast('Indique cantidades a entregar', 'error');
  for (const l of _veLineas) {
    if (Number(l.cantidad_entrega) > Number(l.cantidad_pedido)) return showToast('No puede entregar más de lo pedido', 'error');
  }
  const id = 've-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  const monto = _veLineas.reduce((s, l) => s + Number(l.total || 0), 0);
  const { error } = await apiClient.from('ventas_entregas').insert([{
    id, empresa_id: 'default', numero: Number(gId('ve-numero').dataset.numero || 0), pedido_id: pedido.id,
    cliente_id: pedido.cliente_id, vendedor_id: gId('ve-vendedor').value || null, tienda_id: gId('ve-tienda').value || null,
    fecha: gId('ve-fecha').value, tasa_cambio: Number(gId('ve-tasa').value || 0),
    direccion_entrega: gId('ve-direccion-entrega').value, observacion: gId('ve-observacion').value,
    facturaok: 0, status: 'Activa', recibida: 0, monto,
    created_at: new Date().toISOString(), created_by: appState.usuarioActual?.nombre || null
  }]);
  if (error) return showToast('No se pudo guardar: ' + (error.message || error), 'error');
  for (const l of _veLineas.filter(l => Number(l.cantidad_entrega) > 0)) {
    await apiClient.from('ventas_entrega_items').insert([{ id: 'vei-' + Date.now() + '-' + Math.floor(Math.random() * 10000), entrega_id: id, ...l }]);
  }
  showToast('Nota de entrega guardada');
  closeModal('modal-venta-entrega');
  await cargarVentasEntregas();
  await cargarVentasPedidos();
}

async function marcarRecibidaVentaEntrega(id) {
  if (!_ventasPuede('editar')) return showToast('Sin permiso', 'error');
  const { error } = await apiClient.from('ventas_entregas').update({ recibida: 1, status: 'Recibida', updated_at: new Date().toISOString() }).eq('id', id);
  if (error) return showToast('No se pudo marcar: ' + (error.message || error), 'error');
  showToast('Entrega marcada como recibida');
  await cargarVentasEntregas();
}

async function anularVentaEntrega(id) {
  if (!_ventasPuede('editar')) return showToast('Sin permiso', 'error');
  if (!confirm('¿Anular esta nota de entrega? Queda marcada como Anulada, no se borra.')) return;
  const { error } = await apiClient.from('ventas_entregas').update({ status: 'Anulada', updated_at: new Date().toISOString() }).eq('id', id);
  if (error) return showToast('No se pudo anular: ' + (error.message || error), 'error');
  showToast('Entrega anulada');
  await cargarVentasEntregas();
}

function confirmarBorrarVentaPedido(id, numero) { confirmarBorrarVenta('ventas_pedidos', id, '#' + numero, 'pedido'); }
function confirmarBorrarVentaEntrega(id, numero) { confirmarBorrarVenta('ventas_entregas', id, '#' + numero, 'nota de entrega'); }

window.cargarVentasPedidos = cargarVentasPedidos;
window.renderVentasPedidos = renderVentasPedidos;
window.abrirModalVentaPedido = abrirModalVentaPedido;
window.guardarVentaPedido = guardarVentaPedido;
window.anularVentaPedido = anularVentaPedido;
window.confirmarBorrarVentaPedido = confirmarBorrarVentaPedido;
window.cargarVentasEntregas = cargarVentasEntregas;
window.renderVentasEntregas = renderVentasEntregas;
window.abrirModalVentaEntrega = abrirModalVentaEntrega;
window.guardarVentaEntrega = guardarVentaEntrega;
window.marcarRecibidaVentaEntrega = marcarRecibidaVentaEntrega;
window.anularVentaEntrega = anularVentaEntrega;
window.confirmarBorrarVentaEntrega = confirmarBorrarVentaEntrega;
window._vpClienteCambio = _vpClienteCambio;
window._vpAgregarLinea = _vpAgregarLinea;
window._vpLineaProducto = _vpLineaProducto;
window._vpLineaCalc = _vpLineaCalc;
window._vpQuitarLinea = _vpQuitarLinea;
window._vePedidoCambio = _vePedidoCambio;
window._veRellenar = _veRellenar;
window._veLineaCant = _veLineaCant;
