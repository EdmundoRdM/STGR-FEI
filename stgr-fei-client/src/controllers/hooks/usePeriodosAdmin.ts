import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { QUERY_STALE_TIME } from '@/config/queryConfig';
import {
  extraerErrorPeriodo,
  type PeriodoEscolarDTO,
  type PeriodoFormValues,
  type PeriodoVigenteOrigen,
} from '@/domain/models/periodo.types';
import { periodoService } from '@/services/periodos/periodoService';

export const PERIODO_QUERY_KEYS = {
  ADMIN_LIST: ['periodos-admin'] as const,
  VIGENTE_DETALLE: ['periodo-vigente-detalle'] as const,
  CATALOGO: ['periodos-escolares'] as const,
  ACTUAL: ['periodo-actual'] as const,
  ADMIN_GRUPOS: ['admin-grupos-clase'] as const,
  HISTORIAL_OPCIONES: ['historial-opciones-filtros'] as const,
};

export const invalidatePeriodoRelatedQueries = async (queryClient: QueryClient) => {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: PERIODO_QUERY_KEYS.ADMIN_LIST }),
    queryClient.invalidateQueries({ queryKey: PERIODO_QUERY_KEYS.VIGENTE_DETALLE }),
    queryClient.invalidateQueries({ queryKey: PERIODO_QUERY_KEYS.CATALOGO }),
    queryClient.invalidateQueries({ queryKey: PERIODO_QUERY_KEYS.ACTUAL }),
    queryClient.invalidateQueries({ queryKey: PERIODO_QUERY_KEYS.ADMIN_GRUPOS }),
    queryClient.invalidateQueries({ queryKey: PERIODO_QUERY_KEYS.HISTORIAL_OPCIONES }),
  ]);
};

export interface SavePeriodoParams {
  id?: number;
  values: PeriodoFormValues;
}

export interface EliminarPeriodoVariables {
  id: number;
  desactivarSiReferenciado?: boolean;
}

export interface ConflictoReferenciasPeriodo {
  periodo: PeriodoEscolarDTO;
  totalCursos: number;
  detalle: string;
}

export function usePeriodosAdmin(enabled = true) {
  const queryClient = useQueryClient();

  const periodosQuery = useQuery({
    queryKey: PERIODO_QUERY_KEYS.ADMIN_LIST,
    queryFn: () => periodoService.listar(),
    enabled,
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const vigenteQuery = useQuery({
    queryKey: PERIODO_QUERY_KEYS.VIGENTE_DETALLE,
    queryFn: () => periodoService.obtenerVigente(),
    enabled,
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const periodos = useMemo(
    () => periodosQuery.data?.periodos ?? [],
    [periodosQuery.data?.periodos]
  );

  const periodosActivos = useMemo(
    () => periodos.filter((p) => p.Activo),
    [periodos]
  );

  const periodoVigente: PeriodoEscolarDTO | null =
    vigenteQuery.data?.periodo ?? periodosQuery.data?.periodoVigente ?? null;

  const origenVigencia: PeriodoVigenteOrigen | null =
    vigenteQuery.data?.origen ?? null;

  const savePeriodoMutation = useMutation({
    mutationFn: async ({ id, values }: SavePeriodoParams) => {
      const payload = {
        Nomenclatura: values.Nomenclatura.trim(),
        Fecha_inicio: values.Fecha_inicio,
        Fecha_fin: values.Fecha_fin,
        Activo: values.Activo,
      };
      if (id !== undefined) {
        return periodoService.actualizar(id, payload);
      }
      return periodoService.crear(payload);
    },
    onSuccess: async (data, variables) => {
      toast.success(
        data.mensaje ||
          (variables.id !== undefined
            ? 'Periodo escolar actualizado correctamente'
            : 'Periodo escolar creado correctamente')
      );
      await invalidatePeriodoRelatedQueries(queryClient);
    },
    onError: (err) => {
      const info = extraerErrorPeriodo(err, 'No se pudo guardar el periodo escolar.');
      toast.error('Error al guardar el periodo escolar', {
        description: info.message,
      });
    },
  });

  const cambiarEstadoMutation = useMutation({
    mutationFn: ({ id, activo }: { id: number; activo: boolean }) =>
      periodoService.cambiarEstado(id, { Activo: activo }),
    onSuccess: async (data, variables) => {
      toast.success(
        data.mensaje ||
          (variables.activo
            ? 'Periodo escolar activado correctamente'
            : 'Periodo escolar desactivado correctamente')
      );
      await invalidatePeriodoRelatedQueries(queryClient);
    },
    onError: (err) => {
      const info = extraerErrorPeriodo(err, 'No se pudo actualizar el estado del periodo.');
      toast.error('Error al cambiar el estado del periodo', {
        description: info.message,
      });
    },
  });

  const eliminarPeriodoMutation = useMutation({
    mutationFn: ({ id, desactivarSiReferenciado }: EliminarPeriodoVariables) =>
      periodoService.eliminar(id, { desactivarSiReferenciado }),
    onSuccess: async (data) => {
      toast.success(
        data.mensaje ||
          (data.modo === 'desactivado'
            ? 'Periodo escolar desactivado correctamente'
            : 'Periodo escolar eliminado correctamente')
      );
      await invalidatePeriodoRelatedQueries(queryClient);
    },
    onError: (err, variables) => {
      const info = extraerErrorPeriodo(err, 'No se pudo eliminar el periodo escolar.');
      if (info.status === 409 && info.tieneReferencias && !variables.desactivarSiReferenciado) {
        return;
      }
      toast.error('Error al eliminar periodo escolar', {
        description: info.message,
      });
    },
  });

  const refetchAll = async () => {
    await Promise.all([periodosQuery.refetch(), vigenteQuery.refetch()]);
  };

  return {
    periodos,
    periodosActivos,
    periodoVigente,
    origenVigencia,
    isLoading: periodosQuery.isLoading || vigenteQuery.isLoading,
    isFetching: periodosQuery.isFetching || vigenteQuery.isFetching,
    error: periodosQuery.error ?? vigenteQuery.error,
    refetchAll,
    savePeriodoMutation,
    cambiarEstadoMutation,
    eliminarPeriodoMutation,
  };
}
