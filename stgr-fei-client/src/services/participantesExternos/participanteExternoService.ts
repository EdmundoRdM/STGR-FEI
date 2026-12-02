import { apiClient } from '@/services/api/apiClient';
import type {
  ParticipanteExterno,
  ParticipanteExternoAsignado,
} from '@/domain/models/trabajo.types';

export interface CrearParticipanteExternoPayload {
  Nombre: string;
  ApellidoP: string;
  ApellidoM?: string | null;
  CorreoElectronico?: string | null;
  Institucion?: string | null;
}

export interface AsignarParticipanteExternoPayload {
  Id_TrabajoR: number;
  Id_ParticipanteExt: number;
  Id_rol: number;
  Numero_Personal?: string | number;
}

export const participanteExternoService = {
  /**
   * Obtiene la lista de participantes externos con filtros opcionales de búsqueda e institución
   */
  async getParticipantesExternos(filtros?: {
    busqueda?: string;
    Institucion?: string;
  }): Promise<ParticipanteExterno[]> {
    const response = await apiClient.get<ParticipanteExterno[]>('/participantes-externos', {
      params: filtros,
    });
    return response.data;
  },

  /**
   * Obtiene el detalle de un participante externo por su identificador único
   */
  async getParticipanteExternoById(id: number): Promise<ParticipanteExterno> {
    const response = await apiClient.get<ParticipanteExterno>(`/participantes-externos/${id}`);
    return response.data;
  },

  /**
   * Registra un nuevo participante externo en el catálogo general
   */
  async crearParticipanteExterno(
    data: CrearParticipanteExternoPayload
  ): Promise<ParticipanteExterno> {
    const response = await apiClient.post<ParticipanteExterno>('/participantes-externos', data);
    return response.data;
  },

  /**
   * Actualiza los datos de un participante externo existente
   */
  async actualizarParticipanteExterno(
    id: number,
    data: Partial<CrearParticipanteExternoPayload>
  ): Promise<ParticipanteExterno> {
    const response = await apiClient.put<ParticipanteExterno>(`/participantes-externos/${id}`, data);
    return response.data;
  },

  /**
   * Elimina un participante externo del catálogo si no tiene trabajos vinculados
   */
  async eliminarParticipanteExterno(id: number): Promise<{ mensaje: string }> {
    const response = await apiClient.delete<{ mensaje: string }>(`/participantes-externos/${id}`);
    return response.data;
  },

  /**
   * Obtiene la lista de participantes externos asignados a un trabajo recepcional específico
   */
  async getParticipantesExternosByTrabajo(
    idTrabajo: number
  ): Promise<ParticipanteExternoAsignado[]> {
    const response = await apiClient.get<ParticipanteExternoAsignado[]>(
      `/participantes/externo/trabajo/${idTrabajo}`
    );
    return response.data;
  },

  /**
   * Asigna un participante externo a un trabajo recepcional con un rol específico
   */
  async asignarParticipanteExterno(
    payload: AsignarParticipanteExternoPayload
  ): Promise<{ mensaje: string; nuevaAsignacion?: any; asignacion?: any }> {
    const response = await apiClient.post<{
      mensaje: string;
      nuevaAsignacion?: any;
      asignacion?: any;
    }>('/participantes/externo', payload);
    return response.data;
  },

  /**
   * Desvincula a un participante externo por el ID de asignación (Id_ParticipanteExtTrabajo)
   */
  async removerParticipanteExterno(
    idAsignacion: number,
    Numero_Personal?: string | number
  ): Promise<{ mensaje: string }> {
    const response = await apiClient.delete<{ mensaje: string }>(
      `/participantes/externo/${idAsignacion}`,
      {
        data: Numero_Personal ? { Numero_Personal } : undefined,
      }
    );
    return response.data;
  },

  /**
   * Desvincula a un participante externo especificando el ID de trabajo y el ID del participante
   */
  async desvincularPorTrabajoYParticipante(
    idTrabajo: number,
    idParticipante: number,
    Numero_Personal?: string | number
  ): Promise<{ mensaje: string }> {
    const response = await apiClient.delete<{ mensaje: string }>(
      `/participantes-externos/trabajo/${idTrabajo}/participante/${idParticipante}`,
      {
        data: Numero_Personal ? { Numero_Personal } : undefined,
      }
    );
    return response.data;
  },
};
