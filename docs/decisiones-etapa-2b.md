# Decisiones de diseño — Etapa 2b (Facturas y Cobros)

Rama: `bocanada-v1`. Fuente funcional: `docs/plantilla-ventas.md`.
Fecha: 2026-12-08. Mismo patrón que la Etapa 2a.

Decisiones simples donde la plantilla dejaba dudas (para revisar con el usuario):

1. **Factura:** número entero secuencial (tipo `factura` en `ventas_secuencias`) y `no_control` texto editable (formato real `00-003772`). Se puede crear desde una Nota de Entrega (o pedido) o de forma manual. Estado: `Activa` / `Pagada` / `Anulada`.
2. **Totales de factura:** `total`, `abonos` (suma de cobros no anulados), `saldo = total - abonos`. Las líneas guardan descripción, cantidad, PVP, descuento, IVA y total; se precargan desde la entrega elegida. El IVA se calcula como en 2a: sobre el monto con descuento, exento (E) = 0.
3. **Cobro (recibo):** número entero secuencial (tipo `cobro`), referencia obligatoria a una factura, `monto_usd`, `monto_bs` y `tasa` (si el usuario carga monto USD con tasa, se calcula BS; o al revés). Estado: `Activo` / `Conciliado` / `Anulado`. Formas de pago: lista simple de texto libre (el sistema real tiene muchas: EFECTIVO, ZELLE, BANESCO, etc.; no se creó tabla de bancos todavía).
4. **Abonos:** al guardar un cobro se suma a `abonos` de la factura y se recalcula `saldo`. Al anular un cobro se descuenta; al anular una factura no se borran sus cobros.
5. **Borrado físico:** protegido. Requiere permiso BORRAR de `mod_ventas` (apagado por defecto). El backend responde 409 si la factura tiene líneas/cobros o el cobro tiene líneas: usar Anular en su lugar.
6. **Filtros:** buscador + estado + mes en cliente, para no repetir el problema de dos filtros sobre la misma columna en `api_shim.js`.
7. **Sin IGTF/retenciones:** no se implementan hasta confirmar con el usuario si aplican en factura/cobro.

Pendiente para revisar con el usuario: numeración exacta de `no_control`, regla de conciliación y si los cobros pueden aplicarse a varias facturas a la vez (hoy es una factura por recibo).
