-- Migración 04: Separar Sección (1 al 3) y Periodo Escolar (Id_Periodo) en CursoER
-- Sistema de Gestión de Trabajos Recepcionales (SGTR-FEI)

ALTER TABLE `CursoER`
ADD COLUMN `Seccion` INT NOT NULL DEFAULT 1 AFTER `Nombre`,
ADD COLUMN `Id_Periodo` INT NULL DEFAULT NULL AFTER `Seccion`,
ADD CONSTRAINT `fk_cursoer_periodo_escolar`
  FOREIGN KEY (`Id_Periodo`)
  REFERENCES `Periodos_Escolares` (`Id_Periodo`)
  ON DELETE SET NULL
  ON UPDATE CASCADE;

