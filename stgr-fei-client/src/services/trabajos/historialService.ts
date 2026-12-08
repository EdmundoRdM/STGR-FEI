import { apiClient } from '@/services/api/apiClient';
import type {
  HistorialConsultaParams,
  HistorialOpcionesResponse,
  HistorialTrabajosResponse,
} from '@/domain/models/historial.types';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';

const serializarParametrosHistorial = (
  filtros?: HistorialConsultaParams
): Record<string, string | number | boolean> => {
  if (!filtros) return {};
  const params: Record<string, string | number | boolean> = {};

  if (filtros.busqueda && filtros.busqueda.trim() !== '') {
    params.busqueda = filtros.busqueda.trim();
  }
  if (filtros.Id_Carreras && filtros.Id_Carreras.length > 0) {
    params.Id_Carreras = filtros.Id_Carreras.join(',');
  }
  if (filtros.Id_Cursos && filtros.Id_Cursos.length > 0) {
    params.Id_Cursos = filtros.Id_Cursos.join(',');
  }
  if (filtros.Id_Periodos && filtros.Id_Periodos.length > 0) {
    params.Id_Periodos = filtros.Id_Periodos.join(',');
  }
  if (filtros.soloOtrosPeriodos) {
    params.soloOtrosPeriodos = true;
  }
  if (filtros.Numero_Personal_Profesor && filtros.Numero_Personal_Profesor.trim() !== '') {
    params.Numero_Personal_Profesor = filtros.Numero_Personal_Profesor.trim();
  }
  if (filtros.Id_Rol_Participacion && filtros.Id_Rol_Participacion > 0) {
    params.Id_Rol_Participacion = filtros.Id_Rol_Participacion;
  }
  if (filtros.Modalidades && filtros.Modalidades.length > 0) {
    params.Modalidades = filtros.Modalidades.join(',');
  }
  if (filtros.rangoMeses) {
    params.rangoMeses = filtros.rangoMeses;
  }
  if (filtros.anioInicio !== undefined) {
    params.anioInicio = filtros.anioInicio;
  }
  if (filtros.anioFin !== undefined) {
    params.anioFin = filtros.anioFin;
  }
  if (filtros.Estado && filtros.Estado !== 'todos') {
    params.Estado = filtros.Estado;
  }
  if (filtros.page) {
    params.page = filtros.page;
  }
  if (filtros.limit) {
    params.limit = filtros.limit;
  }

  return params;
};

export const historialService = {
  async getOpcionesFiltros(): Promise<HistorialOpcionesResponse> {
    const response = await apiClient.get<HistorialOpcionesResponse>('/trabajos/historial/filtros');
    return response.data;
  },

  async getTrabajosHistorial(filtros?: HistorialConsultaParams): Promise<{
    trabajos: TrabajoRecepcional[];
    total: number;
  }> {
    const params = serializarParametrosHistorial(filtros);
    const response = await apiClient.get<HistorialTrabajosResponse | TrabajoRecepcional[]>(
      '/trabajos/historial',
      { params }
    );

    if (Array.isArray(response.data)) {
      return {
        trabajos: response.data,
        total: response.data.length,
      };
    }

    const trabajos = response.data?.trabajos || [];
    const total = Number(
      response.data?.total ?? response.data?.pagination?.total ?? trabajos.length
    );

    return {
      trabajos,
      total,
    };
  },
};
