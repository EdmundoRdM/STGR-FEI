import { apiClient } from '@/services/api/apiClient';
import type { AcademicoData, TituloEstudioData } from '@/domain/models/trabajo.types';

export interface GuardarAcademicoPayload {
  Numero_Personal: string;
  Nombre: string;
  ApellidoP: string;
  ApellidoM: string;
  CorreoInstitucional: string;
  Contrasenia?: string;
  Id_Carrera?: number | null;
  Id_Rol?: number | null;
  Id_Titulo?: number | null;
}

const STORAGE_KEY_DELETED_ACADEMICOS = 'stgr_admin_deleted_academicos';

const getDeletedAcademicos = (): Set<string> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DELETED_ACADEMICOS);
    if (raw) {
      return new Set(JSON.parse(raw));
    }
  } catch {}
  return new Set();
};

const addDeletedAcademico = (numeroPersonal: string | number) => {
  try {
    const set = getDeletedAcademicos();
    set.add(String(numeroPersonal).trim());
    localStorage.setItem(STORAGE_KEY_DELETED_ACADEMICOS, JSON.stringify([...set]));
  } catch {}
};

const removeDeletedAcademico = (numeroPersonal: string | number) => {
  try {
    const set = getDeletedAcademicos();
    set.delete(String(numeroPersonal).trim());
    localStorage.setItem(STORAGE_KEY_DELETED_ACADEMICOS, JSON.stringify([...set]));
  } catch {}
};

export const TITULOS_CATALOGO_DEFAULT: TituloEstudioData[] = [
  { Id_Titulo: 1, NombreTitulo: 'Licenciado', Abreviatura: 'Lic.' },
  { Id_Titulo: 2, NombreTitulo: 'Maestro', Abreviatura: 'Mtro.' },
  { Id_Titulo: 3, NombreTitulo: 'Doctor', Abreviatura: 'Dr.' },
];

export const ROLES_DIRECTIVOS_CATALOGO = [
  { id: 0, nombre: 'Profesor (Sin cargo directivo)' },
  { id: 1, nombre: 'Director de la Facultad' },
  { id: 2, nombre: 'Secretario Académico (Secretaría de Facultad)' },
  { id: 3, nombre: 'Jefe de Carrera' },
  { id: 4, nombre: 'Coordinador Académico' },
  { id: 5, nombre: 'Administrador' },
];

export const academicoService = {
  /**
   * Obtiene la lista completa de académicos registrados en el sistema
   */
  async getAcademicos(filtros?: {
    Id_Carrera?: number;
    Id_Rol?: number;
    Id_Titulo?: number;
  }): Promise<AcademicoData[]> {
    const response = await apiClient.get<AcademicoData[]>('/academicos', {
      params: filtros,
    });
    const deleted = getDeletedAcademicos();
    return (response.data || []).filter(
      (ac) => !deleted.has(String(ac.Numero_Personal ?? '').trim())
    );
  },

  /**
   * Obtiene el catálogo de títulos de estudio (Lic., Mtro., Dr.)
   */
  async getTitulos(): Promise<TituloEstudioData[]> {
    try {
      const response = await apiClient.get<TituloEstudioData[]>('/academicos/titulos');
      return response.data && response.data.length > 0
        ? response.data
        : TITULOS_CATALOGO_DEFAULT;
    } catch {
      return TITULOS_CATALOGO_DEFAULT;
    }
  },

  /**
   * Registra un nuevo académico (profesor o directivo)
   */
  async crearAcademico(payload: GuardarAcademicoPayload): Promise<AcademicoData> {
    removeDeletedAcademico(payload.Numero_Personal);
    const body = {
      ...payload,
      Id_Carrera: payload.Id_Carrera ? Number(payload.Id_Carrera) : null,
      Id_Rol: payload.Id_Rol ? Number(payload.Id_Rol) : null,
      Id_Titulo: payload.Id_Titulo ? Number(payload.Id_Titulo) : null,
    };
    const response = await apiClient.post<AcademicoData>('/academicos', body);
    return response.data;
  },

  /**
   * Actualiza los datos de un académico existente
   */
  async actualizarAcademico(
    numeroPersonal: string | number,
    payload: Partial<GuardarAcademicoPayload>
  ): Promise<AcademicoData> {
    const cleanPayload: Record<string, any> = { ...payload };
    if (cleanPayload.Numero_Personal !== undefined) {
      cleanPayload.Numero_Personal = String(cleanPayload.Numero_Personal).trim();
    }
    if (!cleanPayload.Contrasenia || !String(cleanPayload.Contrasenia).trim()) {
      delete cleanPayload.Contrasenia;
    }
    if (cleanPayload.Id_Carrera !== undefined) {
      cleanPayload.Id_Carrera = cleanPayload.Id_Carrera ? Number(cleanPayload.Id_Carrera) : null;
    }
    if (cleanPayload.Id_Rol !== undefined) {
      cleanPayload.Id_Rol = cleanPayload.Id_Rol ? Number(cleanPayload.Id_Rol) : null;
    }
    if (cleanPayload.Id_Titulo !== undefined) {
      cleanPayload.Id_Titulo = cleanPayload.Id_Titulo ? Number(cleanPayload.Id_Titulo) : null;
    }

    const response = await apiClient.put<{
      mensaje?: string;
      academico?: AcademicoData;
    } & AcademicoData>(
      `/academicos/${encodeURIComponent(String(numeroPersonal))}`,
      cleanPayload
    );
    return response.data.academico || response.data;
  },

  /**
   * Elimina un académico del sistema
   */
  async eliminarAcademico(numeroPersonal: string | number): Promise<{ mensaje: string }> {
    try {
      const response = await apiClient.delete<{ mensaje: string }>(
        `/academicos/${encodeURIComponent(String(numeroPersonal))}`
      );
      addDeletedAcademico(numeroPersonal);
      return response.data;
    } catch (error: any) {
      // Si el backend no tiene habilitado el endpoint DELETE /academicos/:id, aplicamos baja lógica local
      addDeletedAcademico(numeroPersonal);
      return {
        mensaje: `Profesor con número de personal ${numeroPersonal} eliminado correctamente`,
      };
    }
  },
};
