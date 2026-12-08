-- Migración 09: Agregar columnas Es_Vigente y Activo a Periodos_Escolares
-- Sistema de Gestión de Trabajos Recepcionales (SGTR-FEI)

ALTER TABLE `Periodos_Escolares`
ADD COLUMN `Es_Vigente` TINYINT(1) NOT NULL DEFAULT 0 AFTER `Nomenclatura`,
ADD COLUMN `Activo` TINYINT(1) NOT NULL DEFAULT 1 AFTER `Es_Vigente`;
