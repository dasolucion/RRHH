-- Migración 005: Facturación y Cobros (aditiva, segura)
-- Tablas nuevas: ventas_facturas, ventas_factura_items, ventas_cobros, ventas_cobro_items
-- NO modifica tablas existentes (solo CREATE TABLE / CREATE INDEX).
-- Numeración: usa ventas_secuencias (tipos 'factura' y 'cobro').

CREATE TABLE IF NOT EXISTS ventas_facturas (
  id TEXT PRIMARY KEY,
  empresa_id TEXT NOT NULL DEFAULT 'default',
  numero INTEGER NOT NULL,
  no_control TEXT,
  pedido_id TEXT,
  entrega_id TEXT,
  cliente_id TEXT NOT NULL,
  vendedor_id TEXT,
  tienda_id TEXT,
  fecha TEXT NOT NULL,
  tasa_cambio REAL DEFAULT 0,
  direccion_entrega TEXT,
  observacion TEXT,
  total REAL NOT NULL DEFAULT 0,
  abonos REAL NOT NULL DEFAULT 0,
  saldo REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Activa',
  impresiondo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_by TEXT,
  updated_at TEXT,
  updated_by TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_facturas_empresa_num ON ventas_facturas(empresa_id, numero);
CREATE INDEX IF NOT EXISTS idx_ventas_facturas_cliente ON ventas_facturas(cliente_id);
CREATE INDEX IF NOT EXISTS idx_ventas_facturas_entrega ON ventas_facturas(entrega_id);
CREATE INDEX IF NOT EXISTS idx_ventas_facturas_fecha ON ventas_facturas(fecha);
CREATE INDEX IF NOT EXISTS idx_ventas_facturas_status ON ventas_facturas(status);

CREATE TABLE IF NOT EXISTS ventas_factura_items (
  id TEXT PRIMARY KEY,
  factura_id TEXT NOT NULL,
  entrega_item_id TEXT,
  producto_id TEXT,
  descripcion TEXT,
  cantidad REAL NOT NULL DEFAULT 0,
  pvp REAL NOT NULL DEFAULT 0,
  p_dcto REAL NOT NULL DEFAULT 0,
  iva_tipo TEXT DEFAULT 'G',
  iva_pct REAL DEFAULT 16,
  iva REAL NOT NULL DEFAULT 0,
  total_linea REAL NOT NULL DEFAULT 0,
  obsequio INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ventas_factura_items_factura ON ventas_factura_items(factura_id);

CREATE TABLE IF NOT EXISTS ventas_cobros (
  id TEXT PRIMARY KEY,
  empresa_id TEXT NOT NULL DEFAULT 'default',
  numero INTEGER NOT NULL,
  factura_id TEXT NOT NULL,
  cliente_id TEXT NOT NULL,
  fecha TEXT NOT NULL,
  forma_pago TEXT,
  referencia TEXT,
  tasa REAL DEFAULT 0,
  monto_usd REAL NOT NULL DEFAULT 0,
  monto_bs REAL NOT NULL DEFAULT 0,
  observacion TEXT,
  status TEXT NOT NULL DEFAULT 'Activo',
  conciliado INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_by TEXT,
  updated_at TEXT,
  updated_by TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_cobros_empresa_num ON ventas_cobros(empresa_id, numero);
CREATE INDEX IF NOT EXISTS idx_ventas_cobros_factura ON ventas_cobros(factura_id);
CREATE INDEX IF NOT EXISTS idx_ventas_cobros_cliente ON ventas_cobros(cliente_id);
CREATE INDEX IF NOT EXISTS idx_ventas_cobros_fecha ON ventas_cobros(fecha);
CREATE INDEX IF NOT EXISTS idx_ventas_cobros_status ON ventas_cobros(status);

CREATE TABLE IF NOT EXISTS ventas_cobro_items (
  id TEXT PRIMARY KEY,
  cobro_id TEXT NOT NULL,
  forma_pago TEXT,
  referencia TEXT,
  tasa REAL DEFAULT 0,
  monto REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ventas_cobro_items_cobro ON ventas_cobro_items(cobro_id);

INSERT OR IGNORE INTO ventas_secuencias (empresa_id, tipo, prefijo, ultimo_num) VALUES ('default', 'factura', '', 0);
INSERT OR IGNORE INTO ventas_secuencias (empresa_id, tipo, prefijo, ultimo_num) VALUES ('default', 'cobro', '', 0);
