-- 012: agregar merma_kg a seleccion detalle (merma = peso inicial - (mallas + descarte))
ALTER TABLE prod_seleccion_detalle ADD COLUMN merma_kg REAL DEFAULT 0;
