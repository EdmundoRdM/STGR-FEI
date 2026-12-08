import { apiClient } from '@/services/api/apiClient';
import type {
  ActualizarPeriodoPayload,
  CambiarEstadoPeriodoPayload,
  CrearPeriodoPayload,
  EliminarPeriodoResponse,
  ListarPeriodosParams,
  ListarPeriodosResponse,
  MutacionPeriodoResponse,
  ObtenerPeriodoVigenteResponse,
  PeriodoEscolarDTO,
} from '@/domain/models/periodo.types';

export const periodoService = {
  async listar(params?: ListarPeriodosParams): Promise<ListarPeriodosResponse> {
    const queryParams: Record<string, string | boolean> = {};
    if (params?.soloActivos !== undefined) {
      queryParams.soloActivos = params.soloActivos;
    }
    if (params?.busqueda && params.busqueda.trim() !== '') {
      queryParams.busqueda = params.busqueda.trim();
    }

    const response = await apiClient.get<ListarPeriodosResponse>('/periodos', {
      params: queryParams,
    });

    return {
      periodos: response.data?.periodos ?? [],
      periodoVigente: response.data?.periodoVigente ?? null,
    };
  },

  async obtenerVigente(): Promise<ObtenerPeriodoVigenteResponse> {
    const response = await apiClient.get<ObtenerPeriodoVigenteResponse>('/periodos/vigente');
    return {
      periodo: response.data?.periodo ?? null,
      origen: response.data?.origen ?? null,
    };
  },

  async obtenerPorId(id: number): Promise<PeriodoEscolarDTO> {
    const response = await apiClient.get<PeriodoEscolarDTO>(`/periodos/${id}`);
    return response.data;
  },

  async crear(payload: CrearPeriodoPayload): Promise<MutacionPeriodoResponse> {
    const response = await apiClient.post<MutacionPeriodoResponse>('/periodos', {
      Nomenclatura: payload.Nomenclatura.trim(),
      Fecha_inicio: payload.Fecha_inicio,
      Fecha_fin: payload.Fecha_fin,
      Activo: payload.Activo ?? true,
    });
    return response.data;
  },

  async actualizar(
    id: number,
    payload: ActualizarPeriodoPayload
  ): Promise<MutacionPeriodoResponse> {
    const response = await apiClient.put<MutacionPeriodoResponse>(`/periodos/${id}`, {
      ...(payload.Nomenclatura !== undefined
        ? { Nomenclatura: payload.Nomenclatura.trim() }
        : {}),
      ...(payload.Fecha_inicio !== undefined ? { Fecha_inicio: payload.Fecha_inicio } : {}),
      ...(payload.Fecha_fin !== undefined ? { Fecha_fin: payload.Fecha_fin } : {}),
      ...(payload.Activo !== undefined ? { Activo: payload.Activo } : {}),
    });
    return response.data;
  },

  async cambiarEstado(
    id: number,
    payload: CambiarEstadoPeriodoPayload
  ): Promise<MutacionPeriodoResponse> {
    const response = await apiClient.patch<MutacionPeriodoResponse>(
      `/periodos/${id}/estado`,
      payload
    );
    return response.data;
  },

  async eliminar(
    id: number,
    options?: { desactivarSiReferenciado?: boolean }
  ): Promise<EliminarPeriodoResponse> {
    const params: Record<string, boolean> = {};
    if (options?.desactivarSiReferenciado) {
      params.desactivarSiReferenciado = true;
    }

    const response = await apiClient.delete<EliminarPeriodoResponse>(`/periodos/${id}`, {
      params,
    });
    return response.data;
  },
};
