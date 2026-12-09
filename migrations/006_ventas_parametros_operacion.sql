-- Migración 006: Parámetros operativos de Ventas (aditiva, segura)
-- Tablas nuevas: ventas_vendedores, ventas_formas_pago, ventas_bancos, ventas_tasas_config, ventas_cobro_banco
-- NO modifica tablas existentes.

CREATE TABLE IF NOT EXISTS ventas_vendedores (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'Activo',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_vendedores_nombre ON ventas_vendedores(nombre);

CREATE TABLE IF NOT EXISTS ventas_formas_pago (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'Activo',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_formas_pago_nombre ON ventas_formas_pago(nombre);

CREATE TABLE IF NOT EXISTS ventas_bancos (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  saldo REAL NOT NULL DEFAULT 0,
  estado TEXT NOT NULL DEFAULT 'Activo',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_bancos_nombre ON ventas_bancos(nombre);

CREATE TABLE IF NOT EXISTS ventas_tasas_config (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL, -- BCV / Paralelo / Personalizada
  valor REAL NOT NULL DEFAULT 0,
  activa INTEGER NOT NULL DEFAULT 1,
  orden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_tasas_config_nombre ON ventas_tasas_config(nombre);

-- Relación cobro-banco (aditiva; evita ALTER sobre ventas_cobros)
CREATE TABLE IF NOT EXISTS ventas_cobro_banco (
  id TEXT PRIMARY KEY,
  cobro_id TEXT NOT NULL,
  banco_id TEXT NOT NULL,
  monto_usd REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ventas_cobro_banco_cobro ON ventas_cobro_banco(cobro_id);

-- Semillas idempotentes
INSERT OR IGNORE INTO ventas_vendedores (id, nombre, estado) VALUES
 ('seed-vend-generico','Vendedor Principal','Activo');

INSERT OR IGNORE INTO ventas_formas_pago (id, nombre, estado) VALUES
 ('seed-fp-transferencia','Transferencia','Activo'),
 ('seed-fp-pago-movil','Pago Móvil','Activo'),
 ('seed-fp-efectivo','Efectivo','Activo');

INSERT OR IGNORE INTO ventas_bancos (id, nombre, saldo, estado) VALUES
 ('seed-banco-default','Banco Principal',0,'Activo');

INSERT OR IGNORE INTO ventas_tasas_config (id, nombre, valor, activa, orden) VALUES
 ('seed-tasa-bcv','BCV',0,1,1),
 ('seed-tasa-paralelo','Paralelo',0,1,2),
 ('seed-tasa-personalizada','Personalizada',0,1,3);
