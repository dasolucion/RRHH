-- 016: índice único para upsert de roles_permisos por (rol, modulo)
-- Sin este índice falla ON CONFLICT(rol,modulo) y la matriz cae a guardado local.
CREATE UNIQUE INDEX IF NOT EXISTS idx_roles_permisos_rol_modulo ON roles_permisos(rol, modulo);
