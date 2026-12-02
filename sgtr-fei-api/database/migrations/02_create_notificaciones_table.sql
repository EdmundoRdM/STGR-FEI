-- Migración: Creación de la tabla Notificaciones para mensajes de rechazo
-- Sistema de Gestión de Trabajos Recepcionales (SGTR-FEI)

CREATE TABLE IF NOT EXISTS `Notificaciones` (
  `IdMensaje` INT NOT NULL AUTO_INCREMENT,
  `Mensaje` TEXT NOT NULL,
  `Fecha` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `Id_TrabajoER` INT NOT NULL,
  PRIMARY KEY (`IdMensaje`),
  KEY `fk_notificaciones_trabajo_idx` (`Id_TrabajoER`),
  CONSTRAINT `fk_notificaciones_trabajo` 
    FOREIGN KEY (`Id_TrabajoER`) 
    REFERENCES `TrabajoRecepcional` (`Id_TrabajoR`) 
    ON DELETE CASCADE 
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
