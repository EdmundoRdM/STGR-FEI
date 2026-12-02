import { useCallback, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { trabajoService } from '@/services/trabajos/trabajoService';
import { QUERY_STALE_TIME } from '@/config/queryConfig';
import { useDebounce } from '@/utils/useDebounce';
import type { SugerenciaFolioResponse } from '@/domain/models/trabajo.types';

export const formatFolioString = (t?: number | null, f?: number | null): string => {
  const hasTomo = t !== undefined && t !== null && Number(t) > 0;
  const hasFolio = f !== undefined && f !== null && Number(f) > 0;
  if (hasTomo && hasFolio) {
    return `Tomo ${t} - Folio ${f}`;
  }
  if (hasFolio) {
    return `Folio ${f}`;
  }
  return 'Pendiente';
};

export interface UseFolioLibroOptions {
  idCarrera?: number | null;
  idTrabajoR?: number | null;
  isOpen?: boolean;
  enableRealtimeCheck?: boolean;
  debounceMs?: number;
}

const FOLIO_DEBOUNCE_MS = 400;

export const useFolioLibro = (
  initialFolio = 'Pendiente',
  options: UseFolioLibroOptions = {}
) => {
  const {
    idCarrera,
    idTrabajoR,
    isOpen = false,
    enableRealtimeCheck = false,
    debounceMs = FOLIO_DEBOUNCE_MS,
  } = options;

  const queryClient = useQueryClient();
  const [folio, setFolio] = useState<string>(initialFolio);
  const [tomo, setTomo] = useState<number | undefined>(undefined);
  const [numeroFolio, setNumeroFolio] = useState<number | undefined>(undefined);

  const handleTomoChange = (val: number | undefined) => {
    setTomo(val);
    setFolio(formatFolioString(val, numeroFolio));
  };

  const handleNumeroFolioChange = (val: number | undefined) => {
    setNumeroFolio(val);
    setFolio(formatFolioString(tomo, val));
  };

  const resetFolio = (nuevoTomo?: number, nuevoNumeroFolio?: number, nuevoFolio = 'Pendiente') => {
    setTomo(nuevoTomo);
    setNumeroFolio(nuevoNumeroFolio);
    setFolio(nuevoFolio);
  };

  // Debounce de tomo y folio para evitar ráfagas HTTP mientras el usuario escribe (RNF-05)
  const debouncedInput = useDebounce({ tomo, numeroFolio }, debounceMs);
  const isDebouncingFolio =
    debouncedInput.tomo !== tomo || debouncedInput.numeroFolio !== numeroFolio;

  const validCarreraId = idCarrera && Number(idCarrera) > 0 ? Number(idCarrera) : undefined;
  const debouncedTomoVal =
    debouncedInput.tomo !== undefined && !isNaN(debouncedInput.tomo) && debouncedInput.tomo >= 1
      ? debouncedInput.tomo
      : undefined;
  const debouncedFolioVal =
    debouncedInput.numeroFolio !== undefined &&
    !isNaN(debouncedInput.numeroFolio) &&
    debouncedInput.numeroFolio >= 1 &&
    debouncedInput.numeroFolio <= 100
      ? debouncedInput.numeroFolio
      : undefined;

  const {
    data: sugerencia = null,
    isLoading: loadingSugerencia,
    refetch: refetchSugerencia,
  } = useQuery<SugerenciaFolioResponse | null>({
    queryKey: ['folio-sugerencia', validCarreraId, idTrabajoR ?? null],
    queryFn: async () => {
      if (!validCarreraId) return null;
      try {
        return await trabajoService.getSiguienteFolio(validCarreraId, tomo);
      } catch {
        // Fallback a /ultimo-folio
      }
      try {
        const ult = await trabajoService.getUltimoFolio(validCarreraId, tomo);
        if (ult.siguienteSugerido) {
          return {
            Id_Carrera: validCarreraId,
            Tomo: ult.siguienteSugerido.Tomo,
            Numero_Folio: ult.siguienteSugerido.Folio,
            FolioSugerido: `Tomo ${ult.siguienteSugerido.Tomo} - Folio ${ult.siguienteSugerido.Folio}`,
            foliosOcupadosEnTomo: ult.Folio ? ult.Folio : 0,
            foliosDisponiblesEnTomo: ult.Folio ? Math.max(0, 100 - ult.Folio) : 100,
            esNuevoTomo: ult.siguienteSugerido.Tomo > (ult.Tomo || 1),
            estaLleno: (ult.Folio || 0) >= 100,
            mensaje: ult.mensaje,
          };
        }
      } catch {
      }
      return null;
    },
    enabled: Boolean(enableRealtimeCheck && isOpen && validCarreraId),
    staleTime: QUERY_STALE_TIME.REALTIME_VALIDATION,
  });

  const { data: estadoTomoData, isFetching: isFetchingEstadoTomo } = useQuery({
    queryKey: ['folio-tomo-estado', validCarreraId, debouncedTomoVal],
    queryFn: () => trabajoService.getEstadoTomo(validCarreraId!, debouncedTomoVal!),
    enabled: Boolean(enableRealtimeCheck && isOpen && validCarreraId && debouncedTomoVal),
    staleTime: QUERY_STALE_TIME.REALTIME_VALIDATION,
  });

  const foliosOcupados = useMemo<number[]>(() => {
    const lista = estadoTomoData?.trabajosRegistrados || [];
    return lista
      .filter((t: any) => !idTrabajoR || Number(t.Id_TrabajoR) !== Number(idTrabajoR))
      .map((t: any) => Number(t.Numero_Folio ?? t.Folio))
      .filter((f: number) => !isNaN(f) && f > 0);
  }, [estadoTomoData, idTrabajoR]);

  const { data: verificacionFolio, isFetching: isFetchingVerif } = useQuery({
    queryKey: ['folio-verificar', validCarreraId, debouncedTomoVal, debouncedFolioVal, idTrabajoR ?? null],
    queryFn: () =>
      trabajoService.verificarFolio({
        tomo: debouncedTomoVal!,
        folio: debouncedFolioVal!,
        idCarrera: validCarreraId,
        idTrabajoR: idTrabajoR ?? undefined,
      }),
    enabled: Boolean(
      enableRealtimeCheck && isOpen && validCarreraId && debouncedTomoVal && debouncedFolioVal
    ),
    staleTime: QUERY_STALE_TIME.REALTIME_VALIDATION,
  });

  const conflictoFolioBackend = useMemo(() => {
    if (!debouncedTomoVal || !debouncedFolioVal) return '';
    if (verificacionFolio && (!verificacionFolio.disponible || verificacionFolio.yaRegistrado)) {
      return (
        verificacionFolio.mensaje ||
        `El Folio ${debouncedFolioVal} del Tomo ${debouncedTomoVal} ya se encuentra ocupado en esta carrera.`
      );
    }
    return '';
  }, [verificacionFolio, debouncedTomoVal, debouncedFolioVal]);

  const refreshFolioQueries = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['folio-sugerencia'] }),
      queryClient.invalidateQueries({ queryKey: ['folio-tomo-estado'] }),
      queryClient.invalidateQueries({ queryKey: ['folio-verificar'] }),
    ]);
    const res = await refetchSugerencia();
    return res.data ?? null;
  }, [queryClient, refetchSugerencia]);

  return {
    folio,
    setFolio,
    tomo,
    setTomo,
    numeroFolio,
    setNumeroFolio,
    handleTomoChange,
    handleNumeroFolioChange,
    resetFolio,
    sugerencia,
    loadingSugerencia,
    foliosOcupados,
    verificacionFolio,
    conflictoFolioBackend,
    isVerificandoFolio: isDebouncingFolio || isFetchingEstadoTomo || isFetchingVerif,
    refreshFolioQueries,
  };
};
