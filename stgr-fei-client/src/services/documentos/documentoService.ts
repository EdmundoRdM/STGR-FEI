import { apiClient } from '@/services/api/apiClient';
import type {
  DocumentoCatalogo,
  ChecklistTrabajoResponse,
  EntregaDocumentoPayload,
  EntregasLotePayload,
  DirectorEnTurno,
} from '@/domain/models/documento.types';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';

const toLocalIsoDate = (date: Date): string => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const normalizeDateOnly = (dateStr?: string | null): string => {
  if (!dateStr) return '';
  return String(dateStr).trim().split('T')[0].split(' ')[0];
};

const estaEnRangoFechas = (director: DirectorEnTurno, fechaIso: string): boolean => {
  const inicio = normalizeDateOnly(director.Periodo_Inicio);
  const fin = normalizeDateOnly(director.Periodo_Fin);
  if (!inicio || !fin) return false;
  return inicio <= fechaIso && fechaIso <= fin;
};

export const documentoService = {
  /**
   * Obtiene la lista completa de documentos del catálogo oficial de la UV
   */
  async getCatalogo(): Promise<DocumentoCatalogo[]> {
    const response = await apiClient.get<DocumentoCatalogo[]>('/documentos');
    return response.data;
  },

  /**
   * Obtiene la matriz de checklist y documentos entregados por estudiante para un trabajo específico
   */
  async getChecklistTrabajo(idTrabajo: number): Promise<ChecklistTrabajoResponse> {
    const response = await apiClient.get<ChecklistTrabajoResponse>(`/trabajos/${idTrabajo}/documentos`);
    return response.data;
  },

  /**
   * Registra la entrega de un documento individual para un estudiante y trabajo recepcional
   */
  async registrarEntrega(
    idTrabajo: number,
    payload: EntregaDocumentoPayload
  ): Promise<{ mensaje: string; registro: any }> {
    const response = await apiClient.post<{ mensaje: string; registro: any }>(
      `/trabajos/${idTrabajo}/documentos`,
      payload
    );
    return response.data;
  },

  /**
   * Revoca o elimina la entrega de un documento
   */
  async eliminarEntrega(
    idTrabajo: number,
    payload: { Matricula: string; Id_Documento: number; Numero_Personal?: string | number | null }
  ): Promise<{ mensaje: string }> {
    const response = await apiClient.delete<{ mensaje: string }>(
      `/trabajos/${idTrabajo}/documentos`,
      { data: payload }
    );
    return response.data;
  },

  /**
   * Registra entregas de múltiples documentos en lote
   */
  async registrarLote(
    idTrabajo: number,
    payload: EntregasLotePayload
  ): Promise<{ mensaje: string; totalProcesados: number }> {
    const response = await apiClient.post<{ mensaje: string; totalProcesados: number }>(
      `/trabajos/${idTrabajo}/documentos/lote`,
      payload
    );
    return response.data;
  },

  /**
   * Genera el acta oficial del trabajo recepcional (CU-06) tras cumplir el 100% de la documentación,
   * asignando el libro/tomo y folio oficial en ese momento.
   */
  async generarActa(
    idTrabajo: number,
    payload?: {
      tomo?: string | number | null;
      numeroFolio?: string | number | null;
      folio?: string;
      numeroPersonal?: string | number | null;
    }
  ): Promise<{ mensaje: string; trabajo: TrabajoRecepcional }> {
    const numPersonalStr =
      payload?.numeroPersonal !== undefined && payload?.numeroPersonal !== null
        ? String(payload.numeroPersonal)
        : undefined;
    const response = await apiClient.post<{ mensaje: string; trabajo: TrabajoRecepcional }>(
      `/trabajos/${idTrabajo}/generar-acta`,
      {
        Tomo: payload?.tomo,
        Numero_Folio: payload?.numeroFolio,
        Folio: payload?.folio,
        Numero_Personal: numPersonalStr,
      },
      {
        headers: numPersonalStr ? { 'x-numero-personal': numPersonalStr } : {},
      }
    );
    return response.data;
  },

  /**
   * Obtiene la lista de registros de la tabla Director_En_Turno.
   */
  async getDirectoresEnTurno(): Promise<DirectorEnTurno[]> {
    const response = await apiClient.get<DirectorEnTurno[]>('/directores-turno');
    return Array.isArray(response.data) ? response.data : [];
  },

  /**
   * Obtiene el Director en Turno verificando estrictamente que la fecha actual
   * se encuentre dentro del rango [Periodo_Inicio, Periodo_Fin].
   * Si ningún registro cumple con el rango de fechas vigente, retorna null.
   */
  async getDirectorEnTurnoVigente(fechaActual = new Date()): Promise<DirectorEnTurno | null> {
    const hoyIso = toLocalIsoDate(fechaActual);

    try {
      const lista = await this.getDirectoresEnTurno();
      const vigentes = lista.filter((d) => estaEnRangoFechas(d, hoyIso));
      if (vigentes.length > 0) {
        vigentes.sort((a, b) =>
          normalizeDateOnly(b.Periodo_Inicio).localeCompare(normalizeDateOnly(a.Periodo_Inicio))
        );
        return vigentes[0];
      }
      return null;
    } catch {
      try {
        const response = await apiClient.get<DirectorEnTurno>('/directores-turno/vigente', {
          params: { fecha: hoyIso },
        });
        const candidato = response.data;
        if (candidato && estaEnRangoFechas(candidato, hoyIso)) {
          return candidato;
        }
        return null;
      } catch {
        return null;
      }
    }
  },
};
