-- Migración 015: control de días otorgados por período (vacaciones fraccionadas y colectivas)
-- No destructiva. Respaldar vacaciones antes de aplicar.

CREATE TABLE IF NOT EXISTS vacaciones_periodo_otorgado (
  empleado_id INTEGER NOT NULL,
  periodo TEXT NOT NULL,
  dias_otorgados REAL NOT NULL DEFAULT 0,
  updated_at TEXT,
  PRIMARY KEY (empleado_id, periodo)
);

-- Backfill idempotente desde registros existentes (si aplica)
INSERT INTO vacaciones_periodo_otorgado (empleado_id, periodo, dias_otorgados, updated_at)
SELECT empleado_id, periodo,
       COALESCE(SUM(CAST(json_extract(detalle_calculo, '$.diasHabilesDisfrute') AS REAL)), 0),
       datetime('now')
FROM vacaciones
WHERE empleado_id IS NOT NULL AND periodo IS NOT NULL
GROUP BY empleado_id, periodo
ON CONFLICT(empleado_id, periodo) DO NOTHING;
