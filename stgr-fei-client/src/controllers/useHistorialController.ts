import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { QUERY_STALE_TIME } from '@/config/queryConfig';
import { historialService } from '@/services/trabajos/historialService';
import type {
  HistorialConsultaParams,
  RangoFechaModo,
  GrupoHistorialOpcion,
} from '@/domain/models/historial.types';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';
import type {
  SortField,
  SortOrder,
  StatusFilter,
  StatusCounts,
} from '@/controllers/hooks/useTrabajosFilter';
import {
  useJefeCarreraSync,
  useLandingModals,
  useTrabajoMutations,
} from '@/controllers/hooks';
import {
  isAdministrador,
  isDirector,
  isSecretaria,
  isSecretariaGrupo,
  isJefeCarrera,
  isCoordinadorAcademico,
  isSoloProfesor,
  canGenerarConstancia,
  canVerMotivoRechazoTrabajo,
  normalizeEstadoNombre,
} from '@/utils/roleUtils';
import { useDebounce } from '@/utils/useDebounce';

const textCollator = new Intl.Collator('es-MX', {
  numeric: true,
  sensitivity: 'base',
});

const parsearAnioCuatroDigitos = (valor: string): number | undefined => {
  const limpio = valor.trim();
  if (!/^\d{4}$/.test(limpio)) return undefined;
  const num = Number(limpio);
  if (num < 1950 || num > 2100) return undefined;
  return num;
};

const calcularValorOrdenFolio = (trabajo: TrabajoRecepcional): number => {
  const folioRaw = trabajo.Numero_Folio ?? trabajo.Folio;
  const folioNum =
    folioRaw !== undefined && folioRaw !== null && folioRaw !== ''
      ? Number(String(folioRaw).replace(/\D+/g, ''))
      : 0;
  if (!folioNum || Number.isNaN(folioNum)) return Number.MAX_SAFE_INTEGER;
  const tomoNum = trabajo.Tomo ? Number(trabajo.Tomo) : 1;
  return tomoNum * 1000 + folioNum;
};

export const useHistorialController = () => {
  const { user } = useAuth();
  const isAdministradorUser = isAdministrador(user);
  const isDirectorUser = isDirector(user);
  const isSecretariaUser = isSecretaria(user);
  const isSecretariaGrupoUser = isSecretariaGrupo(user);
  const isJefeCarreraUser = isJefeCarrera(user);
  const isCoordinadorUser = isCoordinadorAcademico(user);
  const isDocenteUser = isSoloProfesor(user);
  const userCanGenerarConstancia = canGenerarConstancia(user);

  const { jefeCarreraNombre } = useJefeCarreraSync({
    user,
    isJefeCarreraUser,
  });

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm, 280);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [rangoFechaModo, setRangoFechaModo] = useState<RangoFechaModo>('todos');
  const [anioInicioInput, setAnioInicioInput] = useState('');
  const [anioFinInput, setAnioFinInput] = useState('');
  const [anioError, setAnioError] = useState<string | null>(null);
  const [selectedPeriodos, setSelectedPeriodos] = useState<number[]>([]);
  const [soloOtrosPeriodos, setSoloOtrosPeriodos] = useState(false);
  const [selectedGrupoId, setSelectedGrupoId] = useState<number | 'todos'>('todos');
  const [selectedProfesor, setSelectedProfesor] = useState<string>('');
  const [selectedRolParticipacion, setSelectedRolParticipacion] = useState<number | 'todos'>('todos');
  const [selectedCarreras, setSelectedCarreras] = useState<number[]>([]);
  const [selectedModalidades, setSelectedModalidades] = useState<string[]>([]);
  const [sortField, setSortField] = useState<SortField | null>('fecha');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const {
    data: opcionesFiltros,
    isLoading: isLoadingOpciones,
  } = useQuery({
    queryKey: ['historial-opciones-filtros', user?.numeroPersonal, user?.rolNormalizado],
    queryFn: () => historialService.getOpcionesFiltros(),
    enabled: !!user,
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const carreraRestringidaId = opcionesFiltros?.alcanceRol.idCarreraRestringida ?? null;
  const carreraRestringidaNombre = opcionesFiltros?.alcanceRol.nombreCarreraRestringida ?? null;

  const validarCamposAnio = (inicioStr: string, finStr: string): string | null => {
    const iniTrim = inicioStr.trim();
    const finTrim = finStr.trim();
    if (iniTrim !== '' && parsearAnioCuatroDigitos(iniTrim) === undefined) {
      return 'El año de inicio debe tener 4 dígitos válidos (AAAA).';
    }
    if (finTrim !== '' && parsearAnioCuatroDigitos(finTrim) === undefined) {
      return 'El año de fin debe tener 4 dígitos válidos (AAAA).';
    }
    const iniNum = parsearAnioCuatroDigitos(iniTrim);
    const finNum = parsearAnioCuatroDigitos(finTrim);
    if (iniNum !== undefined && finNum !== undefined && iniNum > finNum) {
      return 'El año de inicio no puede ser mayor que el año de fin.';
    }
    return null;
  };

  const handleAnioInicioChange = (valor: string) => {
    const soloDigitos = valor.replace(/\D+/g, '').slice(0, 4);
    setAnioInicioInput(soloDigitos);
    if (anioError && !validarCamposAnio(soloDigitos, anioFinInput)) {
      setAnioError(null);
    }
  };

  const handleAnioFinChange = (valor: string) => {
    const soloDigitos = valor.replace(/\D+/g, '').slice(0, 4);
    setAnioFinInput(soloDigitos);
    if (anioError && !validarCamposAnio(anioInicioInput, soloDigitos)) {
      setAnioError(null);
    }
  };

  const handleValidarAniosEnBlur = () => {
    if (rangoFechaModo !== 'anios') return;
    setAnioError(validarCamposAnio(anioInicioInput, anioFinInput));
  };

  const handleRangoFechaModoChange = (modo: RangoFechaModo) => {
    setRangoFechaModo(modo);
    if (modo !== 'anios') {
      setAnioError(null);
    }
  };

  const gruposDisponibles = useMemo<GrupoHistorialOpcion[]>(() => {
    const lista = opcionesFiltros?.grupos || [];
    const idActual = opcionesFiltros?.periodoActual?.Id_Periodo ?? null;
    const soloPropios = Boolean(opcionesFiltros?.alcanceRol.soloGruposPropios);

    return lista.filter((grupo) => {
      if (
        !soloPropios &&
        selectedCarreras.length > 0 &&
        grupo.Id_Carrera !== null &&
        !selectedCarreras.includes(Number(grupo.Id_Carrera))
      ) {
        return false;
      }
      if (
        selectedPeriodos.length > 0 &&
        grupo.Id_Periodo !== null &&
        !selectedPeriodos.includes(Number(grupo.Id_Periodo))
      ) {
        return false;
      }
      if (
        soloOtrosPeriodos &&
        idActual !== null &&
        grupo.Id_Periodo !== null &&
        Number(grupo.Id_Periodo) === Number(idActual)
      ) {
        return false;
      }
      return true;
    });
  }, [opcionesFiltros, selectedCarreras, selectedPeriodos, soloOtrosPeriodos]);

  const effectiveSelectedGrupoId = useMemo<number | 'todos'>(() => {
    if (selectedGrupoId === 'todos') return 'todos';
    const existe = gruposDisponibles.some(
      (g) => Number(g.Id_Curso) === Number(selectedGrupoId)
    );
    return existe ? selectedGrupoId : 'todos';
  }, [gruposDisponibles, selectedGrupoId]);

  const parametrosConsulta = useMemo<HistorialConsultaParams>(() => {
    const params: HistorialConsultaParams = {
      limit: 500,
    };

    if (debouncedSearchTerm.trim() !== '') {
      params.busqueda = debouncedSearchTerm.trim();
    }

    if (!carreraRestringidaId && selectedCarreras.length > 0) {
      params.Id_Carreras = selectedCarreras;
    }

    if (effectiveSelectedGrupoId !== 'todos') {
      params.Id_Cursos = [Number(effectiveSelectedGrupoId)];
    }

    if (selectedPeriodos.length > 0) {
      params.Id_Periodos = selectedPeriodos;
    }

    if (soloOtrosPeriodos) {
      params.soloOtrosPeriodos = true;
    }

    if (!isDocenteUser && opcionesFiltros?.alcanceRol.alcanceTipo !== 'PROFESOR' && selectedProfesor.trim() !== '') {
      params.Numero_Personal_Profesor = selectedProfesor.trim();
      if (selectedRolParticipacion !== 'todos') {
        params.Id_Rol_Participacion = Number(selectedRolParticipacion);
      }
    }

    if (selectedModalidades.length > 0) {
      params.Modalidades = selectedModalidades;
    }

    if (rangoFechaModo === '6' || rangoFechaModo === '12' || rangoFechaModo === '24') {
      params.rangoMeses = Number(rangoFechaModo) as 6 | 12 | 24;
    } else if (rangoFechaModo === 'anios') {
      const ini = parsearAnioCuatroDigitos(anioInicioInput);
      const fin = parsearAnioCuatroDigitos(anioFinInput);
      const rangoValido = !(ini !== undefined && fin !== undefined && ini > fin);
      if (rangoValido) {
        if (ini !== undefined) params.anioInicio = ini;
        if (fin !== undefined) params.anioFin = fin;
      }
    }

    return params;
  }, [
    debouncedSearchTerm,
    carreraRestringidaId,
    selectedCarreras,
    effectiveSelectedGrupoId,
    selectedPeriodos,
    soloOtrosPeriodos,
    isDocenteUser,
    opcionesFiltros?.alcanceRol.alcanceTipo,
    selectedProfesor,
    selectedRolParticipacion,
    selectedModalidades,
    rangoFechaModo,
    anioInicioInput,
    anioFinInput,
  ]);

  const {
    data: respuestaHistorial,
    isLoading: isLoadingTrabajos,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['trabajos-historial', user?.numeroPersonal, parametrosConsulta],
    queryFn: () => historialService.getTrabajosHistorial(parametrosConsulta),
    enabled: !!user,
    staleTime: QUERY_STALE_TIME.OPERATIONAL,
  });

  const rawTrabajos = useMemo(() => {
    const lista = respuestaHistorial?.trabajos || [];
    return lista.map((t) => {
      if (t.mensajeRechazo && !canVerMotivoRechazoTrabajo(user, t)) {
        return {
          ...t,
          mensajeRechazo: null,
        };
      }
      return t;
    });
  }, [respuestaHistorial, user]);

  const statusCounts = useMemo<StatusCounts>(() => {
    const counts: StatusCounts = {
      todos: rawTrabajos.length,
      borrador: 0,
      en_recepcion: 0,
      pendiente_validacion: 0,
      validado: 0,
      finalizado: 0,
    };

    rawTrabajos.forEach((t) => {
      const estado = normalizeEstadoNombre(
        t.EstadoListum?.EstadoNombre || t.EstadoLista?.EstadoNombre
      );
      if (estado === 'Borrador') counts.borrador++;
      else if (estado === 'En recepción') counts.en_recepcion++;
      else if (estado === 'Pendiente de validación') counts.pendiente_validacion++;
      else if (estado === 'Validado') counts.validado++;
      else if (estado === 'Finalizado') counts.finalizado++;
    });

    return counts;
  }, [rawTrabajos]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const trabajosFiltradosYOrdenados = useMemo(() => {
    let lista = [...rawTrabajos];

    if (statusFilter !== 'todos') {
      lista = lista.filter((t) => {
        const estado = normalizeEstadoNombre(
          t.EstadoListum?.EstadoNombre || t.EstadoLista?.EstadoNombre
        );
        if (statusFilter === 'borrador') return estado === 'Borrador';
        if (statusFilter === 'en_recepcion') return estado === 'En recepción';
        if (statusFilter === 'pendiente_validacion') return estado === 'Pendiente de validación';
        if (statusFilter === 'validado') return estado === 'Validado';
        if (statusFilter === 'finalizado') return estado === 'Finalizado';
        return true;
      });
    }

    if (sortField) {
      const factor = sortOrder === 'asc' ? 1 : -1;
      lista.sort((a, b) => {
        if (sortField === 'folio') {
          const valA = calcularValorOrdenFolio(a);
          const valB = calcularValorOrdenFolio(b);
          return factor * (valA - valB);
        }
        if (sortField === 'modalidad') {
          return factor * textCollator.compare(a.Modalidad || '', b.Modalidad || '');
        }
        const timeA = a.Fecha_defensa ? new Date(a.Fecha_defensa).getTime() : 0;
        const timeB = b.Fecha_defensa ? new Date(b.Fecha_defensa).getTime() : 0;
        return factor * (timeA - timeB);
      });
    }

    return lista;
  }, [rawTrabajos, statusFilter, sortField, sortOrder]);

  const togglePeriodo = (idPeriodo: number) => {
    setSelectedPeriodos((prev) =>
      prev.includes(idPeriodo) ? prev.filter((id) => id !== idPeriodo) : [...prev, idPeriodo]
    );
  };

  const toggleCarrera = (idCarrera: number) => {
    if (carreraRestringidaId) return;
    setSelectedCarreras((prev) =>
      prev.includes(idCarrera) ? prev.filter((id) => id !== idCarrera) : [...prev, idCarrera]
    );
  };

  const toggleModalidad = (modalidad: string) => {
    setSelectedModalidades((prev) =>
      prev.includes(modalidad) ? prev.filter((m) => m !== modalidad) : [...prev, modalidad]
    );
  };

  const handleProfesorChange = (numeroPersonal?: string | number) => {
    const limpio = numeroPersonal !== undefined ? String(numeroPersonal).trim() : '';
    setSelectedProfesor(limpio);
    if (!limpio) {
      setSelectedRolParticipacion('todos');
    }
  };

  const handleAplicarBusqueda = (): boolean => {
    if (rangoFechaModo === 'anios') {
      const err = validarCamposAnio(anioInicioInput, anioFinInput);
      setAnioError(err);
      if (err) return false;
    } else {
      setAnioError(null);
    }
    refetch();
    return true;
  };

  const handleLimpiarFiltros = () => {
    setSearchTerm('');
    setStatusFilter('todos');
    setRangoFechaModo('todos');
    setAnioInicioInput('');
    setAnioFinInput('');
    setAnioError(null);
    setSelectedPeriodos([]);
    setSoloOtrosPeriodos(false);
    setSelectedGrupoId('todos');
    setSelectedProfesor('');
    setSelectedRolParticipacion('todos');
    setSelectedCarreras([]);
    setSelectedModalidades([]);
  };

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (rangoFechaModo !== 'todos') {
      if (rangoFechaModo !== 'anios' || anioInicioInput.trim() !== '' || anioFinInput.trim() !== '') {
        count++;
      }
    }
    if (selectedPeriodos.length > 0) count++;
    if (soloOtrosPeriodos) count++;
    if (effectiveSelectedGrupoId !== 'todos') count++;
    if (!isDocenteUser && opcionesFiltros?.alcanceRol.alcanceTipo !== 'PROFESOR' && selectedProfesor !== '') count++;
    if (!carreraRestringidaId && selectedCarreras.length > 0) count++;
    if (selectedModalidades.length > 0) count++;
    if (searchTerm.trim() !== '') count++;
    if (statusFilter !== 'todos') count++;
    return count;
  }, [
    rangoFechaModo,
    anioInicioInput,
    anioFinInput,
    selectedPeriodos,
    soloOtrosPeriodos,
    effectiveSelectedGrupoId,
    selectedProfesor,
    carreraRestringidaId,
    selectedCarreras,
    selectedModalidades,
    searchTerm,
    statusFilter,
  ]);

  const modals = useLandingModals();
  const mutations = useTrabajoMutations({
    user,
    trabajos: rawTrabajos,
    requestConfirmation: modals.requestConfirmation,
    handleCloseConfirmDialog: modals.handleCloseConfirmDialog,
    handleCloseModal: modals.handleCloseModal,
    handleCerrarFinalizar: modals.handleCerrarFinalizar,
    handleCerrarRechazar: modals.handleCerrarRechazar,
    handleCerrarGenerarActa: modals.handleCerrarGenerarActa,
    handleCerrarAsignarFolio: modals.handleCerrarAsignarFolio,
    handleCerrarDetalle: modals.handleCerrarDetalle,
  });

  const subtituloHistorial = useMemo(() => {
    if (isCoordinadorUser) {
      const nom = carreraRestringidaNombre || 'Licenciatura asignada';
      return `Consulta histórica de trabajos recepcionales • Todos los grupos de ${nom}`;
    }
    if (isJefeCarreraUser) {
      const nom = jefeCarreraNombre || carreraRestringidaNombre || 'Licenciatura asignada';
      return `Consulta histórica de trabajos recepcionales • Licenciatura en ${nom}`;
    }
    if (isDocenteUser) {
      return 'Consulta histórica de trabajos recepcionales • Trabajos propios y de sus grupos de Experiencia Recepcional';
    }
    if (isAdministradorUser || isDirectorUser || isSecretariaUser || isSecretariaGrupoUser) {
      return 'Consulta histórica sin restricciones de todos los trabajos, grupos y periodos escolares';
    }
    return 'Consulta histórica de trabajos recepcionales';
  }, [
    isCoordinadorUser,
    carreraRestringidaNombre,
    isJefeCarreraUser,
    jefeCarreraNombre,
    isDocenteUser,
    isAdministradorUser,
    isDirectorUser,
    isSecretariaUser,
    isSecretariaGrupoUser,
  ]);

  const noop = () => {};

  return {
    user,
    subtituloHistorial,
    isJefeCarreraUser,
    jefeCarreraNombre: jefeCarreraNombre || carreraRestringidaNombre,
    isCoordinadorUser,
    coordinadorCarreraNombre: carreraRestringidaNombre,
    isDocenteUser,
    isSecretariaGrupoUser,
    canSeeBorradores: opcionesFiltros?.alcanceRol.puedeVerBorradores ?? false,
    userCanGenerarConstancia,

    opcionesFiltros,
    gruposDisponibles,
    carreraRestringidaId,
    carreraRestringidaNombre,

    trabajos: trabajosFiltradosYOrdenados,
    totalFiltradosSinTab: rawTrabajos.length,
    isLoading: isLoadingTrabajos || isLoadingOpciones,
    isError,
    refetch,

    searchTerm,
    setSearchTerm,
    statusFilter,
    setStatusFilter,
    statusCounts,
    sortField,
    sortOrder,
    handleSort,

    rangoFechaModo,
    handleRangoFechaModoChange,
    anioInicioInput,
    anioFinInput,
    anioError,
    handleAnioInicioChange,
    handleAnioFinChange,
    handleValidarAniosEnBlur,

    selectedPeriodos,
    togglePeriodo,
    soloOtrosPeriodos,
    setSoloOtrosPeriodos,

    selectedGrupoId: effectiveSelectedGrupoId,
    setSelectedGrupoId,

    selectedProfesor,
    handleProfesorChange,
    selectedRolParticipacion,
    setSelectedRolParticipacion,

    selectedCarreras,
    toggleCarrera,

    selectedModalidades,
    toggleModalidad,

    activeFiltersCount,
    handleAplicarBusqueda,
    handleLimpiarFiltros,

    isDetalleModalOpen: modals.isDetalleModalOpen,
    trabajoParaDetalle: modals.trabajoParaDetalle
      ? rawTrabajos.find((t) => t.Id_TrabajoR === modals.trabajoParaDetalle?.Id_TrabajoR) ||
        modals.trabajoParaDetalle
      : null,
    handleAbrirDetalle: modals.handleAbrirDetalle,
    handleCerrarDetalle: modals.handleCerrarDetalle,

    isDocumentosModalOpen: modals.isDocumentosModalOpen,
    trabajoParaDocumentos: modals.trabajoParaDocumentos,
    handleAbrirDocumentos: modals.handleAbrirDocumentos,
    handleCerrarDocumentos: modals.handleCerrarDocumentos,

    isVerMotivoModalOpen: modals.isVerMotivoModalOpen,
    trabajoParaVerMotivo: modals.trabajoParaVerMotivo,
    handleAbrirVerMotivo: modals.handleAbrirVerMotivo,
    handleCerrarVerMotivo: modals.handleCerrarVerMotivo,

    confirmDialog: modals.confirmDialog,
    handleCloseConfirmDialog: modals.handleCloseConfirmDialog,
    handleSolicitarConstancia: mutations.handleSolicitarConstancia,
    canVerMotivoRechazo: (trabajo?: TrabajoRecepcional | null) =>
      canVerMotivoRechazoTrabajo(user, trabajo),
    noop,
  };
};
