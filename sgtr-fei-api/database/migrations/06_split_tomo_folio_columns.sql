-- Migración 06: Separar el manejo de Tomo y Folio en dos columnas enteras independientes en TrabajoRecepcional
-- Conserva los valores numéricos existentes de Numero_Folio en la nueva columna entera Folio (1..100),
-- elimina el campo de texto combinado previo y elimina la columna redundante Numero_Folio.

-- 1. Crear columna temporal entera para trasladar sin pérdida los folios numéricos existentes
ALTER TABLE TrabajoRecepcional
    ADD COLUMN Folio_Temp INT NULL AFTER Tomo;

UPDATE TrabajoRecepcional
SET Folio_Temp = CASE
    WHEN Numero_Folio IS NOT NULL AND Numero_Folio BETWEEN 1 AND 100 THEN Numero_Folio
    WHEN Folio REGEXP '^[0-9]+$' AND CAST(Folio AS UNSIGNED) BETWEEN 1 AND 100 THEN CAST(Folio AS UNSIGNED)
    ELSE NULL
END;

-- Normalizar Tomo para asegurar valores >= 1 o NULL cuando esté pendiente
UPDATE TrabajoRecepcional
SET Tomo = NULL
WHERE Tomo IS NOT NULL AND Tomo < 1;

-- 2. Reemplazar columnas heredadas por únicamente Tomo (INT) y Folio (INT)
ALTER TABLE TrabajoRecepcional
    DROP COLUMN Folio,
    DROP COLUMN Numero_Folio,
    CHANGE COLUMN Folio_Temp Folio INT NULL COMMENT 'Número de folio del 1 al 100 dentro del tomo';
