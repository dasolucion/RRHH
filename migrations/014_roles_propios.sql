-- 014: roles propios + rol por modulo (no toca usuarios ni roles existentes)
CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  empresa_id TEXT,
  fijo INTEGER NOT NULL DEFAULT 0,
  creado_en TEXT DEFAULT (datetime('now'))
);
INSERT OR IGNORE INTO roles (id, nombre, fijo) VALUES
 ('rol_master','master',1), ('rol_administrador','administrador',1), ('rol_consulta','consulta',1);

CREATE TABLE IF NOT EXISTS usuario_rol_modulo (
  usuario_id INTEGER NOT NULL,
  modulo TEXT NOT NULL,
  rol TEXT NOT NULL,
  PRIMARY KEY (usuario_id, modulo)
);
