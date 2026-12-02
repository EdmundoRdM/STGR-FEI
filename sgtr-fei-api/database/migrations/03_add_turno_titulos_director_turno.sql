-- Migración 03: Agregar catálogo Titulo_Estudio, tabla Director_En_Turno,
--               columna Id_Titulo en Academico y columna Turno en Estudiante.
-- Sistema de Gestión de Trabajos Recepcionales (SGTR-FEI)

-- 1. Catálogo de Títulos de Estudio (Licenciado, Maestro, Doctor)
CREATE TABLE IF NOT EXISTS `Titulo_Estudio` (
  `Id_Titulo` INT NOT NULL AUTO_INCREMENT,
  `NombreTitulo` VARCHAR(255) NOT NULL,
  `Abreviatura` VARCHAR(50) NULL DEFAULT NULL,
  PRIMARY KEY (`Id_Titulo`),
  UNIQUE INDEX `NombreTitulo_UNIQUE` (`NombreTitulo` ASC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `Titulo_Estudio` (`Id_Titulo`, `NombreTitulo`, `Abreviatura`) VALUES
(1, 'Licenciado', 'Lic.'),
(2, 'Maestro', 'Mtro.'),
(3, 'Doctor', 'Dr.');

-- 2. Tabla Director en Turno
CREATE TABLE IF NOT EXISTS `Director_En_Turno` (
  `Id_DirectorTurno` INT NOT NULL AUTO_INCREMENT,
  `NombreCompleto` VARCHAR(255) NOT NULL,
  `Periodo_Inicio` DATE NOT NULL,
  `Periodo_Fin` DATE NOT NULL,
  `Id_Titulo` INT NOT NULL,
  PRIMARY KEY (`Id_DirectorTurno`),
  KEY `fk_director_turno_titulo_idx` (`Id_Titulo`),
  CONSTRAINT `fk_director_turno_titulo`
    FOREIGN KEY (`Id_Titulo`)
    REFERENCES `Titulo_Estudio` (`Id_Titulo`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Columna Turno en Estudiante ('Matutino' o 'Vespertino')
ALTER TABLE `Estudiante`
ADD COLUMN `Turno` ENUM('Matutino', 'Vespertino') NOT NULL DEFAULT 'Matutino';

-- 4. Columna Id_Titulo en Academico (FK hacia Titulo_Estudio)
ALTER TABLE `Academico`
ADD COLUMN `Id_Titulo` INT NULL DEFAULT NULL,
ADD CONSTRAINT `fk_academico_titulo_estudio`
  FOREIGN KEY (`Id_Titulo`)
  REFERENCES `Titulo_Estudio` (`Id_Titulo`)
  ON DELETE SET NULL
  ON UPDATE CASCADE;

