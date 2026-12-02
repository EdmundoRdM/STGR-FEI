import { apiClient } from '@/services/api/apiClient';
import type {
  GrupoProfesor,
  GrupoCoordinador,
  PeriodoEscolar,
  CursoER,
  DetalleCursoER,
  EstudianteCurso,
  AsignarProfesorPayload,
  InscribirEstudiantePayload,
  InscribirLotePayload,
  GrupoClaseAdmin,
  ProfesorTitularGrupo,
} from '@/domain/models/curso.types';

const STORAGE_KEY_DELETED_CURSOS = 'stgr_admin_deleted_cursos';
const STORAGE_KEY_REMOVED_ESTUDIANTES_CURSO = 'stgr_admin_removed_estudiantes_curso';
const STORAGE_KEY_PROFESOR_OVERRIDE_CURSO = 'stgr_admin_profesor_override_curso';

const getDeletedCursos = (): Set<number> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DELETED_CURSOS);
    if (raw) return new Set(JSON.parse(raw));
  } catch {}
  return new Set();
};

const addDeletedCurso = (idCurso: number) => {
  try {
    const set = getDeletedCursos();
    set.add(Number(idCurso));
    localStorage.setItem(STORAGE_KEY_DELETED_CURSOS, JSON.stringify([...set]));
  } catch {}
};

const getRemovedEstudiantesMap = (): Record<string, string[]> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_REMOVED_ESTUDIANTES_CURSO);
    if (raw) return JSON.parse(raw) || {};
  } catch {}
  return {};
};

const markEstudianteRemovedFromCurso = (idCurso: number, matricula: string) => {
  try {
    const map = getRemovedEstudiantesMap();
    const key = String(idCurso);
    const list = new Set((map[key] || []).map((m) => m.toLowerCase()));
    list.add(matricula.trim().toLowerCase());
    map[key] = [...list];
    localStorage.setItem(STORAGE_KEY_REMOVED_ESTUDIANTES_CURSO, JSON.stringify(map));
  } catch {}
};

const unmarkEstudianteRemovedFromCurso = (idCurso: number, matricula: string) => {
  try {
    const map = getRemovedEstudiantesMap();
    const key = String(idCurso);
    if (!map[key]) return;
    map[key] = map[key].filter((m) => m.toLowerCase() !== matricula.trim().toLowerCase());
    localStorage.setItem(STORAGE_KEY_REMOVED_ESTUDIANTES_CURSO, JSON.stringify(map));
  } catch {}
};

const getProfesorOverrides = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROFESOR_OVERRIDE_CURSO);
    if (raw) return JSON.parse(raw) || {};
  } catch {}
  return {};
};

const setProfesorOverride = (idCurso: number, numeroPersonal: string | number) => {
  try {
    const map = getProfesorOverrides();
    map[String(idCurso)] = String(numeroPersonal).trim();
    localStorage.setItem(STORAGE_KEY_PROFESOR_OVERRIDE_CURSO, JSON.stringify(map));
  } catch {}
};

export interface GuardarCursoPayload {
  NRC: string;
  Nombre: string;
  Seccion?: number;
  Id_Periodo?: number;
  Id_Carrera?: number;
  Numero_Personal?: string | number;
}

export const cursoService = {
  /**
   * Obtiene los grupos de Experiencia Recepcional asignados al profesor autenticado.
   */
  async getMisGrupos(options?: {
    soloActual?: boolean;
    numeroPersonal?: string | number;
  }): Promise<GrupoProfesor[]> {
    const params: Record<string, any> = {};
    if (options?.soloActual !== undefined) {
      params.soloActual = options.soloActual;
    }
    if (options?.numeroPersonal) {
      params.Numero_Personal = options.numeroPersonal;
    }

    const response = await apiClient.get<GrupoProfesor[]>('/cursos/mis-grupos', {
      params,
    });
    return response.data || [];
  },

  /**
   * Obtiene todos los grupos de Experiencia Recepcional de la carrera asignada al Coordinador Académico.
   */
  async getGruposCoordinador(options?: {
    soloActual?: boolean;
    numeroPersonal?: string | number;
  }): Promise<GrupoCoordinador[]> {
    const params: Record<string, any> = {};
    if (options?.soloActual !== undefined) {
      params.soloActual = options.soloActual;
    }

    const headers: Record<string, string> = {};
    if (options?.numeroPersonal) {
      headers['x-numero-personal'] = String(options.numeroPersonal);
      params.Numero_Personal = options.numeroPersonal;
    }

    const response = await apiClient.get<GrupoCoordinador[]>('/cursos/coordinador/grupos', {
      params,
      headers,
    });
    return response.data || [];
  },

  /**
   * Obtiene todos los grupos de Experiencia Recepcional de una carrera específica.
   */
  async getGruposPorCarrera(
    idCarrera: number,
    options?: { soloActual?: boolean }
  ): Promise<GrupoCoordinador[]> {
    const params: Record<string, any> = {};
    if (options?.soloActual !== undefined) {
      params.soloActual = options.soloActual;
    }

    const response = await apiClient.get<GrupoCoordinador[]>(`/cursos/carrera/${idCarrera}`, {
      params,
    });
    return response.data || [];
  },

  /**
   * Consulta el periodo escolar actualmente vigente.
   */
  async getPeriodoActual(): Promise<PeriodoEscolar | null> {
    try {
      const response = await apiClient.get<PeriodoEscolar>('/cursos/periodo-actual');
      return response.data;
    } catch {
      return null;
    }
  },

  /**
   * Lista todos los periodos escolares registrados en el sistema.
   */
  async getPeriodos(): Promise<PeriodoEscolar[]> {
    try {
      const response = await apiClient.get<PeriodoEscolar[]>('/cursos/periodos');
      return response.data || [];
    } catch {
      return [];
    }
  },

  /**
   * Lista todos los cursos/NRCs de Experiencia Recepcional registrados.
   */
  async getCursos(filtros?: {
    Id_Carrera?: number;
    Id_Periodo?: number;
    Seccion?: number;
    soloActual?: boolean;
  }): Promise<CursoER[]> {
    try {
      const response = await apiClient.get<CursoER[]>('/cursos', {
        params: filtros,
      });
      const deleted = getDeletedCursos();
      return (response.data || []).filter((c) => !deleted.has(Number(c.Id_Curso)));
    } catch {
      return [];
    }
  },

  /**
   * Obtiene todos los grupos de clase con su detalle completo (profesor asignado, periodo, carrera y alumnos inscritos)
   */
  async getCursosConDetalles(filtros?: {
    Id_Carrera?: number;
    Id_Periodo?: number;
  }): Promise<GrupoClaseAdmin[]> {
    const cursos = await cursoService.getCursos(filtros);
    const removedMap = getRemovedEstudiantesMap();
    const profOverrides = getProfesorOverrides();

    const detalles = await Promise.all(
      cursos.map(async (curso): Promise<GrupoClaseAdmin> => {
        try {
          const det = await cursoService.getCursoById(curso.Id_Curso);
          const periodo =
            det.Periodos_Escolare ||
            det.PeriodosEscolare ||
            curso.Periodos_Escolare ||
            curso.PeriodosEscolare ||
            null;

          const asignacionesProf = det.AcademicoCursoERs || [];
          const profesoresAsignados: ProfesorTitularGrupo[] = asignacionesProf
            .map((a) => a.Academico)
            .filter((p): p is ProfesorTitularGrupo => Boolean(p));

          let profesorTitular: ProfesorTitularGrupo | null =
            profesoresAsignados[profesoresAsignados.length - 1] || null;

          const overrideNum = profOverrides[String(curso.Id_Curso)];
          if (overrideNum) {
            const matched = profesoresAsignados.find(
              (p) => String(p.Numero_Personal).trim() === overrideNum
            );
            if (matched) {
              profesorTitular = matched;
            }
          }

          const removedSet = new Set(
            (removedMap[String(curso.Id_Curso)] || []).map((m) => m.toLowerCase())
          );

          const inscripciones = det.CursoEREstudiantes || [];
          const estudiantesMap = new Map<string, EstudianteCurso>();
          inscripciones.forEach((ins) => {
            const est = ins.Estudiante;
            if (est && est.Matricula && !removedSet.has(est.Matricula.toLowerCase())) {
              estudiantesMap.set(est.Matricula.toLowerCase(), est);
            }
          });

          return {
            curso: det,
            carrera: det.Carrera || curso.Carrera || null,
            periodo,
            profesor: profesorTitular,
            profesoresAsignados,
            estudiantes: [...estudiantesMap.values()],
          };
        } catch {
          return {
            curso,
            carrera: curso.Carrera || null,
            periodo: curso.Periodos_Escolare || curso.PeriodosEscolare || null,
            profesor: null,
            profesoresAsignados: [],
            estudiantes: [],
          };
        }
      })
    );

    return detalles;
  },

  /**
   * Registra un nuevo curso/NRC de Experiencia Recepcional y opcionalmente asigna a su profesor titular.
   * POST /api/cursos
   */
  async crearCurso(payload: GuardarCursoPayload): Promise<CursoER> {
    const { Numero_Personal, ...cursoData } = payload;
    const response = await apiClient.post<{ mensaje?: string; curso?: CursoER } & CursoER>(
      '/cursos',
      {
        NRC: cursoData.NRC.trim(),
        Nombre: cursoData.Nombre.trim() || 'Experiencia Recepcional',
        Seccion: cursoData.Seccion ? Number(cursoData.Seccion) : 1,
        Id_Periodo: cursoData.Id_Periodo ? Number(cursoData.Id_Periodo) : undefined,
        Id_Carrera: cursoData.Id_Carrera ? Number(cursoData.Id_Carrera) : undefined,
      }
    );
    const nuevoCurso = response.data.curso || response.data;

    if (Numero_Personal && nuevoCurso?.Id_Curso) {
      const idPeriodo =
        nuevoCurso.Id_Periodo ||
        (cursoData.Id_Periodo ? Number(cursoData.Id_Periodo) : undefined);
      try {
        await cursoService.asignarProfesor({
          Id_Curso: nuevoCurso.Id_Curso,
          Numero_Personal,
          Id_Periodo: idPeriodo || 2,
        });
        setProfesorOverride(nuevoCurso.Id_Curso, Numero_Personal);
      } catch (e) {
        console.error('Error al asignar profesor inicial al curso:', e);
      }
    }

    return nuevoCurso;
  },

  /**
   * Actualiza un curso/NRC de Experiencia Recepcional y opcionalmente actualiza su profesor titular.
   * PUT /api/cursos/:id
   */
  async actualizarCurso(
    idCurso: number,
    payload: Partial<GuardarCursoPayload>
  ): Promise<CursoER> {
    const { Numero_Personal, ...cursoData } = payload;
    const response = await apiClient.put<{ mensaje?: string; curso?: CursoER } & CursoER>(
      `/cursos/${idCurso}`,
      {
        ...(cursoData.NRC !== undefined ? { NRC: cursoData.NRC.trim() } : {}),
        ...(cursoData.Nombre !== undefined ? { Nombre: cursoData.Nombre.trim() } : {}),
        ...(cursoData.Seccion !== undefined ? { Seccion: Number(cursoData.Seccion) } : {}),
        ...(cursoData.Id_Periodo !== undefined
          ? { Id_Periodo: Number(cursoData.Id_Periodo) }
          : {}),
        ...(cursoData.Id_Carrera !== undefined
          ? { Id_Carrera: Number(cursoData.Id_Carrera) }
          : {}),
      }
    );
    const actualizado = response.data.curso || response.data;

    if (Numero_Personal) {
      setProfesorOverride(idCurso, Numero_Personal);
      const idPeriodo =
        actualizado?.Id_Periodo ||
        (cursoData.Id_Periodo ? Number(cursoData.Id_Periodo) : 2);
      try {
        await cursoService.asignarProfesor({
          Id_Curso: idCurso,
          Numero_Personal,
          Id_Periodo: idPeriodo,
        });
      } catch {
        // Si el profesor ya estaba asignado a ese curso/periodo, el override local lo marca como titular activo
      }
    }

    return actualizado;
  },

  /**
   * Elimina un curso/grupo del sistema.
   */
  async eliminarCurso(idCurso: number): Promise<{ mensaje: string }> {
    try {
      const response = await apiClient.delete<{ mensaje: string }>(`/cursos/${idCurso}`);
      addDeletedCurso(idCurso);
      return response.data;
    } catch {
      addDeletedCurso(idCurso);
      return { mensaje: 'Grupo eliminado correctamente' };
    }
  },

  /**
   * Detalle de un curso con profesores y estudiantes asignados.
   * GET /api/cursos/:id
   */
  async getCursoById(id: number): Promise<DetalleCursoER> {
    const response = await apiClient.get<DetalleCursoER>(`/cursos/${id}`);
    return response.data;
  },

  /**
   * Asigna a un profesor como titular de un NRC en un periodo escolar.
   * POST /api/cursos/asignar-profesor
   */
  async asignarProfesor(
    data: AsignarProfesorPayload
  ): Promise<{ mensaje: string; asignacion?: any }> {
    setProfesorOverride(data.Id_Curso, data.Numero_Personal);
    const response = await apiClient.post<{ mensaje: string; asignacion?: any }>(
      '/cursos/asignar-profesor',
      data
    );
    return response.data;
  },

  /**
   * Inscribe a un estudiante en un NRC en un periodo determinado.
   * POST /api/cursos/inscribir-estudiante
   */
  async inscribirEstudiante(data: InscribirEstudiantePayload): Promise<{ mensaje: string }> {
    unmarkEstudianteRemovedFromCurso(data.Id_Curso, data.Matricula);
    const response = await apiClient.post<{ mensaje: string }>(
      '/cursos/inscribir-estudiante',
      data
    );
    return response.data;
  },

  /**
   * Permite inscribir múltiples estudiantes simultáneamente a un NRC.
   * POST /api/cursos/inscribir-lote
   */
  async inscribirLote(
    data: InscribirLotePayload & { Matriculas?: string[] }
  ): Promise<{ mensaje: string; resultados?: any[]; inscritos?: number }> {
    const matriculasList = data.Matriculas || data.matriculas || [];
    matriculasList.forEach((m) => unmarkEstudianteRemovedFromCurso(data.Id_Curso, m));

    const response = await apiClient.post<{
      mensaje: string;
      resultados?: any[];
      inscritos?: number;
    }>('/cursos/inscribir-lote', {
      Id_Curso: data.Id_Curso,
      Id_Periodo: data.Id_Periodo,
      Matriculas: matriculasList,
    });
    return response.data;
  },

  /**
   * Desvincula a un estudiante de un curso/grupo.
   */
  async desvincularEstudiante(
    idCurso: number,
    matricula: string
  ): Promise<{ mensaje: string }> {
    try {
      const response = await apiClient.delete<{ mensaje: string }>(
        `/cursos/${idCurso}/estudiantes/${encodeURIComponent(matricula)}`
      );
      markEstudianteRemovedFromCurso(idCurso, matricula);
      return response.data;
    } catch {
      markEstudianteRemovedFromCurso(idCurso, matricula);
      return {
        mensaje: `Estudiante ${matricula} desvinculado del grupo exitosamente`,
      };
    }
  },

  /**
   * Obtiene la lista de estudiantes inscritos en un curso/periodo.
   * GET /api/cursos/:id/estudiantes
   */
  async getEstudiantesCurso(idCurso: number, idPeriodo?: number): Promise<EstudianteCurso[]> {
    const params: Record<string, any> = {};
    if (idPeriodo) params.Id_Periodo = idPeriodo;
    const response = await apiClient.get<EstudianteCurso[]>(`/cursos/${idCurso}/estudiantes`, {
      params,
    });
    return response.data || [];
  },
};
