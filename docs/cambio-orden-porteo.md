# Cambio de orden del porteo V1 (2026-12-08)

Decisión del usuario (Dani): la migración de datos al módulo nuevo NO arranca ahora.
Queda postergada hasta que todos los módulos estén construidos, probados y aprobados.

## Secuencia vigente

1. Cerrar lo que falta del módulo en curso (Ventas): 2b Facturas + Cobros, luego NC/Devoluciones, luego Reportes.
2. Incorporar los módulos restantes del porteo uno por uno, con el patrón de cada etapa: migración aditiva, API, UI, QA, commit y verificación servida.
3. Ronda de pruebas de funcionamiento, utilidad y flujo, módulo por módulo, comparando contra el sistema actual (solo lectura).
4. Solo con el OK general del usuario: arrancar el stage de migración de datos.

## Preguntas abiertas para el stage de migración

- ¿Qué dato se migra primero: clientes históricos u operaciones (pedidos, entregas, facturas, cobros)?
- ¿Los datos llegan resueltos o hay que recalcular totales, impuestos y saldos al importar?

## Restricciones que se mantienen

- Solo rama `bocanada-v1`. No tocar producción ni rama `update`.
- D1 compartida: cambios solo aditivos. Sin UPDATE/DELETE sobre datos reales sin OK.
- QA con filas `PRUEBA-ELIMINAR`, limpieza al final.
- Sin publicar, contactar a terceros ni exponer PII/credenciales.
