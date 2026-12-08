-- Migración 004: Transacciones de Ventas — Pedidos y Notas de Entrega (aditiva, segura)
-- Tablas nuevas: ventas_pedidos, ventas_pedido_items, ventas_entregas, ventas_entrega_items
-- NO modifica tablas existentes (solo CREATE TABLE / CREATE INDEX).
-- Numeración: se usa la tabla existente ventas_secuencias (tipos 'pedido' y 'entrega').

CREATE TABLE IF NOT EXISTS ventas_pedidos (
  id TEXT PRIMARY KEY,
  empresa_id TEXT NOT NULL DEFAULT 'default',
  numero INTEGER NOT NULL,
  fecha TEXT NOT NULL,
  cliente_id TEXT NOT NULL,
  vendedor_id TEXT,
  tienda_id TEXT,
  tipo_tasa TEXT DEFAULT 'Oficial',
  tasa_cambio REAL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Pendiente',
  total REAL NOT NULL DEFAULT 0,
  comentarios TEXT,
  direccion_entrega TEXT,
  facturaok INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_by TEXT,
  updated_at TEXT,
  updated_by TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_pedidos_empresa_num ON ventas_pedidos(empresa_id, numero);
CREATE INDEX IF NOT EXISTS idx_ventas_pedidos_cliente ON ventas_pedidos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_ventas_pedidos_fecha ON ventas_pedidos(fecha);
CREATE INDEX IF NOT EXISTS idx_ventas_pedidos_status ON ventas_pedidos(status);

CREATE TABLE IF NOT EXISTS ventas_pedido_items (
  id TEXT PRIMARY KEY,
  pedido_id TEXT NOT NULL,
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
CREATE INDEX IF NOT EXISTS idx_ventas_pedido_items_pedido ON ventas_pedido_items(pedido_id);

CREATE TABLE IF NOT EXISTS ventas_entregas (
  id TEXT PRIMARY KEY,
  empresa_id TEXT NOT NULL DEFAULT 'default',
  numero INTEGER NOT NULL,
  pedido_id TEXT,
  cliente_id TEXT NOT NULL,
  vendedor_id TEXT,
  tienda_id TEXT,
  fecha TEXT NOT NULL,
  tasa_cambio REAL DEFAULT 0,
  monto REAL NOT NULL DEFAULT 0,
  direccion_entrega TEXT,
  observacion TEXT,
  facturaok INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Activa',
  recibida INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_by TEXT,
  updated_at TEXT,
  updated_by TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_entregas_empresa_num ON ventas_entregas(empresa_id, numero);
CREATE INDEX IF NOT EXISTS idx_ventas_entregas_pedido ON ventas_entregas(pedido_id);
CREATE INDEX IF NOT EXISTS idx_ventas_entregas_cliente ON ventas_entregas(cliente_id);
CREATE INDEX IF NOT EXISTS idx_ventas_entregas_fecha ON ventas_entregas(fecha);
CREATE INDEX IF NOT EXISTS idx_ventas_entregas_status ON ventas_entregas(status);

CREATE TABLE IF NOT EXISTS ventas_entrega_items (
  id TEXT PRIMARY KEY,
  entrega_id TEXT NOT NULL,
  pedido_item_id TEXT,
  producto_id TEXT,
  descripcion TEXT,
  pvp REAL NOT NULL DEFAULT 0,
  cantidad_pedido REAL NOT NULL DEFAULT 0,
  cantidad_entrega REAL NOT NULL DEFAULT 0,
  p_dcto REAL NOT NULL DEFAULT 0,
  iva_tipo TEXT DEFAULT 'G',
  iva_pct REAL DEFAULT 16,
  iva REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  obsequio INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ventas_entrega_items_entrega ON ventas_entrega_items(entrega_id);

-- Semilla de secuencias (INSERT OR IGNORE = idempotente, no sobreescribe contadores reales)
INSERT OR IGNORE INTO ventas_secuencias (empresa_id, tipo, prefijo, ultimo_num) VALUES ('default', 'pedido', '', 0);
INSERT OR IGNORE INTO ventas_secuencias (empresa_id, tipo, prefijo, ultimo_num) VALUES ('default', 'entrega', '', 0);
