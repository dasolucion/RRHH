# Plantilla / especificación — Módulo Ventas (Bocanada V1)

**Fecha:** 2026-12-07  
**Rama:** `bocanada-v1` (solo preview V1)  
**Fuente:** `https://app.bocanadacafe.com/home.php` (sesión `d.mosqueda`, solo lectura).  
**Estado:** Validado en vivo por navegación read-only en OpenBot Browser (listas/formularios "nuevo" donde se indica). No se guardó, no se envió, no se borró, no se desactivó ni se cambió ningún dato. No se abrieron formularios de edición de registros existentes.

## 1) Menú real observado (en vivo)
Dashboard, Cuadre Admin, Proveedores, Compras Admin, Pagos Proveedores, Entrada Prod Terminado, Productos, Ajustes, Mov.Inventario, Produccion, **Clientes, Pedido, Notas de Entrega, Factura, Nota Crédito, Cobranzas, Devoluciones, Reportes, Users, Vendedor, Bancos, Grupo, Almacenes, Tasa de Cambio, Productos Inactivos**, Cuentas Contables, SubCuenta Contables.

## 2) Hallazgos validados en vivo (resumen)

| Área | Validado en vivo | Evidencia (UI) |
|---|---|---|
| Clientes | Sí (lista + form nuevo) | Columnas: Razon Social, Codigo, Direccion, Rif, Telefono, Tipo, Contacto, Vendedor, Credito. "Create Nuevo Cliente". |
| Pedido | Sí (lista) | Columnas: No Pedido, Cliente, Fecha, Total Pedido, Comentarios, Status. Filtro: Pendientes/Entregados. "Crear Nuevo Pedido". Totales café/cápsulas. |
| Notas de Entrega | Sí (lista + form nuevo) | Columnas: Nota, Pedido No., Factura No., Cliente, Fecha, Monto, Abonos, Saldo Pendiente, Status, Comentarios, Recibido. "Crear Nueva NE". |
| Factura | Sí (lista) | Columnas: Factura No, No Control, Nota No, Pedido No, Cliente, Fecha, Total Factura, Abonos, Saldo Pendiente, Status. "Crear Nueva Factura". No Control formato `00-003772`. |
| Nota Crédito | Sí (lista) | Columnas: Nota Credito, Cliente, Fecha, Referencia, Total Nota Credito, Total Abonos, Saldo Pendiente. "Crear Nueva Nota de Crédito". Ref ejemplo `NCxSaldo12699`. |
| Cobranzas (Recibos) | Sí (lista) | Columnas: Cliente, Fecha, Recibo No, Nota No, Total Pago $, Total Pago Bs, Conciliado. "Crear Nuevo Recibo". |
| Devoluciones | Sí (lista) | Columnas: Fecha, Cliente, Tienda, Devolucion No., Observacion. "Crear Nueva Devolucion". |
| Vendedor | Sí (lista) | Columnas: Codigo, Nombre, Telefono, Comision. "Create new". |
| Productos | Sí (lista + form nuevo) | Columnas: Codigo, Producto, Categoria, IVA, Disp., Precio Distribuidor, Precio Mayor, Precio Retail, Precio Emp, Peso, Status Producto. "Crear Nuevo Producto". |
| Productos Inactivos | Menú confirmado | No se capturó detalle de pantalla en esta pasada (SPA inestable al encadenar). |
| Ajustes | Menú confirmado | No capturado en esta pasada. |
| Mov.Inventario | Menú confirmado | No capturado en esta pasada. |
| Bancos | Sí (lista) | Columnas: Nombre, Color, Tipo. "Create new". Tipos vistos: Divisas, Efectivo, Interno. |
| Tasa de Cambio | Sí (lista + form nuevo) | Columnas: Fecha, Oficial, Promedio, Paralelo. "Create new". |
| Almacenes (Tiendas) | Sí (lista) | Columnas: Cod Tienda, Descripcion, Status. "Create new". Ej.: Almacen ppal. |
| Grupo | Sí (lista) | Columnas: Cod Grupo, Descripcion, Status. "Create new". |
| Reportes | Menú confirmado | Vista no renderizó contenido en pasada automatizada; pendiente captura manual/otra pasada. |
| Users | Menú confirmado | No capturado en esta pasada. |
| Cuadre Admin | Sí (lista/pantalla) | Resumen por banco + movimientos. "Add". |

## 3) Campos/estructura validados (formularios "nuevo")

### 3.1 Cliente (nuevo) — VALIDADO
- `cod_cliente` (CL-000000), `razon_social`*, `letra`* (J/V/G/E), `rif`*, `direccion`*, `telefono`*, `direccion_entrega`, `contacto`, `correo`.
- `tipo_cliente`* (ANAQUEL, ANULADA, CONSIGNACION, DESCONOCIDO, EMPLEADO, EVENTO, FOOD SERVICE, INCOBRABLE, JURIDICO, LABORATORIO, MAQUILA, MAYORISTA, MUESTRA, PARTICULAR, SOCIO, TOSTADURIA, VENDEDOR, GERENCIA).
- `tipo_precio`* (Distribuidor, Mayor, Retail, Empleado, Socio).
- `idn_vendedor`* (lista vendedores).
- Crédito: `credito` (días), `credito_monto`. Status: Activo/Inactivo. Acción: Guardar.

### 3.2 Producto (nuevo) — VALIDADO
- Grupo* (AGUA, ALQUILER, ANULADA, AZUCAR, BAG, BOLSAS, CACAO, CAFÉ, CANELA, CAPSULAS, EMPAQUES, ENDULCORANTE, EQUIPO, EVENTO...), Sub Grupo* (Molido, Grano, Capsula).
- `cod_producto`*, `descripcion_p`*, IVA (G/E), Presentacion, Unidad, Status (Activo/Inactivo).
- Costos/precios: Costo, Pvp Distribuidor, Pvp Mayorista, Pvp Retail, Pvp Empleado, Peso.
- Movimiento: Cantidad Inicial/Vendida/Comprada/Devuelta/Ajustada/Stock (solo lectura/informativo).
- Cantidades & PVP por tienda: Almacen Ppal, Almacen 2da (Cantidad, PVP Efec, PVP Dep/Trans).

### 3.3 Nota de Entrega (nuevo) — VALIDADO
- Origen: `pedido_origen` (selector "Nro - CLIENTE"), rellena datos.
- Cliente/doc: Rif, Razon Social, Direccion, Telefono, Direccion Entrega.
- Documento: `entrega_no`, `entrega_fecha`* (DD-MM-YYYY), `tasa_cambio` (ej. 936.35), `idn_vendedor`*, `idn_tienda` (Almacen Ppal/Almacen 2da), Observaciones, `facturaok` (checkbox).
- Líneas: producto (selector), descripcion, pvp, cantidad_pedido, cantidad_entrega, p_dcto, iva, total, obsequio (checkbox). Botones: Rellenar Entrega, Guardar entrega.

### 3.4 Tasa de Cambio (nuevo) — VALIDADO
- `fecha`*, `monto` (Oficial)*, `monto1` (Promedio)*, `monto2` (Paralelo)*. Guardar.

### 3.5 Pedido / Factura / Cobranzas / Nota Crédito / Devolución (nuevo)
- Botones "nuevo" confirmados en listas; los formularios no se pudieron capturar completos en esta pasada por inestabilidad de navegación SPA encadenada (cambiar() dejó vista en blanco tras recargas). **Pendiente captura en vivo** (solo lectura, abrir crear y cerrar sin guardar).

## 4) Numeración / prefijos / formatos observados (en vivo)
- Cliente: `CL-000001` ... `CL-000831` (prefijo CL-, 6 dígitos).
- Pedido: número entero secuencial (ej. 7986).
- Nota de Entrega: número entero (ej. 12747).
- Factura: número entero (ej. 3640) + `No Control` formato `00-003772`.
- Nota Crédito: número entero (ej. 56) + referencia texto (ej. `NCxSaldo12699`).
- Recibo/Cobranza: `Recibo No` entero (ej. 8064).
- Devolución: número entero (ej. 2).
- Fecha mostrada: `DD-MM-YYYY`.
- Moneda: montos en `$` y Bs (recibos muestran ambos: Total Pago $ / Total Pago Bs; cuadre maneja USD y Bs).

## 5) Estados observados (en vivo)
- Cliente: Activo / Inactivo (form); tipos incluyen ANULADA/DESCONOCIDO/INCOBRABLE como clasificación.
- Pedido: Activo; filtro Pendientes/Entregados.
- Nota de Entrega: Activa; checkbox Recibido.
- Factura: Activa; campos Abonos/Saldo Pendiente.
- Nota Crédito: saldo pendiente/abonos.
- Cobranzas: Conciliado (checkbox).
- Devolución: registro (sin estado visible en lista, solo observación).
- Producto: Activo/Inactivo.
- Grupo/Almacén: Activo.

## 6) Impuestos / totales / tasa (en vivo)
- IVA por producto: (E) exento / (G) gravado (visto en productos).
- NDE línea incluye: pvp, cantidad, descuento (`p_dcto`), `iva`, total, obsequio.
- Tasa de cambio: Oficial / Promedio / Paralelo (live 07-12-2026: 936.35 / 1,013.25 / 0.00). NDE toma "Tasa Cambio".
- Cobranzas registran Total Pago $ y Total Pago Bs (conversión por tasa).
- Cuadre Admin muestra tasa por movimiento y montos Bs/USD por banco.

## 7) Relaciones inferidas (validar)
- Pedido → Nota de Entrega (NDE selecciona `pedido_origen`; lista NDE muestra Pedido No.).
- NDE → Factura (lista factura muestra Nota No. y Pedido No.; NDE tiene checkbox `facturaok`).
- Factura/Nota → Cobranza (recibo muestra Nota No.).
- Nota Crédito referencia saldo/factura (ej. NCxSaldo...).
- Devolución referencia cliente/entrega (texto "Entrega No:5807" observado).
- Cliente → Vendedor, Tipo precio, condición crédito.
- Producto → Grupo/Subgrupo, IVA, precios por tipo, stock por almacén.

## 8) Propuesta esquema D1 (`ventas_*`) — AJUSTADA A EVIDENCIA
> **No ejecutar en D1 real sin OK.** D1 compartida prod/preview (`bocanada-db`). Migración solo con autorización.

- `ventas_clientes` (id TEXT PK, empresa_id TEXT, codigo TEXT, letra TEXT, rif_cedula TEXT, razon_social TEXT, direccion TEXT, telefono TEXT, direccion_entrega TEXT, contacto TEXT, correo TEXT, tipo_cliente TEXT, tipo_precio TEXT, vendedor_id TEXT, credito_dias INT, credito_monto REAL, status TEXT, created_at, created_by, updated_at, updated_by, UNIQUE(empresa_id,codigo))
- `ventas_vendedores` (id, empresa_id, codigo, nombre, telefono, comision_pct REAL, status)
- `ventas_grupos` (id, empresa_id, cod_grupo, descripcion, status) / `ventas_subgrupos`
- `ventas_productos` (id, empresa_id, codigo, descripcion, grupo_id, subgrupo_id, iva_tipo TEXT CHECK(G/E), presentacion, unidad, status, costo REAL, pvp_distribuidor REAL, pvp_mayor REAL, pvp_retail REAL, pvp_empleado REAL, peso REAL, auditoría)
- `ventas_producto_precios_tienda` (producto_id, tienda_id, cantidad REAL, pvp_efectivo REAL, pvp_dep_trans REAL)
- `ventas_almacenes` (id, empresa_id, cod_tienda, descripcion, status) — mapea "Tiendas/Almacenes".
- `ventas_tasas_cambio` (id, empresa_id, fecha TEXT, oficial REAL, promedio REAL, paralelo REAL, auditoría)
- `ventas_bancos` (id, empresa_id, nombre, color, tipo TEXT CHECK(Divisas/Efectivo/Interno), auditoría)
- `ventas_pedidos` (id, empresa_id, numero INT, fecha TEXT, cliente_id, vendedor_id, status TEXT, total REAL, comentarios, auditoría) + `ventas_pedido_items` (pedido_id, producto_id, descripcion, cantidad REAL, pvp REAL, p_dcto REAL, iva REAL, total_linea REAL, obsequio INT)
- `ventas_notas_entrega` (id, empresa_id, numero INT, pedido_id, cliente_id, vendedor_id, tienda_id, fecha TEXT, tasa_cambio REAL, direccion_entrega, observacion, facturaok INT, status TEXT, recibida INT, auditoría) + `ventas_nota_entrega_items`
- `ventas_facturas` (id, empresa_id, numero INT, no_control TEXT, nota_entrega_id, pedido_id, cliente_id, fecha TEXT, total REAL, abonos REAL, saldo REAL, status TEXT, auditoría) + `ventas_factura_items`
- `ventas_notas_credito` (id, empresa_id, numero INT, cliente_id, fecha TEXT, referencia TEXT, total REAL, abonos REAL, saldo REAL, auditoría) + items
- `ventas_cobranzas` (id, empresa_id, recibo_no INT, cliente_id, fecha TEXT, nota_id/factura_id, total_pago_usd REAL, total_pago_bs REAL, tasa REAL, banco_id, tipo TEXT, documento TEXT, categoria TEXT, subcategoria TEXT, concepto TEXT, conciliado INT, auditoría)
- `ventas_devoluciones` (id, empresa_id, numero INT, fecha TEXT, cliente_id, tienda_id, entrega_ref TEXT, observacion, auditoría) + items
- `ventas_secuencias` (empresa_id, tipo, prefijo, ultimo_num INT, UNIQUE(empresa_id,tipo)).

Índices: (empresa_id,codigo), (empresa_id,numero), (cliente_id), (fecha), (status).

## 9) Pantallas V1 propuestas (alineadas a lo visto)
- Clientes (ficha + crédito + tipo precio/vendedor).
- Pedido (lista Pendientes/Entregados, totales café/cápsulas, editor líneas).
- Notas de Entrega (desde pedido, almacén, tasa, líneas con descuento/IVA/obsequio, marcar recibido).
- Factura (desde NDE/pedido, No Control, saldo/abonos).
- Nota Crédito (referencia, saldo).
- Cobranzas/Recibos ($/Bs, tasa, banco, conciliado).
- Devoluciones.
- Vendedor, Productos (+ precios por tipo y por almacén), Productos Inactivos.
- Ajustes / Mov.Inventario (pendiente detalle vivo).
- Bancos, Almacenes, Grupo, Tasa de Cambio.
- Reportes / Cuadre Admin (pendiente detalle fino).

## 10) Brechas a cerrar (pendiente en vivo)
- [ ] Formularios "nuevo" no capturados completos: Pedido, Factura, Cobranzas, Nota Crédito, Devolución, Ajustes, Mov.Inventario, Banco, Almacén, Grupo, Vendedor, Productos Inactivos, Users.
- [ ] Reportes: opciones/filtros/columnas reales.
- [ ] Reglas exactas de transición de estado (pedido→entregado, factura→pagada, etc.).
- [ ] Cálculo IVA (E/G) y si existe IGTF/retenciones en factura/cobro.
- [ ] Lógica de "facturaok" en NDE y numeración No Control.
- [ ] Cómo se aplican cobros a múltiples facturas/notas y conciliación.
- [ ] Stock: ajustes/movimientos y efecto de NDE/devolución.
- [ ] Permisos por rol en módulo Ventas.

## 11) Nota de seguridad de la sesión
- Relevamiento realizado en sesión existente del usuario (d.mosqueda) en OpenBot Browser; no se extrajeron credenciales. Solo lectura; sin acciones de guardado/borrado/envío.

## Verificación en vivo (pasada 2 — 2026-12-07, sesión d.mosqueda, solo lectura)

Método: navegación directa por cambiar('<seccion>',36,1,'1') desde home.php (una vista por llamada, con recarga a home entre vistas). No se guardó/envió nada.

| Vista / form | Sección (cambiar) | Estado | Hallazgos clave |
|---|---|---|---|
| Pedido nuevo | pedidos_new | VERIFICADO EN VIVO | Campos: Buscador, Razon Social (select), Rif, Tipo Tasa (Oficial/Paralelo/Promedio), Tasa Cambio readonly (936.35), Pedido No readonly (autonum), Direccion (textarea), Telefono*, Fecha* readonly DD-MM-YYYY, Vendedor* (select), Observaciones, Tienda (Almacen Ppal/Almacen 2da), facturaok (checkbox), Alerta/Comentario, Dirección Entrega, Cod Grupo alerta readonly. Líneas (x12 visibles): idn_grupo, idn_inventario, pvp, cantidad, iva readonly, total readonly, obsequio checkbox. Totales visibles: "Total Pedido / % IVA / Total". Botones: Regresar a Pedidos / Guardar Pedido. |
| Factura nueva | acturas_new | VERIFICADO EN VIVO | Campos: Entrega No. origen (select), Rif, Razon Social, Factura No readonly (autonum), No Control, Direccion, Telefono*, Fecha*, Vendedor*, Observaciones, Tasa Cambio (936.3500), Fecha Tasa Cambio, Tienda, impresiondo (checkbox), Comentario (observaciones2), Dirección Entrega. Líneas: descripcionN + p_dctoN (% descuento) (se observaron filas precargadas con descripción); totales muestran BS y $ (ej. BS: 1,214,914.13 / $1,297.50). Botones: Regresar a facturas / Rellenar Factura / Guardar factura. |
| Cobranza/Recibo nuevo | ecibos_new | VERIFICADO EN VIVO | Campos: Razon Social (select), Rif, Recibo No readonly, Fecha*, Nota No* (select), Total Nota readonly, Total Abono Nota readonly, Saldo Nota readonly, Observaciones, Usuario readonly. Pagos (filas): forma_pagoN (DIFERENCIAL CAMBIARIO, FACEBANK, BANESCO PAN, EFECTIVO, ZELLE, BANCAMIGA, BANESCO, BDV, EFECTIVO BS, MERCANTIL, AJUSTE CXC JESUS URDANETA), referenciaN, tasa_cambioN, abono_notaN/monto, monto_dN readonly. Totales: Monto del Pago / Monto $. Botones: Regresar a Recibos / Guardar. |
| Nota Crédito nuevo | 
otacredito_new | VERIFICADO EN VIVO (sección descubierta) | Botón "Crear Nueva Nota de Crédito" en 
otacredito_view_all abre 
otacredito_new. Campos del form nuevo: PENDIENTE captura detallada (sesión inestable al encadenar). Lista muestra: Nota Credito, Cliente, Fecha, Referencia, Total Nota Credito, Total Abonos, Saldo Pendiente. |
| Devolución nuevo | devoluciones_new | PENDIENTE | Sección inferida por patrón; no se pudo abrir estable en esta pasada (SPA). |
| Vendedor nuevo | endedor_new | PENDIENTE | Sección inferida por patrón; no se pudo abrir estable en esta pasada. |
| Ajustes | justes_view_all | PENDIENTE | Vista no capturada en esta pasada (SPA inestable al encadenar). |
| Mov. Inventario | 	ransferencias_view_all | PENDIENTE | Vista no capturada en esta pasada. |
| Banco nuevo | ancos_view_all (nuevo por confirmar) | PENDIENTE | Vista no capturada en esta pasada. |
| Almacén nuevo | 	iendas_view_all (nuevo por confirmar) | PENDIENTE | Vista no capturada en esta pasada. |
| Grupo nuevo | grupo_view_all (nuevo por confirmar) | PENDIENTE | Vista no capturada en esta pasada. |
| Productos Inactivos | inventario_inac_view_all | PENDIENTE | Vista no capturada en esta pasada. |
| Users | users | PENDIENTE | Vista no capturada en esta pasada. |
| Reportes | eportes | PENDIENTE | Vista no capturada en esta pasada. |

Nota: se confirmó que los formularios "nuevo" no son páginas PHP directas (/*_nuevo.php devuelve 404); se cargan por cambiar('<seccion_new>') dentro de home.php.

## Verificación en vivo (pasada 3 — 2026-12-07, evidencia de Dani desde sesión d.mosqueda en OpenBot Browser, solo lectura, sin guardar)

Fuente: evidencia en vivo reportada por Dani (app.bocanadacafe.com, sesión abierta, no se guardó nada). Se integra para cerrar pendientes de la pasada 2.

| Vista / form | Estado | Hallazgos clave |
|---|---|---|
| Nota Crédito nuevo (
otacredito_new) | VERIFICADO EN VIVO | "REGISTRO DE NOTA CRÉDITO" + "DETALLE DE NOTA CREDITO". Cabecera: idn_cliente (Razón Social*, select), 	asa_cambio (Tasa Cambio), cliente_direccion (textarea), 
otacredito_fecha (Fecha*), 	ipo_nota (select, Tipo Nota*), eferencia_no (Referencia No*), 
otacredito_no (auto), observacion, idn_vendedor (select Vendedor). Líneas N: descripcion, cantidad, costo (Costo Unit), 	otal, idn_tienda (Almacén por línea). Lista columnas: Nota Credito, Cliente, Fecha, Referencia, Total Nota Credito, Total Abonos, Saldo Pendiente. |
| Devolución nuevo (devoluciones_new) | VERIFICADO EN VIVO | "REGISTRO DE DEVOLUCION DE MERCANCIA" + "DETALLE DE LA MERCANCIA". Cabecera: idn_tienda (Almacén), idn_entrega (Entrega No*), devolucion_fecha (Fecha*), entrega_no (texto readonly-ish), 	ienda_name, 	ipo_devolucion (select*), devolucion_no (auto), observacion. Líneas N: idn_grupo, idn_inventario (Cod Producto), cantidad_venta (Cantidad entrega), pvp, cantidad_devuelta (Cantidad Devuelta), 	otal. Lista columnas: Fecha, Cliente, Tienda, Devolucion No., Observacion. |
| Vendedor nuevo | VERIFICADO EN VIVO | Labels/ids: Codigo de Vendedor* (cod_vendedor), Nombre* (
ombre), Email* (email), Direccion* (direccion), Telefono* (	elefono), Comision (comision). Lista: Codigo, Nombre, Telefono, Comision. |
| Ajustes | VERIFICADO EN VIVO | Lista columnas: Tienda, Fecha, No Ajuste, Concepto, Monto. |
| Mov. Inventario (	ransferencias) | VERIFICADO EN VIVO | Lista columnas: Observacion, Fecha, Movimiento. |
| Bancos | VERIFICADO EN VIVO | Lista columnas: Nombre, Color, Tipo. |
| Almacenes / Tiendas | VERIFICADO EN VIVO | Columnas: Cod Tienda, Descripcion, Status. |
| Grupo | VERIFICADO EN VIVO | Columnas: Cod Grupo, Descripcion, Status (Activo/Inactivo; ej. 1 Agua, 10 Capsulas, 11 Empaques). |
| Productos Inactivos | VERIFICADO EN VIVO | Columnas: Codigo, Producto, IVA ((E)), Disp., Pedidos Pendientes, Disp. Real, Precio Distribuidor, Precio Mayor, Precio Retail, Presentacion (decimal, ej. 0.5), Categoria, Status Producto (Inactivo). |
| Users | VERIFICADO EN VIVO | Columnas: UserName, Name, Password (enmascarada *****), Type User (ej. Super-Admin; filas ejemplo A.AMAYA/AMILCAR AMAYA, A.BELLO/ANA BELLO, A.SEQUERA/AIMARA SEQUERA). |
| Reportes | VERIFICADO EN VIVO | Selector (sin columnas de grilla): Cuentas por Cobrar, Cuentas por Pagar, Inventario, Libro de Ventas, Ventas x Kilo, Ventas por Cliente (Nuevo), Libro de Compras, Historico de Producto, Compras por Proveedor (Nuevo), Clientes, Cobranza, Historico Clientes, Cobranza + NE, Disponible1, Disponible2. |

**Estado general plantilla:** pendientes de pasada 2 cerrados con evidencia en vivo reportada por Dani; formularios "nuevo" no son PHP directos (404) sino secciones cambiar('<seccion>') en home.php.
