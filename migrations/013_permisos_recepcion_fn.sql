-- 013: matriz granular de acciones de Recepcion de cafe
-- columnas nuevas en roles_permisos (heredadas: ver -> documento, editar -> sensorial)
ALTER TABLE roles_permisos ADD COLUMN puede_sensorial INTEGER DEFAULT 0;
ALTER TABLE roles_permisos ADD COLUMN puede_documento INTEGER DEFAULT 0;

-- catalogo de funciones por modulo para la matriz de Modulos (rol y usuario)
CREATE TABLE IF NOT EXISTS modulos_funciones (
  modulo TEXT NOT NULL,
  key TEXT NOT NULL,
  nombre TEXT NOT NULL,
  PRIMARY KEY (modulo, key)
);
INSERT OR IGNORE INTO modulos_funciones (modulo, key, nombre) VALUES
 ('mod_produccion','prod_fn_recepcion','Recepcion de cafe'),
 ('mod_produccion','prod_fn_seleccion','Seleccion verde (malla)'),
 ('mod_ventas','ventas_fn_clientes','Clientes'),
 ('mod_ventas','ventas_fn_productos','Productos'),
 ('mod_ventas','ventas_fn_parametros','Parametros'),
 ('mod_ventas','ventas_fn_pedidos','Pedidos'),
 ('mod_ventas','ventas_fn_entregas','Entregas'),
 ('mod_ventas','ventas_fn_facturas','Facturas'),
 ('mod_ventas','ventas_fn_cobros','Cobros');

-- fila de recepcion por rol, heredando los permisos actuales de mod_produccion
INSERT INTO roles_permisos (id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, puede_sensorial, puede_documento)
SELECT lower(hex(randomblob(16))), r.rol, 'prod_fn_recepcion',
  COALESCE(r.puede_ver,0), COALESCE(r.puede_crear,0), COALESCE(r.puede_editar,0), COALESCE(r.puede_borrar,0),
  COALESCE(r.puede_imprimir,0), COALESCE(r.puede_firmar,0),
  CASE WHEN COALESCE(r.puede_editar,0)=1 THEN 1 ELSE 0 END,
  CASE WHEN COALESCE(r.puede_ver,0)=1 THEN 1 ELSE 0 END
FROM roles_permisos r
WHERE r.modulo='mod_produccion'
  AND NOT EXISTS (SELECT 1 FROM roles_permisos x WHERE x.rol=r.rol AND x.modulo='prod_fn_recepcion');
