-- Migración 008: Recepción de café - tipo de lavado + detalle de sacos (aditiva, segura)
-- NO modifica datos existentes.

ALTER TABLE prod_recepcion_cafe ADD COLUMN tipo_lavado TEXT;

CREATE TABLE IF NOT EXISTS prod_recepcion_cafe_sacos (
  id TEXT PRIMARY KEY,
  recepcion_id TEXT NOT NULL,
  nro_saco INTEGER,
  kg REAL NOT NULL DEFAULT 0,
  orden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_prod_recepcion_sacos_recepcion ON prod_recepcion_cafe_sacos(recepcion_id);
