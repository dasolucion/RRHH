-- 009: recepción café - yute (descuento) + evaluación sensorial por saco
ALTER TABLE prod_recepcion_cafe ADD COLUMN yute_kg REAL DEFAULT 0;

ALTER TABLE prod_recepcion_cafe_sacos ADD COLUMN eval_sensorial TEXT;
ALTER TABLE prod_recepcion_cafe_sacos ADD COLUMN eval_motivo TEXT;
