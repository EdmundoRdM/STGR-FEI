import { apiClient } from '@/services/api/apiClient';
import { sessionManager } from '@/services/auth/sessionManager';
import type {
  TrabajoRecepcional,
  ParticipantesTrabajoResponse,
  SugerenciaFolioResponse,
  EstadoTomoResponse,
  ResumenTomo,
  FinalizarTrabajoPayload,
  HistorialEstado,
  DisponibilidadAgendaResponse,
  NotificacionRechazo,
  MensajeRechazoResponse,
  UltimoFolioResponse,
  VerificarFolioResponse,
  PaginationMeta,
  TrabajosPaginadosResponse,
  BitacoraRegistro,
  BitacoraPaginadaResponse,
  EstadisticasReportesResponse,
} from '@/domain/models/trabajo.types';
import { documentoService } from '@/services/documentos/documentoService';
import { participanteExternoService } from '@/services/participantesExternos/participanteExternoService';
import { normalizeEstadoNombre } from '@/utils/roleUtils';

export interface GuardarTrabajoPayload {
  Titulo: string;
  Modalidad: string;
  Fecha_defensa?: string;
  Fecha_fin_defensa?: string;
  Fecha?: string;
  Hora_inicio?: string;
  Hora_fin?: string;
  Id_Carrera?: number;
  Id_Lugar?: number;
  Folio?: string;
  Tomo?: number | null;
  Numero_Folio?: number | null;
  Resultado?: string;
  participantes?: Array<{
    Numero_Personal: string | number;
    Id_rol: number;
  }>;
  participantesExternos?: Array<{
    Id_ParticipanteExt: number;
    Id_rol: number;
  }>;
  matriculasEstudiantes?: string[];
}

const STORAGE_KEY_RECHAZOS_RECEPCION = 'stgr_rechazos_recepcion';
const STORAGE_KEY_CREADORES_TRABAJO = 'stgr_creadores_trabajo';

const leerCreadoresTrabajo = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CREADORES_TRABAJO);
    if (raw) {
      return JSON.parse(raw) || {};
    }
  } catch {}
  return {};
};

const guardarCreadorTrabajo = (idTrabajo: number, numeroPersonal?: string | number | null) => {
  if (!numeroPersonal) return;
  try {
    const map = leerCreadoresTrabajo();
    map[String(idTrabajo)] = String(numeroPersonal).trim();
    localStorage.setItem(STORAGE_KEY_CREADORES_TRABAJO, JSON.stringify(map));
  } catch {}
};

const obtenerNumeroPersonalEnSesion = (): string | null => {
  const user = sessionManager.getStoredUser();
  const num = user?.numeroPersonal ?? (user as any)?.Numero_Personal;
  if (num !== undefined && num !== null && String(num).trim() !== '') {
    return String(num).trim();
  }
  return null;
};

const esIdentificadorSecretaria = (numPersonal?: string | number | null): boolean => {
  if (!numPersonal) return false;
  const str = String(numPersonal).trim().toUpperCase();
  return str.startsWith('SEC') || str.startsWith('S');
};

const leerRechazosEnRecepcion = (): Record<string, NotificacionRechazo> => {
  try {
    // Purgar remanente previo en localStorage para evitar exposición persistente de observaciones
    if (localStorage.getItem(STORAGE_KEY_RECHAZOS_RECEPCION)) {
      localStorage.removeItem(STORAGE_KEY_RECHAZOS_RECEPCION);
    }
    const raw = sessionStorage.getItem(STORAGE_KEY_RECHAZOS_RECEPCION);
    if (raw) {
      return JSON.parse(raw) || {};
    }
  } catch {}
  return {};
};

const guardarRechazoEnRecepcion = (idTrabajo: number, notificacion: NotificacionRechazo) => {
  try {
    const map = leerRechazosEnRecepcion();
    map[String(idTrabajo)] = notificacion;
    sessionStorage.setItem(STORAGE_KEY_RECHAZOS_RECEPCION, JSON.stringify(map));
  } catch {}
};

export const limpiarRechazoEnRecepcion = (idTrabajo: number) => {
  try {
    const map = leerRechazosEnRecepcion();
    if (map[String(idTrabajo)]) {
      delete map[String(idTrabajo)];
      sessionStorage.setItem(STORAGE_KEY_RECHAZOS_RECEPCION, JSON.stringify(map));
    }
  } catch {}
};

/**
 * Ejecuta una lista de tareas asíncronas con un límite de concurrencia para no saturar la red.
 */
async function asyncPool<T, R>(
  items: T[],
  concurrencyLimit: number,
  taskFn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let currentIndex = 0;

  const workers = Array.from(
    { length: Math.min(concurrencyLimit, items.length) },
    async () => {
      while (currentIndex < items.length) {
        const idx = currentIndex++;
        results[idx] = await taskFn(items[idx]);
      }
    }
  );

  await Promise.all(workers);
  return results;
}

/**
 * Resuelve el nombre legible del responsable de un registro de bitácora (RNF-03 / auditoría unificada)
 * priorizando responsableDetalle sobre SecretariaGrupo.
 */
export const getResponsableBitacoraNombre = (registro: BitacoraRegistro): string => {
  const detalle = registro.responsableDetalle || registro.SecretariaGrupo;
  if (detalle) {
    if ('NombreCompleto' in detalle && detalle.NombreCompleto) {
      return detalle.NombreCompleto;
    }
    const sec = detalle as NonNullable<BitacoraRegistro['SecretariaGrupo']>;
    const compuesto = `${sec.Nombre || ''} ${sec.ApellidoP || ''} ${sec.ApellidoM || ''}`.trim();
    if (compuesto) return compuesto;
    if (detalle.Numero_Personal) return `Personal ${detalle.Numero_Personal}`;
  }
  return registro.Numero_Personal ? `Personal ${registro.Numero_Personal}` : 'Sistema';
};

async function enrichTrabajos(listaTrabajos: TrabajoRecepcional[]): Promise<TrabajoRecepcional[]> {
  return asyncPool(listaTrabajos, 6, async (trabajo) => {
    try {
      let academicos = trabajo.academicos || trabajo.ParticipantesTrabajos || [];
      let estudiantes = trabajo.estudiantes || trabajo.EstudianteTrabajos || [];
      let participantesExternos =
        trabajo.participantesExternos || trabajo.ParticipantesExternosTrabajos || [];

      if (!academicos.length && !estudiantes.length) {
        const partData = await trabajoService.getParticipantesByTrabajo(trabajo.Id_TrabajoR);
        academicos = partData.academicos || [];
        estudiantes = partData.estudiantes || [];
        participantesExternos = partData.participantesExternos || [];
      }

      const estadoRaw = trabajo.EstadoListum?.EstadoNombre || trabajo.EstadoLista?.EstadoNombre;
      const estado = normalizeEstadoNombre(estadoRaw);
      let checklistCompleto = false;

      if (estado === 'En recepción') {
        try {
          const checkData = await documentoService.getChecklistTrabajo(trabajo.Id_TrabajoR);
          checklistCompleto = !!checkData.checklistCompleto;
        } catch {}
      } else if (
        estado === 'Pendiente de validación' ||
        estado === 'Validado' ||
        estado === 'Finalizado'
      ) {
        checklistCompleto = true;
      }

      let mensajeRechazo = trabajo.mensajeRechazo || null;
      let registradoPorNumeroPersonal: string | null =
        leerCreadoresTrabajo()[String(trabajo.Id_TrabajoR)] || null;

      if (estado === 'Borrador') {
        if (!mensajeRechazo) {
          try {
            const resMsg = await trabajoService.obtenerMensajeRechazo(trabajo.Id_TrabajoR);
            if (resMsg && resMsg.tieneMensajeActivo) {
              mensajeRechazo = resMsg.mensajeRechazo;
            }
          } catch {}
        }

        if (!registradoPorNumeroPersonal) {
          try {
            const historial = await trabajoService.getHistorialEstados(trabajo.Id_TrabajoR);
            const registroCreador = historial.find((h) => {
              const num = h.Numero_Personal ? String(h.Numero_Personal).trim() : '';
              if (!num) return false;
              if (h.responsableDetalle?.TipoUsuario === 'SecretariaGrupo') return false;
              if (esIdentificadorSecretaria(num)) return false;
              return true;
            });
            if (registroCreador?.Numero_Personal) {
              registradoPorNumeroPersonal = String(registroCreador.Numero_Personal).trim();
              guardarCreadorTrabajo(trabajo.Id_TrabajoR, registradoPorNumeroPersonal);
            }
          } catch {}
        }

        if (!registradoPorNumeroPersonal) {
          const director = academicos.find((p: any) => {
            const rol = (
              p.RolDeParticipacion?.NombreRol ||
              p.Rol_de_participacion?.NombreRol ||
              ''
            )
              .toLowerCase()
              .trim();
            return rol === 'director' || Number(p.Id_rol) === 1;
          });
          const numDir = director?.Academico?.Numero_Personal ?? director?.Numero_Personal;
          if (numDir) {
            registradoPorNumeroPersonal = String(numDir).trim();
          }
        }

        if (mensajeRechazo) {
          mensajeRechazo = {
            ...mensajeRechazo,
            origenRechazo: 'secretaria_grupo',
            registradoPorNumeroPersonal,
          };
        }
      } else if (estado === 'En recepción') {
        if (!mensajeRechazo) {
          try {
            const resMsg = await trabajoService.obtenerMensajeRechazo(trabajo.Id_TrabajoR);
            if (resMsg && resMsg.tieneMensajeActivo && resMsg.mensajeRechazo) {
              mensajeRechazo = resMsg.mensajeRechazo;
            }
          } catch {}
        }

        if (!mensajeRechazo) {
          const rechazosRecepcion = leerRechazosEnRecepcion();
          const guardado = rechazosRecepcion[String(trabajo.Id_TrabajoR)];
          if (guardado) {
            mensajeRechazo = {
              ...guardado,
              origenRechazo: 'secretaria_facultad',
            };
          }
        } else {
          mensajeRechazo = {
            ...mensajeRechazo,
            origenRechazo: 'secretaria_facultad',
          };
        }
      } else if (
        estado === 'Pendiente de validación' ||
        estado === 'Validado' ||
        estado === 'Finalizado'
      ) {
        limpiarRechazoEnRecepcion(trabajo.Id_TrabajoR);
        mensajeRechazo = null;
      }

      return {
        ...trabajo,
        academicos,
        estudiantes,
        participantesExternos,
        checklistCompleto,
        registradoPorNumeroPersonal,
        mensajeRechazo,
      };
    } catch {
      return {
        ...trabajo,
        academicos: trabajo.academicos || trabajo.ParticipantesTrabajos || [],
        estudiantes: trabajo.estudiantes || trabajo.EstudianteTrabajos || [],
        participantesExternos:
          trabajo.participantesExternos || trabajo.ParticipantesExternosTrabajos || [],
        checklistCompleto: false,
      };
    }
  });
}

export const trabajoService = {
  /**
   * Obtiene los participantes (profesores y estudiantes) asignados a un trabajo específico
   */
  async getParticipantesByTrabajo(idTrabajo: number): Promise<ParticipantesTrabajoResponse> {
    try {
      const response = await apiClient.get<ParticipantesTrabajoResponse>(`/participantes/trabajo/${idTrabajo}`);
      return {
        Id_TrabajoR: idTrabajo,
        academicos: response.data?.academicos || [],
        estudiantes: response.data?.estudiantes || [],
        participantesExternos: response.data?.participantesExternos || [],
      };
    } catch {
      return { Id_TrabajoR: idTrabajo, academicos: [], estudiantes: [], participantesExternos: [] };
    }
  },

  /**
   * Obtiene la lista de trabajos recepcionales integrando sus profesores y estudiantes desde la API.
   * Soporta respuestas planas o paginadas { trabajos, pagination }.
   */
  async getTrabajos(filtros?: {
    Id_Carrera?: number;
    Id_Estado?: number;
    Id_Periodo?: number;
    Id_Curso?: number;
    Modalidad?: string;
    numeroPersonal?: string | number;
    Numero_Personal?: string | number;
    page?: number;
    limit?: number;
  }): Promise<TrabajoRecepcional[]> {
    const params: Record<string, any> = { ...filtros };
    if (filtros?.numeroPersonal && !params.Numero_Personal) {
      params.Numero_Personal = filtros.numeroPersonal;
    }
    const response = await apiClient.get<TrabajoRecepcional[] | TrabajosPaginadosResponse>('/trabajos', {
      params,
    });
    const listaTrabajos = Array.isArray(response.data)
      ? response.data
      : response.data?.trabajos || [];

    return enrichTrabajos(listaTrabajos);
  },

  /**
   * Obtiene trabajos recepcionales con paginación explícita (?page=&limit=) para tablas en TanStack Query (RNF-06).
   */
  async getTrabajosPaginados(filtros?: {
    page?: number;
    limit?: number;
    Id_Carrera?: number;
    Id_Estado?: number;
    Id_Periodo?: number;
    Id_Curso?: number;
    Modalidad?: string;
    numeroPersonal?: string | number;
    Numero_Personal?: string | number;
  }): Promise<TrabajosPaginadosResponse> {
    const page = Math.max(1, Number(filtros?.page ?? 1));
    const limit = Math.min(500, Math.max(1, Number(filtros?.limit ?? 50)));
    const params: Record<string, any> = { ...filtros, page, limit };
    if (filtros?.numeroPersonal && !params.Numero_Personal) {
      params.Numero_Personal = filtros.numeroPersonal;
    }

    const response = await apiClient.get<TrabajosPaginadosResponse | TrabajoRecepcional[]>('/trabajos', {
      params,
    });

    if (Array.isArray(response.data)) {
      const enriched = await enrichTrabajos(response.data);
      const headerTotal = Number(response.headers?.['x-total-count'] ?? enriched.length);
      const total = !isNaN(headerTotal) && headerTotal >= enriched.length ? headerTotal : enriched.length;
      const pagination: PaginationMeta = {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      };
      return { trabajos: enriched, pagination };
    }

    const rawList = response.data?.trabajos || [];
    const enriched = await enrichTrabajos(rawList);
    const total = Number(response.data?.pagination?.total ?? enriched.length);
    const pagination: PaginationMeta = response.data?.pagination || {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };

    return { trabajos: enriched, pagination };
  },

  /**
   * Obtiene el detalle completo de un trabajo recepcional
   */
  async getTrabajoById(id: number): Promise<TrabajoRecepcional> {
    const response = await apiClient.get<TrabajoRecepcional>(`/trabajos/${id}`);
    const trabajo = response.data;

    if (
      (trabajo.academicos?.length || trabajo.ParticipantesTrabajos?.length) &&
      (trabajo.estudiantes?.length || trabajo.EstudianteTrabajos?.length)
    ) {
      return {
        ...trabajo,
        academicos: trabajo.academicos || trabajo.ParticipantesTrabajos || [],
        estudiantes: trabajo.estudiantes || trabajo.EstudianteTrabajos || [],
        participantesExternos:
          trabajo.participantesExternos || trabajo.ParticipantesExternosTrabajos || [],
      };
    }

    const partData = await trabajoService.getParticipantesByTrabajo(id);
    return {
      ...trabajo,
      academicos: partData.academicos || [],
      estudiantes: partData.estudiantes || [],
      participantesExternos:
        partData.participantesExternos ||
        trabajo.participantesExternos ||
        trabajo.ParticipantesExternosTrabajos ||
        [],
    };
  },

  /**
   * Crea un nuevo trabajo recepcional en estado Borrador y vincula sus participantes y estudiantes
   */
  async crearTrabajo(payload: GuardarTrabajoPayload): Promise<TrabajoRecepcional> {
    const {
      participantes = [],
      participantesExternos = [],
      matriculasEstudiantes = [],
      ...datosTrabajo
    } = payload;
    const creadorEnSesion = obtenerNumeroPersonalEnSesion();

    const response = await apiClient.post<TrabajoRecepcional>('/trabajos', {
      ...datosTrabajo,
      Numero_Personal: creadorEnSesion ?? undefined,
      Matriculas: matriculasEstudiantes.filter(Boolean),
    });
    const nuevoTrabajo = response.data;
    const idTrabajo = nuevoTrabajo.Id_TrabajoR;
    if (creadorEnSesion) {
      guardarCreadorTrabajo(idTrabajo, creadorEnSesion);
    }

    const academicosTasks = participantes
      .filter((part) => part.Numero_Personal && part.Id_rol)
      .map((part) =>
        apiClient
          .post('/participantes/academico', {
            Id_TrabajoR: idTrabajo,
            Numero_Personal: part.Numero_Personal,
            Id_rol: part.Id_rol,
          })
          .catch((e) => console.error('Error al asignar académico:', e))
      );

    const estudiantesTasks = matriculasEstudiantes
      .filter(Boolean)
      .map((matricula) =>
        apiClient
          .post('/participantes/estudiante', {
            Id_TrabajoR: idTrabajo,
            Matricula: matricula,
          })
          .catch((e) => console.error('Error al asignar estudiante:', e))
      );

    const externosTasks = (participantesExternos || [])
      .filter((ext) => ext.Id_ParticipanteExt && ext.Id_rol)
      .map((ext) =>
        participanteExternoService
          .asignarParticipanteExterno({
            Id_TrabajoR: idTrabajo,
            Id_ParticipanteExt: ext.Id_ParticipanteExt,
            Id_rol: ext.Id_rol,
            Numero_Personal: creadorEnSesion ?? undefined,
          })
          .catch((e) => console.error('Error al asignar participante externo:', e))
      );

    await Promise.all([...academicosTasks, ...estudiantesTasks, ...externosTasks]);

    return nuevoTrabajo;
  },

  /**
   * Actualiza la información de un trabajo recepcional y sincroniza participantes y estudiantes
   */
  async actualizarTrabajo(
    id: number,
    payload: GuardarTrabajoPayload
  ): Promise<TrabajoRecepcional> {
    const {
      participantes = [],
      participantesExternos = [],
      matriculasEstudiantes = [],
      ...datosTrabajo
    } = payload;
    const creadorEnSesion = obtenerNumeroPersonalEnSesion();

    const response = await apiClient.put<{ mensaje: string; trabajo: TrabajoRecepcional }>(
      `/trabajos/${id}`,
      datosTrabajo
    );

    const actuales = await trabajoService.getParticipantesByTrabajo(id);

    const deleteAcademicos = (actuales.academicos || [])
      .filter((p) => p.Id_Participacion)
      .map((p) => apiClient.delete(`/participantes/academico/${p.Id_Participacion}`).catch(() => {}));

    const deleteEstudiantes = (actuales.estudiantes || [])
      .filter((est) => est.Id_EstudianteTrabajo)
      .map((est) => apiClient.delete(`/participantes/estudiante/${est.Id_EstudianteTrabajo}`).catch(() => {}));

    const deleteExternos = (actuales.participantesExternos || [])
      .map((ext) => {
        if (ext.Id_ParticipanteExtTrabajo) {
          return participanteExternoService
            .removerParticipanteExterno(ext.Id_ParticipanteExtTrabajo, creadorEnSesion ?? undefined)
            .catch(() => {});
        }
        if (ext.Id_ParticipanteExt) {
          return participanteExternoService
            .desvincularPorTrabajoYParticipante(id, ext.Id_ParticipanteExt, creadorEnSesion ?? undefined)
            .catch(() => {});
        }
        return Promise.resolve();
      });

    await Promise.all([...deleteAcademicos, ...deleteEstudiantes, ...deleteExternos]);

    const postAcademicos = participantes
      .filter((part) => part.Numero_Personal && part.Id_rol)
      .map((part) =>
        apiClient
          .post('/participantes/academico', {
            Id_TrabajoR: id,
            Numero_Personal: part.Numero_Personal,
            Id_rol: part.Id_rol,
          })
          .catch((e) => console.error('Error al reasignar académico:', e))
      );

    const postEstudiantes = matriculasEstudiantes
      .filter(Boolean)
      .map((matricula) =>
        apiClient
          .post('/participantes/estudiante', {
            Id_TrabajoR: id,
            Matricula: matricula,
          })
          .catch((e) => console.error('Error al reasignar estudiante:', e))
      );

    const postExternos = (participantesExternos || [])
      .filter((ext) => ext.Id_ParticipanteExt && ext.Id_rol)
      .map((ext) =>
        participanteExternoService
          .asignarParticipanteExterno({
            Id_TrabajoR: id,
            Id_ParticipanteExt: ext.Id_ParticipanteExt,
            Id_rol: ext.Id_rol,
            Numero_Personal: creadorEnSesion ?? undefined,
          })
          .catch((e) => console.error('Error al reasignar participante externo:', e))
      );

    await Promise.all([...postAcademicos, ...postEstudiantes, ...postExternos]);

    return response.data.trabajo;
  },

  /**
   * Envía un trabajo en borrador a validación (CU-02) -> cambia a 'Registrado'
   */
  async enviarAValidacion(id: number): Promise<TrabajoRecepcional> {
    const response = await apiClient.post<TrabajoRecepcional>(`/trabajos/${id}/enviar`);
    return response.data;
  },

  /**
   * Elimina un registro de trabajo recepcional en estado Borrador (FA-03)
   */
  async eliminarTrabajo(id: number): Promise<{ mensaje: string }> {
    const response = await apiClient.delete<{ mensaje: string }>(`/trabajos/${id}`);
    return response.data;
  },

  /**
   * Valida y aprueba un trabajo recepcional en estado Registrado (CU-03) -> cambia a 'Aprobado'
   */
  async validarTrabajo(id: number): Promise<TrabajoRecepcional> {
    const response = await apiClient.post<{ mensaje: string; trabajo: TrabajoRecepcional }>(
      `/trabajos/${id}/validar`
    );
    return response.data.trabajo;
  },

  /**
   * Actualiza explícitamente el estado de un trabajo recepcional
   * PATCH /api/trabajos/:id/estado
   */
  async cambiarEstado(
    id: number,
    nuevoEstado: string,
    numeroPersonal?: string | number | null
  ): Promise<TrabajoRecepcional> {
    const response = await apiClient.patch<{ mensaje: string; trabajo: TrabajoRecepcional }>(
      `/trabajos/${id}/estado`,
      {
        nuevoEstado,
        Numero_Personal: numeroPersonal ?? undefined,
      }
    );
    return response.data.trabajo;
  },

  /**
   * Rechaza un trabajo recepcional:
   * - Si se rechaza desde 'Pendiente de validación' (por Secretaría de la Facultad):
   *   regresa a 'En recepción' (Secretaría de Grupo) con observaciones.
   * - Si se rechaza desde 'En recepción' (por Secretaría de Grupo):
   *   regresa a 'Borrador' (Profesor / Coordinador) con observaciones.
   */
  async rechazarTrabajo(
    id: number,
    motivo: string,
    estadoOrigen?: string,
    numeroPersonal?: string | number | null
  ): Promise<{
    mensaje: string;
    motivo: string;
    notificacion?: NotificacionRechazo;
    trabajo: TrabajoRecepcional;
  }> {
    const origenNorm = normalizeEstadoNombre(estadoOrigen);

    const response = await apiClient.post<{
      mensaje: string;
      motivo: string;
      notificacion?: NotificacionRechazo;
      trabajo: TrabajoRecepcional;
    }>(`/trabajos/${id}/rechazar`, {
      motivo: motivo.trim(),
      Numero_Personal: numeroPersonal ?? undefined,
    });

    if (origenNorm === 'Pendiente de validación') {
      const estadoResp = normalizeEstadoNombre(
        response.data.trabajo?.EstadoListum?.EstadoNombre ||
          response.data.trabajo?.EstadoLista?.EstadoNombre
      );
      const trabajoEnRecepcion =
        estadoResp === 'En recepción'
          ? response.data.trabajo
          : await trabajoService.cambiarEstado(id, 'En recepción', numeroPersonal);
      const notif: NotificacionRechazo = {
        ...(response.data.notificacion || {
          IdMensaje: Date.now(),
          Mensaje: motivo.trim(),
          Fecha: new Date().toISOString(),
          Id_TrabajoER: id,
        }),
        origenRechazo: 'secretaria_facultad',
      };
      guardarRechazoEnRecepcion(id, notif);
      return {
        ...response.data,
        mensaje:
          response.data.mensaje ||
          'Trabajo recepcional devuelto a la Secretaría de Grupo con observaciones',
        notificacion: notif,
        trabajo: {
          ...trabajoEnRecepcion,
          mensajeRechazo: notif,
        },
      };
    }

    limpiarRechazoEnRecepcion(id);
    return response.data;
  },

  /**
   * Obtiene el mensaje de rechazo más actual para un trabajo recepcional (solo activo si está en Borrador)
   */
  async obtenerMensajeRechazo(
    id: number
  ): Promise<MensajeRechazoResponse> {
    const response = await apiClient.get<MensajeRechazoResponse>(`/trabajos/${id}/mensaje`);
    return response.data;
  },

  /**
   * Finaliza un trabajo recepcional en estado Generado asignando Tomo, Numero_Folio, Folio y Resultado
   * -> cambia a 'Finalizado' (Id_Estado = 5)
   */
  async finalizarTrabajo(
    id: number,
    payload: FinalizarTrabajoPayload
  ): Promise<{ mensaje: string; trabajo: TrabajoRecepcional }> {
    const numPersonalStr =
      payload.Numero_Personal !== undefined && payload.Numero_Personal !== null
        ? String(payload.Numero_Personal)
        : undefined;

    const folioNum =
      typeof payload.Numero_Folio === 'number'
        ? payload.Numero_Folio
        : typeof payload.Folio === 'number'
        ? payload.Folio
        : !isNaN(parseInt(String(payload.Numero_Folio ?? payload.Folio), 10))
        ? parseInt(String(payload.Numero_Folio ?? payload.Folio), 10)
        : null;

    const response = await apiClient.post<{ mensaje: string; trabajo: TrabajoRecepcional }>(
      `/trabajos/${id}/finalizar`,
      {
        Tomo: payload.Tomo,
        Numero_Folio: folioNum,
        Folio: folioNum,
        Resultado: payload.Resultado,
        Numero_Personal: numPersonalStr,
      },
      {
        headers: numPersonalStr ? { 'x-numero-personal': numPersonalStr } : {},
      }
    );
    return response.data;
  },

  /**
   * Consulta el último folio guardado en el libro de actas y la sugerencia de siguiente Tomo y Folio
   * GET /api/trabajos/ultimo-folio?Id_Carrera=...&Tomo=...
   */
  async getUltimoFolio(
    idCarrera?: number,
    tomo?: number
  ): Promise<UltimoFolioResponse> {
    const params: Record<string, any> = {};
    if (idCarrera !== undefined && idCarrera !== null) params.Id_Carrera = idCarrera;
    if (tomo !== undefined && tomo !== null) params.Tomo = tomo;
    const response = await apiClient.get<UltimoFolioResponse>('/trabajos/ultimo-folio', {
      params,
    });
    return response.data;
  },

  /**
   * Verifica en tiempo real si un Tomo y Folio ya está ocupado en la carrera
   * GET /api/trabajos/verificar-folio?Tomo=...&Folio=...&Id_Carrera=...&Id_TrabajoR=...
   */
  async verificarFolio(params: {
    tomo: number;
    folio: number;
    idCarrera?: number;
    idTrabajoR?: number;
  }): Promise<VerificarFolioResponse> {
    const response = await apiClient.get<VerificarFolioResponse>('/trabajos/verificar-folio', {
      params: {
        Tomo: params.tomo,
        Folio: params.folio,
        Id_Carrera: params.idCarrera,
        Id_TrabajoR: params.idTrabajoR,
      },
    });
    return response.data;
  },

  /**
   * Sugiere el siguiente folio disponible para una carrera (y tomo opcional)
   * GET /api/trabajos/siguiente-folio?Id_Carrera=...&Tomo=...
   */
  async getSiguienteFolio(
    idCarrera: number,
    tomo?: number
  ): Promise<SugerenciaFolioResponse> {
    const params: Record<string, any> = { Id_Carrera: idCarrera };
    if (tomo !== undefined && tomo !== null) {
      params.Tomo = tomo;
    }
    const response = await apiClient.get<SugerenciaFolioResponse>('/trabajos/siguiente-folio', {
      params,
    });
    return response.data;
  },

  /**
   * Consulta el estado de ocupación de un tomo específico de una carrera
   * GET /api/trabajos/tomo-estado?Id_Carrera=...&Tomo=...
   */
  async getEstadoTomo(
    idCarrera: number,
    tomo: number
  ): Promise<EstadoTomoResponse> {
    const response = await apiClient.get<EstadoTomoResponse>('/trabajos/tomo-estado', {
      params: { Id_Carrera: idCarrera, Tomo: tomo },
    });
    return response.data;
  },

  /**
   * Lista todos los tomos registrados para una carrera con sus totales
   * GET /api/trabajos/tomos?Id_Carrera=...
   */
  async getTomosPorCarrera(idCarrera: number): Promise<ResumenTomo[]> {
    const response = await apiClient.get<ResumenTomo[]>('/trabajos/tomos', {
      params: { Id_Carrera: idCarrera },
    });
    return response.data;
  },

  /**
   * Consulta la disponibilidad de lugares y si la carrera está libre para una fecha y horario propuesto
   * GET /api/trabajos/agenda/disponibilidad
   */
  async consultarDisponibilidad(params: {
    Fecha?: string;
    Hora_inicio?: string;
    Hora_fin?: string;
    Fecha_defensa?: string;
    Fecha_fin_defensa?: string;
    Id_Carrera?: number;
    Id_TrabajoR?: number;
  }): Promise<DisponibilidadAgendaResponse> {
    const response = await apiClient.get<DisponibilidadAgendaResponse>(
      '/trabajos/agenda/disponibilidad',
      { params }
    );
    return response.data;
  },

  /**
   * Programa o reprograma la fecha, horas de inicio y fin, y el lugar de la defensa
   * POST /api/trabajos/:id/programar-defensa
   */
  async programarDefensa(
    id: number,
    payload: {
      Fecha?: string;
      Hora_inicio?: string;
      Hora_fin?: string;
      Fecha_defensa?: string;
      Fecha_fin_defensa?: string;
      Id_Lugar?: number;
      Id_Carrera?: number;
      Numero_Personal?: string | number;
    }
  ): Promise<{ mensaje: string; trabajo: TrabajoRecepcional }> {
    const response = await apiClient.post<{ mensaje: string; trabajo: TrabajoRecepcional }>(
      `/trabajos/${id}/programar-defensa`,
      payload
    );
    return response.data;
  },

  /**
   * Asigna o remueve el Tomo y Folio de un trabajo recepcional (Numero_Folio = 0 -> 'Pendiente')
   * PATCH /api/trabajos/:id/folio
   */
  async asignarFolio(
    id: number,
    payload: {
      Tomo?: number | null;
      Numero_Folio?: number | null;
      Folio?: number | null;
      Numero_Personal?: string | number | null;
    }
  ): Promise<{ mensaje: string; trabajo: TrabajoRecepcional }> {
    const numPersonalStr =
      payload.Numero_Personal !== undefined && payload.Numero_Personal !== null
        ? String(payload.Numero_Personal)
        : undefined;

    const folioNum =
      typeof payload.Folio === 'number'
        ? payload.Folio
        : typeof payload.Numero_Folio === 'number'
        ? payload.Numero_Folio
        : !isNaN(parseInt(String(payload.Folio ?? payload.Numero_Folio), 10))
        ? parseInt(String(payload.Folio ?? payload.Numero_Folio), 10)
        : 0;

    const response = await apiClient.patch<{ mensaje: string; trabajo: TrabajoRecepcional }>(
      `/trabajos/${id}/folio`,
      {
        Tomo: payload.Tomo,
        Numero_Folio: folioNum,
        Folio: folioNum,
        Numero_Personal: numPersonalStr,
      },
      {
        headers: numPersonalStr ? { 'x-numero-personal': numPersonalStr } : {},
      }
    );
    return response.data;
  },

  /**
   * Consulta el historial cronológico de cambios de estado del trabajo recepcional (trazabilidad)
   * GET /api/trabajos/:id/historial-estados
   */
  async getHistorialEstados(id: number): Promise<HistorialEstado[]> {
    const response = await apiClient.get<HistorialEstado[]>(`/trabajos/${id}/historial-estados`);
    return response.data;
  },

  /**
   * Consulta la bitácora de auditoría con paginación opcional (?page=&limit=) y responsableDetalle unificado.
   * GET /api/bitacora
   */
  async getBitacora(params?: {
    page?: number;
    limit?: number;
    Id_TrabajoR?: number;
    Numero_Personal?: string | number;
  }): Promise<BitacoraPaginadaResponse> {
    const page = Math.max(1, Number(params?.page ?? 1));
    const limit = Math.min(500, Math.max(1, Number(params?.limit ?? 50)));
    const response = await apiClient.get<BitacoraPaginadaResponse | BitacoraRegistro[]>(
      '/bitacora',
      {
        params: {
          ...params,
          page,
          limit,
        },
      }
    );

    if (Array.isArray(response.data)) {
      const registros = response.data;
      const headerTotal = Number(response.headers?.['x-total-count'] ?? registros.length);
      const total = !isNaN(headerTotal) && headerTotal >= registros.length ? headerTotal : registros.length;
      return {
        registros,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    }

    const registros = response.data?.registros || [];
    const total = Number(response.data?.pagination?.total ?? registros.length);
    return {
      registros,
      pagination: response.data?.pagination || {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  /**
   * Consulta el endpoint optimizado de estadísticas agregadas calculadas por SQL en el backend (RNF-06).
   * GET /api/trabajos/reportes/estadisticas
   */
  async getEstadisticasReportes(filtros?: {
    Id_Carrera?: number;
    Id_Estado?: number;
    Id_Curso?: number;
    Id_Periodo?: number;
  }): Promise<EstadisticasReportesResponse> {
    const response = await apiClient.get<EstadisticasReportesResponse>(
      '/trabajos/reportes/estadisticas',
      { params: filtros }
    );
    return response.data;
  },
};
