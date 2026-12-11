-- 011: selección de café verde - detalle por saco aprobado
CREATE TABLE IF NOT EXISTS prod_seleccion_detalle (
  id TEXT PRIMARY KEY,
  recepcion_id TEXT NOT NULL,
  nro_saco INTEGER,
  fecha_proceso TEXT,
  peso_inicial_kg REAL DEFAULT 0,
  malla_19 REAL DEFAULT 0,
  malla_16 REAL DEFAULT 0,
  malla_14 REAL DEFAULT 0,
  malla_11 REAL DEFAULT 0,
  descarte_kg REAL DEFAULT 0,
  peso_final_kg REAL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_prod_sel_det_recepcion ON prod_seleccion_detalle(recepcion_id);
