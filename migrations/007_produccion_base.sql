-- Migración 007: Producción base - Recepción de café y Selección café verde (aditiva, segura)
-- NO modifica tablas existentes.

CREATE TABLE IF NOT EXISTS prod_recepcion_cafe (
  id TEXT PRIMARY KEY,
  empresa_id TEXT NOT NULL DEFAULT 'default',
  numero INTEGER,
  fecha TEXT NOT NULL,
  proveedor TEXT,
  lote_proveedor TEXT,
  tipo_cafe TEXT,
  cantidad_kg REAL NOT NULL DEFAULT 0,
  sacos INTEGER DEFAULT 0,
  humedad_pct REAL,
  merma_pct REAL,
  observaciones TEXT,
  estado TEXT NOT NULL DEFAULT 'Recibido',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_by TEXT,
  updated_at TEXT,
  updated_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_prod_recepcion_fecha ON prod_recepcion_cafe(fecha);
CREATE INDEX IF NOT EXISTS idx_prod_recepcion_estado ON prod_recepcion_cafe(estado);

CREATE TABLE IF NOT EXISTS prod_seleccion_cafe_verde (
  id TEXT PRIMARY KEY,
  empresa_id TEXT NOT NULL DEFAULT 'default',
  numero INTEGER,
  fecha TEXT NOT NULL,
  recepcion_id TEXT,
  lote TEXT,
  cantidad_entrada_kg REAL NOT NULL DEFAULT 0,
  cantidad_seleccionada_kg REAL NOT NULL DEFAULT 0,
  merma_kg REAL NOT NULL DEFAULT 0,
  defecto_principal TEXT,
  responsable TEXT,
  observaciones TEXT,
  estado TEXT NOT NULL DEFAULT 'En proceso',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_by TEXT,
  updated_at TEXT,
  updated_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_prod_seleccion_fecha ON prod_seleccion_cafe_verde(fecha);
CREATE INDEX IF NOT EXISTS idx_prod_seleccion_recepcion ON prod_seleccion_cafe_verde(recepcion_id);
CREATE INDEX IF NOT EXISTS idx_prod_seleccion_estado ON prod_seleccion_cafe_verde(estado);

-- Secuencias (reusa tabla existente ventas_secuencias; INSERT OR IGNORE idempotente)
INSERT OR IGNORE INTO ventas_secuencias (empresa_id, tipo, prefijo, ultimo_num) VALUES ('default','prod_recepcion','RC',0);
INSERT OR IGNORE INTO ventas_secuencias (empresa_id, tipo, prefijo, ultimo_num) VALUES ('default','prod_seleccion','SCV',0);
