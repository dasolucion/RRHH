-- Migración 003: datos maestros de Ventas (aditiva, segura)
-- Tablas nuevas: ventas_categorias, ventas_grupos, ventas_tipos_cliente
-- NO modifica tablas existentes.

CREATE TABLE IF NOT EXISTS ventas_categorias (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'Activo',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS ventas_grupos (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'Activo',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS ventas_tipos_cliente (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'Activo',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_categorias_nombre ON ventas_categorias(nombre);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_grupos_nombre ON ventas_grupos(nombre);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_tipos_cliente_nombre ON ventas_tipos_cliente(nombre);

-- Semilla con valores de la plantilla real (INSERT OR IGNORE = idempotente)
INSERT OR IGNORE INTO ventas_grupos (id, nombre, estado) VALUES
 ('seed-grupo-agua','Agua','Activo'),
 ('seed-grupo-capsulas','Capsulas','Activo'),
 ('seed-grupo-empaques','Empaques','Activo'),
 ('seed-grupo-cafe','Café','Activo'),
 ('seed-grupo-leche','Leche','Activo'),
 ('seed-grupo-tazas','Tazas','Activo'),
 ('seed-grupo-vasos','Vasos','Activo'),
 ('seed-grupo-servicio','Servicio','Activo'),
 ('seed-grupo-equipo','Equipo','Activo');

INSERT OR IGNORE INTO ventas_categorias (id, nombre, estado) VALUES
 ('seed-cat-cafe','Café','Activo'),
 ('seed-cat-capsulas','Capsulas','Activo'),
 ('seed-cat-agua','Agua','Activo'),
 ('seed-cat-empaques','Empaques','Activo'),
 ('seed-cat-leche','Leche','Activo'),
 ('seed-cat-tazas','Tazas','Activo'),
 ('seed-cat-vasos','Vasos','Activo'),
 ('seed-cat-servicio','Servicio','Activo'),
 ('seed-cat-equipo','Equipo','Activo');

INSERT OR IGNORE INTO ventas_tipos_cliente (id, nombre, estado) VALUES
 ('seed-tip-cliente-minorista','Minorista','Activo'),
 ('seed-tip-cliente-distribuidor','Distribuidor','Activo'),
 ('seed-tip-cliente-mayorista','Mayorista','Activo'),
 ('seed-tip-cliente-cortesia','Cortesia','Activo');
