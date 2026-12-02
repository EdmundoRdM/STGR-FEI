import type { User } from '@/domain/models/auth.types';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';

/**
 * Normaliza el nombre del estado del trabajo recepcional al catálogo de 5 estados:
 * 1. 'Borrador'
 * 2. 'En recepción'
 * 3. 'Pendiente de validación'
 * 4. 'Validado'
 * 5. 'Finalizado'
 */
export const normalizeEstadoNombre = (
  estadoNombre?: string | null
): 'Borrador' | 'En recepción' | 'Pendiente de validación' | 'Validado' | 'Finalizado' => {
  const raw = (estadoNombre || '').trim();
  if (raw === 'En recepción' || raw === 'Registrado') return 'En recepción';
  if (raw === 'Pendiente de validación') return 'Pendiente de validación';
  if (raw === 'Validado' || raw === 'Aprobado' || raw === 'Generado') return 'Validado';
  if (raw === 'Finalizado') return 'Finalizado';
  return 'Borrador';
};

/**
 * Mapeo de roles de usuario según las directrices del sistema:
 * - Rol 1: Director de la facultad
 * - Rol 2: Secretaria académica (Secretaria de la facultad)
 * - Rol 3: Jefe de carrera
 * - Rol 4: Coordinador académico de Experiencia Recepcional
 * - Rol 5: Administrador
 * - Secretaria de Grupo: Secretaria de grupo
 * - Sin rol o cualquier otro: Profesor
 */
export const resolveRoleName = (user?: User | null): string => {
  if (!user) return 'Profesor';

  const rolNormalizado = (user.rolNormalizado || '').toUpperCase().trim();
  if (rolNormalizado === 'ADMIN') return 'Administrador';
  if (rolNormalizado === 'DIRECTOR_FACULTAD') return 'Director de la Facultad';
  if (rolNormalizado === 'SECRETARIA_ACADEMICA') return 'Secretaria Académica';
  if (rolNormalizado === 'JEFE_CARRERA') return 'Jefe de Carrera';
  if (rolNormalizado === 'COORDINADOR_ACADEMICO') return 'Coordinador Académico';
  if (rolNormalizado === 'SECRETARIA_GRUPO') return 'Secretaria de Grupo';
  if (rolNormalizado === 'PROFESOR') return 'Profesor';

  const rawRolId =
    user.Id_Rol ??
    user.idRol ??
    user.Id_rol ??
    user.Rol?.Id_Rol ??
    (user as any).RolDirectivo?.Id_Rol ??
    (typeof user.rol === 'number' ? user.rol : null);

  const numRol = rawRolId !== null && rawRolId !== undefined ? Number(rawRolId) : null;

  if (numRol === 1) return 'Director de la Facultad';
  if (numRol === 2) return 'Secretaria Académica';
  if (numRol === 3) return 'Jefe de Carrera';
  if (numRol === 4) return 'Coordinador Académico';
  if (numRol === 5) return 'Administrador';

  const roleText = `${user.rol || ''} ${(user as any).tipoRol || ''} ${user.Rol?.NombreRol || ''} ${(user.Rol as any)?.Nombre_Rol || ''} ${(user as any).RolDirectivo?.Nombre_Rol || ''}`.toLowerCase().trim();
  if (roleText.includes('admin')) return 'Administrador';
  if (roleText.includes('coordinador')) return 'Coordinador Académico';
  if (roleText.includes('grupo')) return 'Secretaria de Grupo';
  if (roleText === '1' || roleText.includes('director')) return 'Director de la Facultad';
  if (roleText === '2' || roleText.includes('secretaria') || roleText.includes('secretario')) return 'Secretaria Académica';
  if (roleText === '3' || roleText.includes('jefe')) return 'Jefe de Carrera';

  return 'Profesor';
};

export const isAdministrador = (user?: User | null): boolean => resolveRoleName(user) === 'Administrador';

/**
 * Determina si el usuario tiene acceso al Módulo Administrador (/admin).
 */
export const canAccederModuloAdmin = (user?: User | null): boolean => {
  return isAdministrador(user);
};
export const isDirector = (user?: User | null): boolean => resolveRoleName(user) === 'Director de la Facultad';
export const isSecretaria = (user?: User | null): boolean => resolveRoleName(user) === 'Secretaria Académica';
export const isJefeCarrera = (user?: User | null): boolean => resolveRoleName(user) === 'Jefe de Carrera';
export const isSecretariaGrupo = (user?: User | null): boolean => resolveRoleName(user) === 'Secretaria de Grupo';
export const isCoordinadorAcademico = (user?: User | null): boolean => resolveRoleName(user) === 'Coordinador Académico';
export const isSoloProfesor = (user?: User | null): boolean => resolveRoleName(user) === 'Profesor';

/**
 * Determina si el usuario actual cuenta con facultades directivas
 * (Director de la Facultad, Secretaria Académica o Jefe de Carrera).
 */
export const isDirectivo = (user?: User | null): boolean => {
  const role = resolveRoleName(user);
  return role === 'Director de la Facultad' || role === 'Secretaria Académica' || role === 'Jefe de Carrera';
};

/**
 * Determina si el usuario es personal administrativo o directivo
 * (no debe ver borradores de docentes).
 */
export const isPersonalAdministrativo = (user?: User | null): boolean => {
  return isDirectivo(user) || isSecretariaGrupo(user);
};

/**
 * Determina si el usuario puede ver el tab "En borrador"
 * ("En borrador" solo es visible para Profesor, Coordinador Académico, Jefe de Carrera con grupo activo, Secretaría Académica y Admin).
 */
export const canVerTabBorrador = (user?: User | null, tieneGrupoERActivo = false): boolean => {
  if (!user) return false;
  if (isAdministrador(user) || isCoordinadorAcademico(user) || isSecretaria(user)) return true;
  if (isSoloProfesor(user)) return true;
  if (isJefeCarrera(user) && tieneGrupoERActivo) return true;
  return false;
};

/**
 * Determina si el usuario tiene permiso para administrar (marcar/desmarcar) documentos.
 * Permitido para Secretaría de Grupo, Secretaría Académica y Administrador cuando está en 'En recepción'.
 */
export const canAdministrarDocumentos = (user?: User | null, estadoNombre?: string | null): boolean => {
  if (!user) return false;
  const estado = normalizeEstadoNombre(estadoNombre);
  return (
    (isSecretariaGrupo(user) || isSecretaria(user) || isAdministrador(user)) &&
    estado === 'En recepción'
  );
};

/**
 * Determina si el usuario tiene permiso para recibir y cotejar documentos (CU-03)
 * (Secretaría de Grupo, Secretaría Académica y Administrador).
 */
export const canRecibirDocumentos = (user?: User | null): boolean => {
  return isSecretariaGrupo(user) || isSecretaria(user) || isAdministrador(user);
};

/**
 * Determina si el usuario tiene permiso para generar constancias de participación
 * de trabajos recepcionales en estado 'Finalizado'
 * (Director de la Facultad, Secretaria Académica / de la Facultad, Secretaria de Grupo y Administrador).
 */
export const canGenerarConstancia = (user?: User | null): boolean => {
  return isDirector(user) || isSecretaria(user) || isSecretariaGrupo(user) || isAdministrador(user);
};

/**
 * Determina si el usuario tiene permiso para preasignar folio / enviar a validación (CU-03)
 * (Secretaría de Grupo, Secretaría Académica y Administrador).
 */
export const canGenerarActa = (user?: User | null): boolean => {
  return isSecretariaGrupo(user) || isSecretaria(user) || isAdministrador(user);
};

/**
 * Determina si el usuario tiene permiso para finalizar un trabajo recepcional en estado 'Validado'
 * asignando tomo, folio oficial y resultado (CU-07: Secretaría de Grupo, Secretaría Académica y Administrador).
 */
export const canFinalizarTrabajo = (user?: User | null): boolean => {
  return isSecretaria(user) || isSecretariaGrupo(user) || isAdministrador(user);
};

/**
 * Determina si el usuario tiene permiso para validar (aceptar) trabajos en estado 'Pendiente de validación' (CU-04)
 * - Exclusivamente Secretaría Académica / de la Facultad y Administrador.
 */
export const canValidarTrabajo = (user?: User | null): boolean => {
  return isSecretaria(user) || isAdministrador(user);
};

/**
 * Determina si el usuario puede rechazar el trabajo recepcional con observaciones (CU-05):
 * - En 'En recepción': Secretaría de Grupo, Secretaría Académica y Administrador (regresa a Borrador).
 * - En 'Pendiente de validación': Secretaría Académica y Administrador (regresa a En recepción).
 */
export const canRechazarTrabajo = (user?: User | null, estadoNombre?: string | null): boolean => {
  if (!user) return false;
  const estado = normalizeEstadoNombre(estadoNombre);
  if (estado === 'En recepción') {
    return isSecretariaGrupo(user) || isSecretaria(user) || isAdministrador(user);
  }
  if (estado === 'Pendiente de validación') {
    return isSecretaria(user) || isAdministrador(user);
  }
  return false;
};

/**
 * Determina si el usuario actual puede ver los motivos de rechazo de un trabajo recepcional (RN-06):
 * - Si el trabajo está en 'En recepción' (rechazado desde Pendiente de validación):
 *   Solo visible para SECRETARIA_GRUPO, SECRETARIA_ACADEMICA y ADMIN.
 * - Si el trabajo está en 'Borrador' (rechazado desde En recepción):
 *   Solo visible para PROFESOR (vinculado/registrador), COORDINADOR_ACADEMICO, JEFE_CARRERA y ADMIN.
 */
export const canVerMotivoRechazoTrabajo = (
  user?: User | null,
  trabajo?: TrabajoRecepcional | null
): boolean => {
  if (!user || !trabajo || !trabajo.mensajeRechazo) return false;
  if (isAdministrador(user)) return true;

  const estado = normalizeEstadoNombre(
    trabajo.EstadoListum?.EstadoNombre || trabajo.EstadoLista?.EstadoNombre
  );

  // Caso 1: Devuelto a 'En recepción' -> visible para Secretaría de Grupo, Secretaría Académica y Admin
  if (estado === 'En recepción') {
    return isSecretariaGrupo(user) || isSecretaria(user);
  }

  // Caso 2: Devuelto a 'Borrador' -> visible para Profesor vinculado, Coordinador Académico, Jefe de Carrera y Admin
  if (estado === 'Borrador') {
    if (isSecretaria(user) || isSecretariaGrupo(user) || isDirector(user)) {
      return false;
    }

    if (isCoordinadorAcademico(user) || isJefeCarrera(user)) {
      const userCarrera = getUserCarreraId(user);
      const trabajoCarrera = trabajo.Id_Carrera || trabajo.Carrera?.Id_Carrera;
      if (userCarrera && trabajoCarrera) {
        return Number(userCarrera) === Number(trabajoCarrera);
      }
      return true;
    }

    const userNum = String(user.numeroPersonal ?? (user as any).Numero_Personal ?? '').trim();
    if (!userNum) return false;

    const registradoPor = String(
      trabajo.registradoPorNumeroPersonal ??
      trabajo.mensajeRechazo?.registradoPorNumeroPersonal ??
      ''
    ).trim();

    if (registradoPor && userNum === registradoPor) {
      return true;
    }

    const participantes = trabajo.academicos || trabajo.ParticipantesTrabajos || [];
    return participantes.some((p: any) => {
      const numPart = String(p.Academico?.Numero_Personal ?? p.Numero_Personal ?? '').trim();
      return numPart !== '' && numPart === userNum;
    });
  }

  return false;
};

/**
 * Determina si el usuario puede enviar el expediente a validación de la Facultad (CU-03)
 * (Secretaría de Grupo, Secretaría Académica y Administrador).
 */
export const canEnviarAFacultad = (user?: User | null): boolean => {
  return isSecretariaGrupo(user) || isSecretaria(user) || isAdministrador(user);
};

/**
 * Determina si el usuario puede enviar un borrador a recepción (CU-02):
 * Permitido para PROFESOR (vinculado), COORDINADOR_ACADEMICO (su carrera), JEFE_CARRERA y ADMIN.
 */
export const canEnviarARecepcion = (
  user?: User | null,
  estadoNombre?: string,
  esPropioBorrador = false
): boolean => {
  if (!user) return false;
  const estado = normalizeEstadoNombre(estadoNombre);
  if (estado !== 'Borrador') return false;
  if (isAdministrador(user) || isCoordinadorAcademico(user) || isJefeCarrera(user)) return true;
  if (isSoloProfesor(user)) return esPropioBorrador;
  return false;
};

/**
 * Determina si el usuario puede editar un trabajo recepcional según su estado y rol (CU-06):
 * - 'Borrador': PROFESOR (vinculado), COORDINADOR_ACADEMICO (su carrera), JEFE_CARRERA, SECRETARIA_ACADEMICA y ADMIN.
 * - 'En recepción', 'Pendiente de validación', 'Validado': SECRETARIA_GRUPO, SECRETARIA_ACADEMICA y ADMIN.
 * - 'Finalizado': ÚNICAMENTE SECRETARIA_ACADEMICA y ADMIN.
 */
export const canEditarTrabajo = (
  user?: User | null,
  estadoNombre?: string,
  esPropioBorrador = false
): boolean => {
  if (!user) return false;
  if (isAdministrador(user)) return true;
  const estado = normalizeEstadoNombre(estadoNombre);

  if (estado === 'Borrador') {
    if (isCoordinadorAcademico(user) || isJefeCarrera(user) || isSecretaria(user)) return true;
    if (isSoloProfesor(user)) return esPropioBorrador;
    return false;
  }

  if (
    estado === 'En recepción' ||
    estado === 'Pendiente de validación' ||
    estado === 'Validado'
  ) {
    return isSecretariaGrupo(user) || isSecretaria(user);
  }

  if (estado === 'Finalizado') {
    return isSecretaria(user);
  }

  return false;
};

/**
 * Determina si el usuario puede eliminar un trabajo recepcional (CU-06):
 * - Únicamente en estado 'Borrador' por PROFESOR (vinculado), COORDINADOR_ACADEMICO, JEFE_CARRERA, SECRETARIA_ACADEMICA o ADMIN.
 */
export const canEliminarTrabajo = (
  user?: User | null,
  estadoNombre?: string,
  esPropioBorrador = false
): boolean => {
  if (!user) return false;
  const estado = normalizeEstadoNombre(estadoNombre);
  if (estado !== 'Borrador') return false;

  if (
    isAdministrador(user) ||
    isCoordinadorAcademico(user) ||
    isJefeCarrera(user) ||
    isSecretaria(user)
  ) {
    return true;
  }
  if (isSoloProfesor(user)) return esPropioBorrador;

  return false;
};

/**
 * Determina si el usuario tiene permitido registrar un nuevo trabajo recepcional (CU-01):
 * - Permitido únicamente para PROFESOR, COORDINADOR_ACADEMICO, JEFE_CARRERA y ADMIN.
 * - Para PROFESOR y JEFE_CARRERA requiere al menos un grupo activo en el periodo escolar vigente (RN-01).
 */
export const canRegistrarTrabajo = (user?: User | null, tieneGrupoERActivo = false): boolean => {
  if (!user) return false;
  if (isAdministrador(user) || isCoordinadorAcademico(user)) return true;
  if (isSoloProfesor(user) || isJefeCarrera(user)) {
    return Boolean(tieneGrupoERActivo);
  }
  return false;
};

/**
 * Obtiene el identificador numérico de la carrera vinculada al usuario (p. ej. Jefe de Carrera o Coordinador Académico)
 */
export const getUserCarreraId = (user?: User | null): number | undefined => {
  if (!user) return undefined;
  const rawId =
    user.Id_Carrera ??
    user.idCarrera ??
    (user as any).id_carrera ??
    user.Carrera?.Id_Carrera ??
    (user as any).carrera?.Id_Carrera;

  if (rawId !== undefined && rawId !== null && rawId !== '') {
    const num = Number(rawId);
    if (!isNaN(num) && num > 0) return num;
  }

  // Detección por nombre si el backend serializó la carrera en texto
  const text = `${user.Carrera?.NombreCarrera || ''} ${(user as any).carrera || ''} ${user.rol || ''}`.toLowerCase();
  if (text.includes('software')) return 1;
  if (text.includes('datos')) return 2;
  if (text.includes('redes') || text.includes('ciberseguridad')) return 3;
  if (text.includes('tecnolog') || text.includes('informacion')) return 4;
  if (text.includes('estadist')) return 5;

  // Fallback seguro por número de personal
  const numPersonal = String(user.numeroPersonal ?? (user as any).Numero_Personal ?? '').trim();
  if (numPersonal === '0004' || numPersonal === '0007') return 1; // Ingeniería de Software
  if (numPersonal === '0008') return 2; // Ciencia de Datos
  if (numPersonal === '0003' || numPersonal === '0009' || numPersonal === '0010') return 3; // Ciberseguridad / Redes
  if (numPersonal === '0005') return 4; // Tecnologías de la Información
  if (numPersonal === '0006') return 5; // Estadística

  return undefined;
};
