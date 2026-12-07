# Plantilla / especificación — Módulo Ventas (Bocanada V1)

**Fecha:** 2026-12-07  
**Rama:** `bocanada-v1` (solo preview V1)  
**Fuente solicitada:** `https://app.bocanadacafe.com/home.php` (flujo Ventas)  
**Estado de relevamiento en vivo:** NO completado en esta corrida. No había pestaña `chrome:`/browse con sesión activa del app; al navegar la URL en modo lectura redirigió a `/varios/salir.php` (HTTP 404 en destino, sin sesión). No se solicitaron credenciales ni se modificó dato alguno. **Esta plantilla es base estructurada a validar/cerrar en vivo** contra el app real antes de construir.

## 1) Alcance del módulo (menú indicado por negocio)
- Clientes
- Pedido
- Notas de Entrega
- Factura
- Nota Crédito
- Cobranzas
- Devoluciones
- Vendedor
- Productos
- Bancos
- Tasa de Cambio
- Reportes

Navegación propuesta (sidebar V1, mismo patrón visual): grupo **Ventas** con estos ítems; selector de módulos mantiene Ventas visible (estado `soon` hasta activación). No alterar selector/flujo login.

## 2) Convenciones (confirmar en vivo)
- Numeración correlativa por tipo con prefijo (ejemplo confirmado por negocio: Cliente `CL-000831`).
  - Propuesta a confirmar: `CL-######` cliente, `PED-######` pedido, `NDE-######` nota entrega, `FAC-######` factura, `NCR-######` nota crédito, `COB-######` cobranza, `DEV-######` devolución, `VEN-######` vendedor.
- Moneda: probable operación en VES con referencia USD (confirmar). Tasa usada al emitir debe quedar congelada en el documento.
- Tasa de cambio: registro por fecha/fuente; documento guarda `tasa_valor` aplicado.
- Estados: borrador → confirmado/emitido → anulado (con motivo); facturas con saldo (pendiente/parcial/pagada). **Confirmar estados/transiciones reales**.
- Auditoría: `created_at/by`, `updated_at/by`, `anulado_at/by`, `motivo_anulacion`.

## 3) Entidades y campos (propuesta base a validar)

### 3.1 Clientes (`CL-000831`)
- `id`, `empresa_id`, `codigo` (único por empresa), `tipo_doc` (V/E/J/G/P), `rif_cedula`, `razon_social`, `nombre_comercial`, `telefono`, `email`, `direccion`, `ciudad`, `estado_region`, `persona_contacto`, `vendedor_id` FK, `condicion_pago` (contado/crédito), `limite_credito`, `dias_credito`, `activo`, auditoría.
- UI: listado + buscador (código/RIF/nombre), ficha crear/editar, activar/desactivar.

### 3.2 Vendedores
- `id`, `empresa_id`, `codigo`, `nombre`, `cedula`, `telefono`, `email`, `comision_pct` (si aplica), `activo`, auditoría.

### 3.3 Productos
- `id`, `empresa_id`, `codigo`/SKU, `nombre`, `descripcion`, `categoria`, `unidad`, `precio_usd` (o base), `impuesto_pct` (IVA/exento), `costo`, `stock_actual` (si maneja inventario), `activo`, auditoría.
- **Confirmar en vivo:** listas de precio, manejo de stock/inventario, impuestos (IVA/IGTF).

### 3.4 Tasa de Cambio
- `id`, `empresa_id`, `fecha`, `fuente` (BCV/manual/otro), `valor_usd_ves`, `activo` (vigente), auditoría.

### 3.5 Bancos / Cuentas
- `id`, `empresa_id`, `banco`, `numero_cuenta`, `tipo` (corriente/ahorro/pago_móvil), `moneda` (VES/USD), `titular`, `activo`, auditoría.

### 3.6 Pedido
- Cabecera: `id`, `empresa_id`, `numero`, `fecha`, `cliente_id`, `vendedor_id`, `tasa_valor`, `moneda`, `estado` (borrador/confirmado/anulado/entregado/facturado), `subtotal`, `descuento`, `impuesto`, `total`, `observaciones`, auditoría/anulación.
- Detalle: `id`, `pedido_id`, `producto_id`, `cantidad`, `precio_unit`, `descuento`, `impuesto_pct`, `total_linea`.
- Flujo: crear → confirmar → generar NDE / Factura.

### 3.7 Nota de Entrega
- Cabecera: `id`, `empresa_id`, `numero`, `fecha`, `pedido_id` (opc), `cliente_id`, `vendedor_id`, `estado` (emitida/anulada/entregada), `observaciones`, auditoría.
- Detalle: `id`, `nota_entrega_id`, `producto_id`, `cantidad_despachada`.

### 3.8 Factura
- Cabecera: `id`, `empresa_id`, `numero`, `fecha`, `pedido_id` (opc), `nota_entrega_id` (opc), `cliente_id`, `vendedor_id`, `tasa_valor`, `condicion_pago`, `fecha_vencimiento`, `estado` (borrador/emitida/anulada/parcial/pagada), `subtotal`, `descuento`, `base_imponible`, `iva`, `total`, `saldo_pendiente`, auditoría.
- Detalle: `id`, `factura_id`, `producto_id`, `descripcion`, `cantidad`, `precio_unit`, `descuento`, `impuesto_pct`, `total_linea`.

### 3.9 Nota de Crédito
- Cabecera: `id`, `empresa_id`, `numero`, `fecha`, `factura_id`, `cliente_id`, `motivo`, `estado`, `subtotal`, `impuesto`, `total`, auditoría.
- Detalle: ítems/montos acreditados. Efecto: reduce saldo / saldo a favor (**confirmar**).

### 3.10 Cobranzas
- Cabecera: `id`, `empresa_id`, `numero`, `fecha`, `cliente_id`, `monto_total`, `moneda`, `tasa_valor`, `estado`, `observaciones`, auditoría.
- `ventas_cobranza_aplicaciones` (cobranza_id, factura_id, monto_aplicado).
- `ventas_cobranza_pagos` (cobranza_id, metodo [efectivo/transferencia/pago_móvil/punto/otro], banco_id, referencia, monto, moneda).
- Regla: no aplicar más que saldo pendiente.

### 3.11 Devoluciones
- `id`, `empresa_id`, `numero`, `fecha`, `cliente_id`, `factura_id`/`nota_entrega_id`, `motivo`, `estado`, auditoría + detalle (producto, cantidad, monto). **Confirmar si genera NCR automática.**

## 4) Flujo comercial (propuesta)
1. Cliente registrado (`CL-######`) con vendedor/condición.
2. Pedido (borrador→confirmado) con líneas + tasa.
3. Nota de Entrega desde pedido (parcial/total).
4. Factura desde pedido y/o NDE (contado/crédito, impuestos, total).
5. Cobranza aplica pagos a facturas pendientes → saldo 0 = pagada.
6. Nota de Crédito / Devolución para ajustes/reversos.

Controles: no cobrar sobre saldo inexistente; anulación con motivo/traza; numeración correlativa controlada; tasa congelada al emitir.

## 5) Propuesta esquema D1 (tablas nuevas, prefijo `ventas_`)
> **No ejecutar en D1 real sin OK.** D1 es compartida prod/preview (`bocanada-db`). Migración solo cuando se autorice.

- `ventas_clientes` (id TEXT PK, empresa_id TEXT, codigo TEXT, tipo_doc, rif_cedula, razon_social, nombre_comercial, telefono, email, direccion, ciudad, estado_region, vendedor_id, condicion_pago, limite_credito REAL, dias_credito INT, activo INT, created_at, created_by, updated_at, updated_by, UNIQUE(empresa_id,codigo))
- `ventas_vendedores` (id, empresa_id, codigo, nombre, cedula, telefono, email, comision_pct REAL, activo, auditoría)
- `ventas_productos` (id, empresa_id, codigo, nombre, descripcion, categoria, unidad, precio_usd REAL, impuesto_pct REAL, costo REAL, activo, auditoría)
- `ventas_tasas_cambio` (id, empresa_id, fecha TEXT, fuente, valor_usd_ves REAL, activo INT, auditoría)
- `ventas_bancos` (id, empresa_id, banco, numero_cuenta, tipo, moneda, titular, activo, auditoría)
- `ventas_pedidos` (+items `ventas_pedido_items`)
- `ventas_notas_entrega` (+items)
- `ventas_facturas` (+items)
- `ventas_notas_credito` (+items)
- `ventas_cobranzas` + `ventas_cobranza_aplicaciones` + `ventas_cobranza_pagos`
- `ventas_devoluciones` (+items)
- `ventas_secuencias` (empresa_id, tipo, prefijo, ultimo_num INT, UNIQUE(empresa_id,tipo)) para numeración atómica.

Índices: (empresa_id,codigo), (empresa_id,fecha), (cliente_id), (factura_id), (estado). FKs lógicas.

## 6) Propuesta de pantallas (V1, piel Bocanada)
- **Clientes**: tabla/búsqueda + modal ficha + estado.
- **Productos**: catálogo/precio/impuesto/activo.
- **Vendedores**: maestro.
- **Tasa de cambio**: registro fecha/valor, vigente.
- **Bancos**: cuentas.
- **Pedido**: listado (estado/fecha/cliente); editor cabecera+líneas (autocálculo); confirmar/anular/generar NDE/factura.
- **Notas de entrega**: desde pedido; despacho parcial/total; imprimir.
- **Factura**: desde pedido/NDE; totales/impuesto/tasa; saldo; imprimir.
- **Cobranzas**: facturas pendientes por cliente; mix métodos/banco/referencia; recibo.
- **Nota crédito / Devoluciones**: referencia factura, motivo, impacto saldo.
- **Reportes**: ventas por período/cliente/vendedor/producto, CxC, aging, cobranzas, impuestos (**confirmar alcance real**).

Reutilizar patrón tabla/modal/toast de Nómina; permisos por `roles_permisos` (`mod_ventas` / submódulos).

## 7) Permisos/módulo (propuesta)
- Agregar `mod_ventas` en selector (hoy visible como "Próximamente"; pasar a `active` al construir).
- Submódulos sugeridos en matriz: `ventas_clientes, ventas_pedidos, ventas_notas_entrega, ventas_facturas, ventas_notas_credito, ventas_cobranzas, ventas_devoluciones, ventas_productos, ventas_bancos, ventas_tasa, ventas_reportes`.

## 8) Brechas a cerrar en validación en vivo (obligatorio antes de construir)
- [ ] Campos reales por pantalla (labels/obligatorios) — capturas.
- [ ] Prefijos/numeración reales por documento.
- [ ] Estados exactos y transiciones.
- [ ] Impuestos (IVA %, exento, IGTF si aplica) y redondeo.
- [ ] Moneda/tasa (BCV/otra), display y congelamiento.
- [ ] Inventario/stock real o solo catálogo.
- [ ] Relación Pedido↔NDE↔Factura (parcial/total, múltiples).
- [ ] CxC: aging, días crédito, bloqueo por límite.
- [ ] Reportes existentes y filtros/columnas.
- [ ] Roles que usan Ventas y permisos.

## 9) Siguiente paso
1. Validar en vivo con sesión en `app.bocanadacafe.com/home.php` (solo lectura) y completar campos/estados reales.
2. Confirmar modelo D1 y numeración.
3. Migración D1 (preview, con OK) + endpoints `functions/api/ventas/*` + UI V1.
