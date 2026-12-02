-- Migración 08: Auditoría unificada en Bitacora_Acciones e índices de rendimiento/unicidad (MySQL 8.0)
-- Nota: Ejecutar preferentemente con `npm run db:migrate:indexes` (idempotente).

-- 1) Retirar FK restrictiva hacia SecretariaGrupo para permitir auditar también a Academico (RF-08 / RNF-03)
-- (El nombre exacto del constraint puede variar, p. ej. Bitacora_Acciones_ibfk_61; scripts/migrarIndices.js lo resuelve dinámicamente)
-- ALTER TABLE `Bitacora_Acciones` DROP FOREIGN KEY `Bitacora_Acciones_ibfk_61`;

-- 2) Índices de rendimiento y unicidad
CREATE INDEX idx_trabajo_lugar_fechas ON TrabajoRecepcional (Id_Lugar, Fecha_defensa, Fecha_fin_defensa);
CREATE INDEX idx_trabajo_carrera_fechas ON TrabajoRecepcional (Id_Carrera, Fecha_defensa, Fecha_fin_defensa);
CREATE UNIQUE INDEX uq_trabajo_carrera_tomo_folio ON TrabajoRecepcional (Id_Carrera, Tomo, Folio);
CREATE INDEX idx_trabajo_estado_carrera ON TrabajoRecepcional (Id_Estado, Id_Carrera);
CREATE INDEX idx_trabajo_fecha_defensa ON TrabajoRecepcional (Fecha_defensa);

CREATE INDEX idx_bitacora_fecha_id ON Bitacora_Acciones (Fecha, IdAccion);
CREATE INDEX idx_bitacora_trabajo ON Bitacora_Acciones (Id_TrabajoR);
CREATE INDEX idx_bitacora_personal ON Bitacora_Acciones (Numero_Personal);

CREATE INDEX idx_estado_trabajo_fecha ON Estado_TrabajoRecepcional (Id_TrabajoR, Fecha, Id_EstadoTrabajo);
CREATE INDEX idx_notificacion_trabajo_fecha ON Notificaciones (Id_TrabajoER, Fecha, IdMensaje);
CREATE INDEX idx_curso_periodo_carrera ON CursoER (Id_Periodo, Id_Carrera);
CREATE INDEX idx_director_vigencia ON Director_En_Turno (Periodo_Inicio, Periodo_Fin);
