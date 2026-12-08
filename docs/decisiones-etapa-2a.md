# Decisiones de diseño — Etapa 2a (Pedidos y Notas de Entrega)

Rama: `bocanada-v1`. Fuente funcional: `docs/plantilla-ventas.md` (verificada en vivo).
Fecha: 2026-12-08.

Decisiones simples tomadas donde la plantilla dejaba dudas (para revisar con el usuario):

1. **Numeración:** Pedido y Nota de Entrega usan número entero secuencial (ej. 7986 / 12747), sin prefijo, con `ventas_secuencias` (tipos `pedido` y `entrega`). Si la secuencia no existe, se cae al máximo + 1.
2. **Estados:** Pedido = `Pendiente` / `Entregado` / `Anulado`. Nota de Entrega = `Activa` / `Recibida` / `Anulada`. "Anular" cambia el estado, no borra. El borrado físico sigue pidiendo permiso BORRAR de `mod_ventas` (default apagado) y el backend rechaza borrar documentos con líneas o entregas asociadas (409, usar Anular).
3. **Precio de línea:** se toma según `tipo_precio` del cliente (Distribuidor / Mayor / Empleado); si no hay o no coincide, Retail. IVA: `E` exento (0%), `G` gravado con `iva_pct` del producto (default 16%). Total por línea = (cantidad × PVP × (1 − dcto%)) + IVA; obsequio = 0.
4. **Entregas parciales:** una nota toma líneas de un pedido y permite entregar menos o igual que lo pedido (nunca más). El pendiente del pedido se calcula como `total − SUM(monto de entregas no anuladas)`.
5. **Tasa de cambio:** se guarda la tasa del pedido y se propaga a la entrega. Se dejó como campo editable; no se calcula automáticamente desde una tabla de tasas (ese catálogo aún no está en V1).
6. **Vendedor:** hoy se deriva de los valores ya cargados en clientes; el catálogo de vendedores todavía no existe en V1 (etapa futura).
7. **Filtros de lista:** buscador + estado + mes se aplican en cliente sobre la lista cargada, para evitar el bug de dos filtros sobre la misma columna en `api_shim.js` (rangos `>=`/`<=` con `URLSearchParams.set`).

Pendiente para revisar con el usuario: reglas exactas de transición a `Entregado`, manejo de `facturaok`, y si el IVA debe calcularse sobre el monto con descuento (así está implementado) o antes del descuento.
