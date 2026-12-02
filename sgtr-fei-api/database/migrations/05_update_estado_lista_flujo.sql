-- ============================================================================
-- MIGRACIÓN 05: Actualización del catálogo EstadoLista, flujo de estados y
-- trazabilidad de fecha/hora e ID del responsable (Numero_Personal) del cambio
-- Base de datos: sgtr_db
-- ============================================================================
-- Nuevo flujo de estados de un Trabajo Recepcional:
--   1. Borrador                -> Cuando el profesor registra un trabajo recepcional (o es devuelto para corrección)
--   2. En recepción            -> Cuando el profesor lo manda
--   3. Pendiente de validación -> Cuando la secretaria de grupo tiene todos los documentos
--   4. Validado                -> Cuando la secretaria de la facultad lo acepta
--   5. Finalizado              -> Cuando se le registra un folio y un resultado al trabajo recepcional
-- ============================================================================

-- 1. Actualizar catálogo EstadoLista
INSERT INTO `EstadoLista` (`Id_Estado`, `EstadoNombre`) VALUES
    (1, 'Borrador'),
    (2, 'En recepción'),
    (3, 'Pendiente de validación'),
    (4, 'Validado'),
    (5, 'Finalizado')
ON DUPLICATE KEY UPDATE
    `EstadoNombre` = VALUES(`EstadoNombre`);

-- 2. Agregar columnas de fecha/hora e ID del responsable del estado actual en TrabajoRecepcional
ALTER TABLE `TrabajoRecepcional`
    ADD COLUMN `Fecha_Cambio_Estado` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN `Numero_Personal_Estado` VARCHAR(50) NULL;

-- 3. Agregar columna de ID del responsable en el historial Estado_TrabajoRecepcional
ALTER TABLE `Estado_TrabajoRecepcional`
    ADD COLUMN `Numero_Personal` VARCHAR(50) NULL;
