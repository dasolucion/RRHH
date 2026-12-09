# Producción V1 (bocanada-v1) - Plan por lotes

Estado: en curso (lote 1 arrancado por instrucción de Dani 2026-12-09).

## Alcance inicial
- Módulo: `mod_produccion` (Producción).
- Primeros submódulos/secciones: **Recepción de café** y **Selección café verde**.
- Regla: cambios aditivos, sin tocar producción/ramas ajenas, sin tocar lo ya fusionado salvo necesidad del módulo.

## Lotes
| Lote | Tarea | Responsable | Entrada | Salida | Dependencia | Estado |
|---|---|---|---|---|---|---|
| P1 | Base Producción: migración aditiva + acceso + navegación + sección Recepción de café (lista/form básico) + sección Selección café verde (estructura base) | Boca | schema actual D1, patrón mod_ventas | migración 007, UI/nav funcional en preview, commit/push | 0b48771 | en curso |
| P2 | Recepción de café: campos completos/validaciones/export/QA con datos PRUEBA- | Boca + QA | P1 | CRUD validado, evidencia | P1 | pendiente |
| P3 | Selección café verde: formulario/lista/estados + QA | Boca + QA | P1 | CRUD validado, evidencia | P1 | pendiente |
| P4 | Integraciones/reportes producción | por definir | P2/P3 | reportes | P2/P3 | pendiente |

## Criterio de finalización (por lote)
- Migración SQL aditiva (CREATE TABLE/INDEX only).
- Permiso módulo mapeado en API (`_lib/db.js`, `_lib/access.js`) y UI.
- Verificación servida (preview) + commit/push en `bocanada-v1`.
- QA con datos `PRUEBA-ELIMINAR` y limpieza.

## Notas de riesgo
- D1 compartida: solo aditivo.
- No borrar/modificar datos reales.
- No tocar módulos fusionados salvo mapeo mínimo necesario para habilitar Producción.
