import { apiClient } from '@/services/api/apiClient';

export interface SecretariaData {
  Numero_Personal: string;
  Id_Secretaria?: number;
  Nombre: string;
  ApellidoP: string;
  ApellidoM: string;
  CorreoInstitucional: string;
  Rol?: string;
}

export interface GuardarSecretariaPayload {
  Numero_Personal: string;
  Nombre: string;
  ApellidoP: string;
  ApellidoM: string;
  CorreoInstitucional: string;
  Contrasenia?: string;
  Rol?: string;
}

export const secretariaService = {
  /**
   * Obtiene la lista de todas las secretarias registradas en el sistema
   */
  async getSecretarias(filtros?: { Rol?: string }): Promise<SecretariaData[]> {
    const response = await apiClient.get<SecretariaData[]>('/secretarias', {
      params: filtros,
    });
    return response.data || [];
  },

  /**
   * Obtiene el detalle de una secretaria por número de personal o ID
   */
  async getSecretariaById(id: string | number): Promise<SecretariaData> {
    const response = await apiClient.get<SecretariaData>(
      `/secretarias/${encodeURIComponent(String(id))}`
    );
    return response.data;
  },

  /**
   * Registra una nueva secretaria en el sistema
   */
  async crearSecretaria(payload: GuardarSecretariaPayload): Promise<SecretariaData> {
    const response = await apiClient.post<{
      mensaje?: string;
      secretaria?: SecretariaData;
    } & SecretariaData>('/secretarias', payload);
    return response.data.secretaria || response.data;
  },

  /**
   * Actualiza los datos de una secretaria existente
   */
  async actualizarSecretaria(
    id: string | number,
    payload: Partial<GuardarSecretariaPayload>
  ): Promise<SecretariaData> {
    const cleanPayload = { ...payload };
    if (cleanPayload.Numero_Personal !== undefined) {
      cleanPayload.Numero_Personal = cleanPayload.Numero_Personal.trim();
    }
    if (!cleanPayload.Contrasenia || !cleanPayload.Contrasenia.trim()) {
      delete cleanPayload.Contrasenia;
    }
    const response = await apiClient.put<{
      mensaje?: string;
      secretaria?: SecretariaData;
    } & SecretariaData>(`/secretarias/${encodeURIComponent(String(id))}`, cleanPayload);
    return response.data.secretaria || response.data;
  },

  /**
   * Elimina una secretaria por su número de personal o ID
   */
  async eliminarSecretaria(id: string | number): Promise<{ mensaje: string }> {
    const response = await apiClient.delete<{ mensaje: string }>(
      `/secretarias/${encodeURIComponent(String(id))}`
    );
    return response.data;
  },
};
