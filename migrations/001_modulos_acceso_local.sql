-- T-M2 local: acceso por usuario x modulo (NO ejecutar en prod sin aprobación)
ALTER TABLE roles_permisos ADD COLUMN usuario_id INTEGER NULL;

CREATE INDEX IF NOT EXISTS idx_roles_permisos_usuario_modulo ON roles_permisos(usuario_id, modulo);
CREATE INDEX IF NOT EXISTS idx_roles_permisos_rol_modulo ON roles_permisos(rol, modulo);

-- Semilla compatibilidad: usuarios existentes acceso completo a Nomina
INSERT INTO roles_permisos (id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, usuario_id)
SELECT 'seed-u1-mod_nomina', 'master', 'mod_nomina', 1,1,1,1,1,1, 1
WHERE NOT EXISTS (SELECT 1 FROM roles_permisos WHERE usuario_id=1 AND modulo='mod_nomina');
INSERT INTO roles_permisos (id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, usuario_id)
SELECT 'seed-u3-mod_nomina', 'administrador', 'mod_nomina', 1,1,1,1,1,1, 3
WHERE NOT EXISTS (SELECT 1 FROM roles_permisos WHERE usuario_id=3 AND modulo='mod_nomina');
INSERT INTO roles_permisos (id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, usuario_id)
SELECT 'seed-u4-mod_nomina', 'consulta', 'mod_nomina', 1,0,0,0,0,0, 4
WHERE NOT EXISTS (SELECT 1 FROM roles_permisos WHERE usuario_id=4 AND modulo='mod_nomina');

-- Ventas/Produccion: bloqueados por defecto (master ve como próximo; otros sin acceso)
INSERT INTO roles_permisos (id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, usuario_id)
SELECT 'seed-u1-mod_ventas', 'master', 'mod_ventas', 0,0,0,0,0,0, 1
WHERE NOT EXISTS (SELECT 1 FROM roles_permisos WHERE usuario_id=1 AND modulo='mod_ventas');
INSERT INTO roles_permisos (id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, usuario_id)
SELECT 'seed-u1-mod_produccion', 'master', 'mod_produccion', 0,0,0,0,0,0, 1
WHERE NOT EXISTS (SELECT 1 FROM roles_permisos WHERE usuario_id=1 AND modulo='mod_produccion');
INSERT INTO roles_permisos (id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, usuario_id)
SELECT 'seed-u3-mod_ventas', 'administrador', 'mod_ventas', 0,0,0,0,0,0, 3
WHERE NOT EXISTS (SELECT 1 FROM roles_permisos WHERE usuario_id=3 AND modulo='mod_ventas');
INSERT INTO roles_permisos (id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, usuario_id)
SELECT 'seed-u3-mod_produccion', 'administrador', 'mod_produccion', 0,0,0,0,0,0, 3
WHERE NOT EXISTS (SELECT 1 FROM roles_permisos WHERE usuario_id=3 AND modulo='mod_produccion');
INSERT INTO roles_permisos (id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, usuario_id)
SELECT 'seed-u4-mod_ventas', 'consulta', 'mod_ventas', 0,0,0,0,0,0, 4
WHERE NOT EXISTS (SELECT 1 FROM roles_permisos WHERE usuario_id=4 AND modulo='mod_ventas');
INSERT INTO roles_permisos (id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_borrar, puede_imprimir, puede_firmar, usuario_id)
SELECT 'seed-u4-mod_produccion', 'consulta', 'mod_produccion', 0,0,0,0,0,0, 4
WHERE NOT EXISTS (SELECT 1 FROM roles_permisos WHERE usuario_id=4 AND modulo='mod_produccion');
