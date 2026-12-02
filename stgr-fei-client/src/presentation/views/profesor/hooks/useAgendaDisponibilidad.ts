import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { trabajoService } from '@/services/trabajos/trabajoService';
import { QUERY_STALE_TIME } from '@/config/queryConfig';
import { useDebounce } from '@/utils/useDebounce';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';

interface UseAgendaDisponibilidadParams {
  isOpen: boolean;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  lugarId: number;
  carreraId: number;
  existingTrabajos?: TrabajoRecepcional[];
  trabajoToEdit?: TrabajoRecepcional | null;
}

const AGENDA_DEBOUNCE_MS = 400;

export const useAgendaDisponibilidad = ({
  isOpen,
  fecha,
  horaInicio,
  horaFin,
  lugarId,
  carreraId,
  existingTrabajos = [],
  trabajoToEdit,
}: UseAgendaDisponibilidadParams) => {
  // 1. Validación de conflicto en memoria con trabajos ya cargados (inmediata)
  const { conflictoLugarMemoria, conflictoCarreraMemoria } = useMemo(() => {
    if (!fecha || !horaInicio) {
      return { conflictoLugarMemoria: null, conflictoCarreraMemoria: null };
    }

    const inicioPropuesto = new Date(`${fecha}T${horaInicio}:00`);
    if (isNaN(inicioPropuesto.getTime())) {
      return { conflictoLugarMemoria: null, conflictoCarreraMemoria: null };
    }

    let finPropuesto: Date;
    if (horaFin) {
      finPropuesto = new Date(`${fecha}T${horaFin}:00`);
    } else {
      finPropuesto = new Date(inicioPropuesto.getTime() + 2 * 60 * 60 * 1000);
    }
    if (isNaN(finPropuesto.getTime())) {
      return { conflictoLugarMemoria: null, conflictoCarreraMemoria: null };
    }

    const editId = trabajoToEdit
      ? String(trabajoToEdit.Id_TrabajoR || (trabajoToEdit as any).id || '')
      : null;

    let cLugar: any = null;
    let cCarrera: any = null;

    for (const t of existingTrabajos) {
      const otherId = String(t.Id_TrabajoR || (t as any).id || '');
      if (editId && otherId && editId === otherId) continue;
      if (!t.Fecha_defensa) continue;

      const tInicio = new Date(t.Fecha_defensa);
      if (isNaN(tInicio.getTime())) continue;

      let tFin: Date;
      if (t.Fecha_fin_defensa) {
        tFin = new Date(t.Fecha_fin_defensa);
      } else {
        tFin = new Date(tInicio.getTime() + 2 * 60 * 60 * 1000);
      }
      if (isNaN(tFin.getTime())) continue;

      // Condición de solapamiento de intervalos: inicioA < finB && finA > inicioB
      const seSolapa = inicioPropuesto < tFin && finPropuesto > tInicio;
      if (!seSolapa) continue;

      const hIniStr = tInicio.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false });
      const hFinStr = tFin.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false });

      // 1. Conflicto de espacio físico (mismo lugar)
      const tLugarId = Number(t.Id_Lugar || t.Lugar?.Id_Lugar);
      if (!cLugar && lugarId && tLugarId === Number(lugarId)) {
        cLugar = {
          trabajo: t,
          Titulo: t.Titulo,
          lugarNombre: t.Lugar?.Nombre || 'Recinto seleccionado',
          horaInicio: hIniStr,
          horaFin: hFinStr,
        };
      }

      // 2. Conflicto de carrera simultánea (misma licenciatura independientemente del salón)
      const tCarreraId = Number(t.Id_Carrera || t.Carrera?.Id_Carrera);
      if (!cCarrera && carreraId && tCarreraId === Number(carreraId)) {
        cCarrera = {
          trabajo: t,
          Titulo: t.Titulo,
          carreraNombre: t.Carrera?.NombreCarrera || 'la misma licenciatura',
          lugarNombre: t.Lugar?.Nombre || 'otro recinto',
          horaInicio: hIniStr,
          horaFin: hFinStr,
        };
      }
    }

    return { conflictoLugarMemoria: cLugar, conflictoCarreraMemoria: cCarrera };
  }, [fecha, horaInicio, horaFin, lugarId, carreraId, existingTrabajos, trabajoToEdit]);

  // 2. Debounce de parámetros para evitar ráfagas de peticiones HTTP mientras el usuario edita horario/recinto (RNF-05)
  const debouncedParams = useDebounce(
    { fecha, horaInicio, horaFin, carreraId, lugarId },
    AGENDA_DEBOUNCE_MS
  );

  const isPendingDebounce =
    debouncedParams.fecha !== fecha ||
    debouncedParams.horaInicio !== horaInicio ||
    debouncedParams.horaFin !== horaFin ||
    debouncedParams.carreraId !== carreraId ||
    debouncedParams.lugarId !== lugarId;

  const queryEnabled = Boolean(
    isOpen &&
      debouncedParams.fecha &&
      debouncedParams.horaInicio &&
      debouncedParams.horaFin &&
      debouncedParams.horaFin > debouncedParams.horaInicio
  );

  // 3. Consulta a la API para verificar disponibilidad y conflictos en base de datos en tiempo real
  const { data: disponibilidadApi, isFetching } = useQuery({
    queryKey: [
      'disponibilidad-agenda',
      debouncedParams.fecha,
      debouncedParams.horaInicio,
      debouncedParams.horaFin,
      debouncedParams.carreraId,
      debouncedParams.lugarId,
      trabajoToEdit?.Id_TrabajoR,
    ],
    queryFn: () =>
      trabajoService.consultarDisponibilidad({
        Fecha: debouncedParams.fecha,
        Hora_inicio: debouncedParams.horaInicio,
        Hora_fin: debouncedParams.horaFin,
        Id_Carrera: debouncedParams.carreraId,
        Id_TrabajoR: trabajoToEdit?.Id_TrabajoR,
      }),
    enabled: queryEnabled,
    staleTime: QUERY_STALE_TIME.REALTIME_VALIDATION,
  });

  const conflictoCarrera =
    conflictoCarreraMemoria ||
    (disponibilidadApi?.carrera && !disponibilidadApi.carrera.disponible && disponibilidadApi.carrera.conflicto
      ? {
          trabajo: null,
          Titulo: disponibilidadApi.carrera.conflicto.Titulo,
          carreraNombre: 'la misma licenciatura',
          lugarNombre: disponibilidadApi.carrera.conflicto.Lugar,
          horaInicio: disponibilidadApi.rangoHorario?.inicioLegible,
          horaFin: disponibilidadApi.rangoHorario?.finLegible,
        }
      : null);

  const conflictoLugar =
    conflictoLugarMemoria ||
    (disponibilidadApi?.lugaresOcupados?.some((l) => l.Id_Lugar === lugarId)
      ? {
          trabajo: null,
          Titulo:
            disponibilidadApi.lugaresOcupados.find((l) => l.Id_Lugar === lugarId)?.ocupadoPor?.Titulo ||
            'Otro trabajo recepcional',
          lugarNombre: 'Recinto seleccionado',
          horaInicio: disponibilidadApi.rangoHorario?.inicioLegible,
          horaFin: disponibilidadApi.rangoHorario?.finLegible,
        }
      : null);

  return {
    conflictoLugar,
    conflictoCarrera,
    disponibilidadApi,
    isCheckingDisponibilidad: isPendingDebounce || isFetching,
  };
};
