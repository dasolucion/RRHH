-- Migración 002: Catálogos base Ventas (aditiva, segura)
-- Tablas nuevas: ventas_clientes, ventas_productos, ventas_secuencias
-- NO modifica tablas existentes.

CREATE TABLE IF NOT EXISTS ventas_clientes (
  id TEXT PRIMARY KEY,
  empresa_id TEXT NOT NULL DEFAULT 'default',
  cod_cliente TEXT NOT NULL,
  razon_social TEXT NOT NULL,
  letra TEXT,
  rif TEXT,
  direccion TEXT,
  telefono TEXT,
  email TEXT,
  direccion_entrega TEXT,
  contacto TEXT,
  tipo_cliente TEXT,
  tipo_precio TEXT,
  vendedor_id TEXT,
  credito_dias INTEGER DEFAULT 0,
  credito_monto REAL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Activo',
  notas TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_by TEXT,
  updated_at TEXT,
  updated_by TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_clientes_empresa_cod ON ventas_clientes(empresa_id, cod_cliente);
CREATE INDEX IF NOT EXISTS idx_ventas_clientes_empresa_nombre ON ventas_clientes(empresa_id, razon_social);
CREATE INDEX IF NOT EXISTS idx_ventas_clientes_empresa_status ON ventas_clientes(empresa_id, status);

CREATE TABLE IF NOT EXISTS ventas_productos (
  id TEXT PRIMARY KEY,
  empresa_id TEXT NOT NULL DEFAULT 'default',
  codigo TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  categoria TEXT,
  grupo_id TEXT,
  subgrupo TEXT,
  presentacion REAL,
  unidad TEXT,
  iva_tipo TEXT DEFAULT 'G',
  iva_pct REAL DEFAULT 16,
  precio_distribuidor REAL DEFAULT 0,
  precio_mayor REAL DEFAULT 0,
  precio_retail REAL DEFAULT 0,
  precio_empleado REAL DEFAULT 0,
  costo REAL DEFAULT 0,
  peso REAL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Activo',
  notas TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_by TEXT,
  updated_at TEXT,
  updated_by TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_productos_empresa_cod ON ventas_productos(empresa_id, codigo);
CREATE INDEX IF NOT EXISTS idx_ventas_productos_empresa_desc ON ventas_productos(empresa_id, descripcion);
CREATE INDEX IF NOT EXISTS idx_ventas_productos_empresa_status ON ventas_productos(empresa_id, status);

CREATE TABLE IF NOT EXISTS ventas_secuencias (
  empresa_id TEXT NOT NULL DEFAULT 'default',
  tipo TEXT NOT NULL,
  prefijo TEXT NOT NULL DEFAULT '',
  ultimo_num INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT,
  PRIMARY KEY (empresa_id, tipo)
);
