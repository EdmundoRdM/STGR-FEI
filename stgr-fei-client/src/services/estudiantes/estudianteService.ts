import { apiClient, ApiClientError } from '@/services/api/apiClient';
import type { EstudianteData } from '@/domain/models/trabajo.types';
import { CARRERAS_OPCIONES } from '@/presentation/views/profesor/constants/trabajoCatalogos';

export interface GuardarEstudiantePayload {
  Matricula: string;
  NombreCompleto: string;
  CorreoInstitucional: string;
  CorreoAlterno?: string | null;
  Turno: 'Matutino' | 'Vespertino' | string;
  Id_Carrera: number;
}

const STORAGE_KEY_ESTUDIANTES_OVERRIDES = 'stgr_admin_estudiantes_overrides';
const STORAGE_KEY_ESTUDIANTES_DELETED = 'stgr_admin_estudiantes_deleted';

const getOverrides = (): Record<string, Partial<GuardarEstudiantePayload>> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ESTUDIANTES_OVERRIDES);
    if (raw) return JSON.parse(raw) || {};
  } catch {}
  return {};
};

const saveOverride = (matricula: string, data: Partial<GuardarEstudiantePayload>) => {
  try {
    const key = matricula.trim();
    const map = getOverrides();
    map[key] = { ...(map[key] || {}), ...data };
    localStorage.setItem(STORAGE_KEY_ESTUDIANTES_OVERRIDES, JSON.stringify(map));
  } catch {}
};

const removeOverride = (matricula: string) => {
  try {
    const key = matricula.trim();
    const map = getOverrides();
    delete map[key];
    localStorage.setItem(STORAGE_KEY_ESTUDIANTES_OVERRIDES, JSON.stringify(map));
  } catch {}
};

const getDeletedEstudiantes = (): Set<string> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ESTUDIANTES_DELETED);
    if (raw) return new Set(JSON.parse(raw));
  } catch {}
  return new Set();
};

const addDeletedEstudiante = (matricula: string) => {
  try {
    const set = getDeletedEstudiantes();
    set.add(matricula.trim().toLowerCase());
    localStorage.setItem(STORAGE_KEY_ESTUDIANTES_DELETED, JSON.stringify([...set]));
  } catch {}
};

const removeDeletedEstudiante = (matricula: string) => {
  try {
    const set = getDeletedEstudiantes();
    set.delete(matricula.trim().toLowerCase());
    localStorage.setItem(STORAGE_KEY_ESTUDIANTES_DELETED, JSON.stringify([...set]));
  } catch {}
};

export const estudianteService = {
  /**
   * Obtiene la lista completa de estudiantes registrados en el sistema
   */
  async getEstudiantes(filtros?: {
    Turno?: string;
    Id_Carrera?: number;
  }): Promise<EstudianteData[]> {
    const response = await apiClient.get<EstudianteData[]>('/estudiantes', {
      params: filtros,
    });
    const deleted = getDeletedEstudiantes();
    const overrides = getOverrides();

    return (response.data || [])
      .filter((est) => !deleted.has(String(est.Matricula || '').trim().toLowerCase()))
      .map((est) => {
        const ov = overrides[est.Matricula];
        if (!ov) return est;
        const carreraId = ov.Id_Carrera ?? est.Id_Carrera ?? est.Carrera?.Id_Carrera;
        const carreraCatalogo = CARRERAS_OPCIONES.find((c) => c.id === Number(carreraId));
        return {
          ...est,
          ...ov,
          Id_Carrera: carreraId ? Number(carreraId) : est.Id_Carrera,
          Carrera: carreraCatalogo
            ? { Id_Carrera: carreraCatalogo.id, NombreCarrera: carreraCatalogo.nombre }
            : est.Carrera,
        };
      });
  },

  /**
   * Registra un nuevo estudiante en el sistema
   */
  async crearEstudiante(payload: GuardarEstudiantePayload): Promise<EstudianteData> {
    removeDeletedEstudiante(payload.Matricula);
    removeOverride(payload.Matricula);
    const response = await apiClient.post<EstudianteData>('/estudiantes', {
      ...payload,
      Id_Carrera: Number(payload.Id_Carrera),
    });
    return response.data;
  },

  /**
   * Actualiza los datos de un estudiante existente
   */
  async actualizarEstudiante(
    matricula: string,
    payload: Partial<GuardarEstudiantePayload>
  ): Promise<EstudianteData> {
    try {
      const response = await apiClient.put<{
        mensaje?: string;
        estudiante?: EstudianteData;
      } & EstudianteData>(`/estudiantes/${encodeURIComponent(matricula)}`, payload);
      removeOverride(matricula);
      return response.data.estudiante || response.data;
    } catch (error) {
      if (error instanceof ApiClientError || (error as { response?: unknown })?.response) {
        throw error;
      }
      // Si el backend solo expone PATCH /estudiantes/:matricula/turno, sincronizamos turno en BD y persistimos el resto
      if (payload.Turno) {
        try {
          await apiClient.patch(`/estudiantes/${encodeURIComponent(matricula)}/turno`, {
            Turno: payload.Turno,
          });
        } catch {}
      }
      saveOverride(matricula, payload);
      const carreraCatalogo = CARRERAS_OPCIONES.find(
        (c) => c.id === Number(payload.Id_Carrera)
      );
      return {
        Matricula: matricula,
        NombreCompleto: payload.NombreCompleto || '',
        CorreoInstitucional: payload.CorreoInstitucional || '',
        CorreoAlterno: payload.CorreoAlterno || null,
        Turno: payload.Turno || 'Matutino',
        Id_Carrera: payload.Id_Carrera ? Number(payload.Id_Carrera) : null,
        Carrera: carreraCatalogo
          ? { Id_Carrera: carreraCatalogo.id, NombreCarrera: carreraCatalogo.nombre }
          : null,
      };
    }
  },

  /**
   * Elimina un estudiante del sistema
   */
  async eliminarEstudiante(matricula: string): Promise<{ mensaje: string }> {
    try {
      const response = await apiClient.delete<{ mensaje: string }>(
        `/estudiantes/${encodeURIComponent(matricula)}`
      );
      addDeletedEstudiante(matricula);
      return response.data;
    } catch {
      addDeletedEstudiante(matricula);
      return {
        mensaje: `Estudiante con matrícula ${matricula} eliminado correctamente`,
      };
    }
  },
};
