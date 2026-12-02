import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { QUERY_STALE_TIME } from '@/config/queryConfig';
import { trabajoService, type GuardarTrabajoPayload } from '@/services/trabajos/trabajoService';
import { cursoService } from '@/services/cursos/cursoService';
import {
  isAdministrador,
  isDirector,
  isSecretaria,
  isSecretariaGrupo,
  isDirectivo,
  isPersonalAdministrativo,
  isJefeCarrera,
  isSoloProfesor,
  isCoordinadorAcademico,
  getUserCarreraId,
  canRegistrarTrabajo,
  canRecibirDocumentos,
  canGenerarActa,
  canFinalizarTrabajo,
  canValidarTrabajo,
  canEnviarAFacultad,
  canGenerarConstancia,
  canEditarTrabajo,
  canEliminarTrabajo,
  canEnviarARecepcion,
  canRechazarTrabajo,
  canVerTabBorrador,
  canAdministrarDocumentos,
  canVerMotivoRechazoTrabajo,
} from '@/utils/roleUtils';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';
import {
  useJefeCarreraSync,
  useLandingModals,
  useTrabajosFilter,
  useTrabajoMutations,
} from './hooks';

export type {
  SortField,
  SortOrder,
  StatusFilter,
  StatusCounts,
  CarreraFilter,
  CarreraFilterOption,
  GrupoFilter,
  GrupoFilterOption,
  TurnoFilter,
  TurnoFilterOption,
} from './hooks/useTrabajosFilter';

export const useMaestroLandingController = () => {
  const { user } = useAuth();
  const isAdministradorUser = isAdministrador(user);
  const userIsDirectivo = isDirectivo(user);
  const isDirectorUser = isDirector(user);
  const isSecretariaUser = isSecretaria(user);
  const isSecretariaGrupoUser = isSecretariaGrupo(user);
  const isPersonalAdmin = isPersonalAdministrativo(user);
  const isJefeCarreraUser = isJefeCarrera(user);
  const isCoordinadorUser = isCoordinadorAcademico(user);
  const isDocenteUser = isSoloProfesor(user);

  const [activeTab, setActiveTab] = useState<'trabajos' | 'grupos'>('trabajos');

  const { data: misGruposActual = [] } = useQuery({
    queryKey: ['mis-grupos-actual-controller', user?.numeroPersonal],
    queryFn: () => cursoService.getMisGrupos({ soloActual: true }),
    enabled: !!user && (isDocenteUser || isDirectorUser || isJefeCarreraUser),
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const { data: todosMisGrupos = [], isLoading: isLoadingTodosGrupos } = useQuery({
    queryKey: ['todos-mis-grupos-controller', user?.numeroPersonal],
    queryFn: () => cursoService.getMisGrupos({ soloActual: false }),
    enabled: !!user && isDocenteUser,
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const { data: gruposCoordinadorActual = [] } = useQuery({
    queryKey: ['grupos-coordinador-actual-controller', user?.numeroPersonal],
    queryFn: () =>
      cursoService.getGruposCoordinador({
        soloActual: true,
        numeroPersonal: user?.numeroPersonal,
      }),
    enabled: !!user && isCoordinadorUser,
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const { data: todosGruposCoordinador = [], isLoading: isLoadingGruposCoordinador } = useQuery({
    queryKey: ['todos-grupos-coordinador-controller', user?.numeroPersonal],
    queryFn: () =>
      cursoService.getGruposCoordinador({
        soloActual: false,
        numeroPersonal: user?.numeroPersonal,
      }),
    enabled: !!user && isCoordinadorUser,
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const coordinadorCarreraId = useMemo(() => {
    return (
      getUserCarreraId(user) ||
      gruposCoordinadorActual[0]?.carrera?.Id_Carrera ||
      gruposCoordinadorActual[0]?.curso?.Id_Carrera ||
      undefined
    );
  }, [user, gruposCoordinadorActual]);

  const coordinadorCarreraNombre = useMemo(() => {
    return (
      gruposCoordinadorActual[0]?.carrera?.NombreCarrera ||
      gruposCoordinadorActual[0]?.curso?.Carrera?.NombreCarrera ||
      user?.Carrera?.NombreCarrera ||
      null
    );
  }, [user, gruposCoordinadorActual]);

  const misMatriculasEstudiantes = useMemo(() => {
    const set = new Set<string>();
    const sourceGrupos = isCoordinadorUser ? todosGruposCoordinador : todosMisGrupos;

    sourceGrupos.forEach((g) => {
      (g.estudiantes || []).forEach((e) => {
        if (e.Matricula) {
          set.add(String(e.Matricula).trim().toUpperCase());
        }
      });
    });
    return set;
  }, [isCoordinadorUser, todosGruposCoordinador, todosMisGrupos]);

  const tieneGruposERActivos = isCoordinadorUser
    ? gruposCoordinadorActual.length > 0
    : misGruposActual.length > 0;

  const userCanRegistrar = canRegistrarTrabajo(user, tieneGruposERActivos);
  const canSeeBorradores = canVerTabBorrador(user, tieneGruposERActivos);
  const userCanRecibirDocumentos = canRecibirDocumentos(user);
  const userCanGenerarActa = canGenerarActa(user);
  const userCanFinalizarTrabajo = canFinalizarTrabajo(user);
  const userCanValidarTrabajo = canValidarTrabajo(user);
  const userCanEnviarAFacultad = canEnviarAFacultad(user);
  const userCanGenerarConstancia = canGenerarConstancia(user);

  const { jefeCarreraId, jefeCarreraNombre } = useJefeCarreraSync({
    user,
    isJefeCarreraUser,
  });

  const {
    data: rawTrabajosApi = [],
    isLoading: isLoadingTrabajos,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['trabajos', user?.numeroPersonal, jefeCarreraId, coordinadorCarreraId],
    queryFn: () =>
      trabajoService.getTrabajos({
        numeroPersonal: user?.numeroPersonal,
        Numero_Personal: user?.numeroPersonal,
        Id_Carrera: jefeCarreraId || (isCoordinadorUser ? coordinadorCarreraId : undefined),
      }),
    staleTime: QUERY_STALE_TIME.OPERATIONAL,
  });

  // Aplicar restricción de visibilidad de mensajes de rechazo según quién rechazó y qué rol tiene el usuario:
  // - Si lo rechazó la Secretaría de la Facultad (En recepción): solo la Secretaría de Grupo ve el motivo.
  // - Si lo rechazó la Secretaría de Grupo (Borrador): solo el profesor o coordinador que registró el trabajo ve el motivo.
  const trabajos = useMemo(() => {
    return rawTrabajosApi.map((t) => {
      if (t.mensajeRechazo && !canVerMotivoRechazoTrabajo(user, t)) {
        return {
          ...t,
          mensajeRechazo: null,
        };
      }
      return t;
    });
  }, [rawTrabajosApi, user]);

  const isLoading =
    isLoadingTrabajos ||
    (isDocenteUser && isLoadingTodosGrupos) ||
    (isCoordinadorUser && isLoadingGruposCoordinador);

  const modals = useLandingModals();

  const filter = useTrabajosFilter({
    trabajos,
    isPersonalAdmin,
    isSecretariaUser,
    isSecretariaGrupoUser,
    isJefeCarreraUser,
    isCoordinadorUser,
    isDocenteUser,
    tieneGruposERActivos,
    jefeCarreraId,
    jefeCarreraNombre,
    coordinadorCarreraId,
    userNumeroPersonal: user?.numeroPersonal,
    misMatriculasEstudiantes,
    gruposProfesor: todosMisGrupos,
    gruposCoordinador: todosGruposCoordinador,
  });

  const mutations = useTrabajoMutations({
    user,
    trabajos,
    requestConfirmation: modals.requestConfirmation,
    handleCloseConfirmDialog: modals.handleCloseConfirmDialog,
    handleCloseModal: modals.handleCloseModal,
    handleCerrarFinalizar: modals.handleCerrarFinalizar,
    handleCerrarRechazar: modals.handleCerrarRechazar,
    handleCerrarGenerarActa: modals.handleCerrarGenerarActa,
    handleCerrarAsignarFolio: modals.handleCerrarAsignarFolio,
    handleCerrarDetalle: modals.handleCerrarDetalle,
  });

  const subtituloVista = useMemo(() => {
    if (isAdministradorUser) {
      return 'Administrador del Sistema — Supervisión Operativa General de Trabajos Recepcionales';
    }
    if (isDirectorUser) {
      return 'Dirección de la Facultad — Supervisión General de Trabajos Recepcionales';
    }
    if (isJefeCarreraUser) {
      return jefeCarreraNombre
        ? `Licenciatura en ${jefeCarreraNombre} — Supervisión Académica`
        : 'Jefatura de Carrera — Supervisión Académica';
    }
    if (isCoordinadorUser) {
      const nom = coordinadorCarreraNombre || 'Licenciatura';
      return `Coordinación Académica • ${nom} — Gestión y Supervisión de Grupos de ER`;
    }
    if (isSecretariaUser) {
      return 'Secretaría Académica — Control Documental y Actas';
    }
    if (isSecretariaGrupoUser) {
      return 'Secretaría de Grupo — Control Documental y Actas';
    }
    if (isDocenteUser) {
      if (todosMisGrupos.length > 0) {
        const gruposTexto = todosMisGrupos
          .map((g, idx) => {
            const nrc = g.curso?.NRC;
            if (!nrc) return null;
            const nombre = g.curso?.Nombre || 'Experiencia Recepcional';
            const sec = g.curso?.Seccion || idx + 1;
            return `NRC ${nrc} - ${nombre} - Sección ${sec}`;
          })
          .filter(Boolean)
          .join(' • ');
        return `Grupo(s) a cargo: ${gruposTexto}`;
      }
      return 'Experiencia Recepcional — Sin grupos asignados en el periodo actual';
    }
    return 'Experiencia Recepcional';
  }, [
    isAdministradorUser,
    isDirectorUser,
    isJefeCarreraUser,
    jefeCarreraNombre,
    isCoordinadorUser,
    coordinadorCarreraNombre,
    isSecretariaUser,
    isSecretariaGrupoUser,
    isDocenteUser,
    todosMisGrupos,
  ]);

  const esTrabajoVinculado = (trabajo?: TrabajoRecepcional | null): boolean => {
    const userNum = String(user?.numeroPersonal ?? '').trim();
    if (!userNum || !trabajo) return false;
    if (String(trabajo.registradoPorNumeroPersonal ?? '').trim() === userNum) return true;
    const enComite = (trabajo.academicos || trabajo.ParticipantesTrabajos || []).some((p: any) => {
      const num = String(p.Academico?.Numero_Personal ?? p.Numero_Personal ?? '').trim();
      return num === userNum;
    });
    if (enComite) return true;
    return (trabajo.estudiantes || trabajo.EstudianteTrabajos || []).some((e: any) => {
      const mat = String(e.Matricula ?? e.Estudiante?.Matricula ?? '').trim().toUpperCase();
      return mat !== '' && misMatriculasEstudiantes.has(mat);
    });
  };

  return {
    subtituloVista,
    trabajos: filter.filteredAndSortedTrabajos,
    rawTrabajos: trabajos,
    totalCount: filter.statusCounts.todos,
    isLoading,
    isError,
    error,
    searchTerm: filter.searchTerm,
    setSearchTerm: filter.setSearchTerm,
    statusFilter: filter.statusFilter,
    setStatusFilter: filter.setStatusFilter,
    statusCounts: filter.statusCounts,
    carreraFilter: filter.carreraFilter,
    setCarreraFilter: filter.setCarreraFilter,
    carreraOptions: filter.carreraOptions,
    grupoFilter: filter.grupoFilter,
    setGrupoFilter: filter.setGrupoFilter,
    grupoOptions: filter.grupoOptions,
    totalCarreraCount: filter.totalCarreraCount,
    turnoFilter: filter.turnoFilter,
    setTurnoFilter: filter.setTurnoFilter,
    turnoOptions: filter.turnoOptions,
    totalRoleCount: filter.totalRoleCount,
    isDocenteUser,
    sortField: filter.sortField,
    sortOrder: filter.sortOrder,
    handleSort: filter.handleSort,

    activeTab,
    setActiveTab,
    isCoordinadorUser,
    coordinadorCarreraNombre,
    totalGruposCarrera: gruposCoordinadorActual.length,

    isDetalleModalOpen: modals.isDetalleModalOpen,
    trabajoParaDetalle:
      modals.trabajoParaDetalle
        ? trabajos.find((t) => t.Id_TrabajoR === modals.trabajoParaDetalle?.Id_TrabajoR) ||
          modals.trabajoParaDetalle
        : null,
    handleAbrirDetalle: modals.handleAbrirDetalle,
    handleCerrarDetalle: modals.handleCerrarDetalle,

    handleEnviar: mutations.handleEnviar,
    handleEliminar: (id: number) => {
      mutations.handleEliminar(id);
    },
    handleEditar: modals.handleEditar,
    handleRegistrar: modals.handleRegistrar,
    handleAceptar: mutations.handleAceptar,
    handleRechazar: modals.handleAbrirRechazar,
    handleAbrirRechazar: modals.handleAbrirRechazar,
    handleCerrarRechazar: modals.handleCerrarRechazar,
    handleSolicitarConfirmacionRechazo: (motivo: string) =>
      mutations.handleSolicitarConfirmacionRechazo(modals.trabajoParaRechazar, motivo),
    isRechazarModalOpen: modals.isRechazarModalOpen,
    trabajoParaRechazar: modals.trabajoParaRechazar,

    handleAbrirVerMotivo: modals.handleAbrirVerMotivo,
    handleCerrarVerMotivo: modals.handleCerrarVerMotivo,
    isVerMotivoModalOpen: modals.isVerMotivoModalOpen,
    trabajoParaVerMotivo: modals.trabajoParaVerMotivo
      ? trabajos.find((t) => t.Id_TrabajoR === modals.trabajoParaVerMotivo?.Id_TrabajoR) ||
        modals.trabajoParaVerMotivo
      : null,

    handleAbrirDocumentos: modals.handleAbrirDocumentos,
    handleCerrarDocumentos: modals.handleCerrarDocumentos,
    isDocumentosModalOpen: modals.isDocumentosModalOpen,
    trabajoParaDocumentos: modals.trabajoParaDocumentos
      ? trabajos.find((t) => t.Id_TrabajoR === modals.trabajoParaDocumentos?.Id_TrabajoR) ||
        modals.trabajoParaDocumentos
      : null,

    handleGenerarActa: modals.handleAbrirGenerarActa,
    isGenerarActaModalOpen: modals.isGenerarActaModalOpen,
    trabajoParaActa: modals.trabajoParaActa,
    handleCerrarGenerarActa: modals.handleCerrarGenerarActa,
    handleGenerarActaSubmit: (payload: { tomo: string; numeroFolio: string; folio: string }) =>
      mutations.handleGenerarActaSubmit(modals.trabajoParaActa, payload),

    handleAbrirAsignarFolio: modals.handleAbrirAsignarFolio,
    handleCerrarAsignarFolio: modals.handleCerrarAsignarFolio,
    isAsignarFolioModalOpen: modals.isAsignarFolioModalOpen,
    trabajoParaAsignarFolio: modals.trabajoParaAsignarFolio
      ? trabajos.find((t) => t.Id_TrabajoR === modals.trabajoParaAsignarFolio?.Id_TrabajoR) ||
        modals.trabajoParaAsignarFolio
      : null,
    handleAsignarFolioSubmit: (payload: { tomo: number; numeroFolio: number }) =>
      mutations.handleAsignarFolioSubmit(modals.trabajoParaAsignarFolio, payload),

    handleAbrirFinalizar: modals.handleAbrirFinalizar,
    handleCerrarFinalizar: modals.handleCerrarFinalizar,
    isFinalizarModalOpen: modals.isFinalizarModalOpen,
    trabajoParaFinalizar: modals.trabajoParaFinalizar,
    handleFinalizarSubmit: (payload: {
      tomo?: string | number | null;
      numeroFolio?: string | number | null;
      folio: string;
      resultado: string;
    }) => mutations.handleFinalizarSubmit(modals.trabajoParaFinalizar, payload),

    isSending: mutations.isSending,
    isDeleting: mutations.isDeleting,
    isValidating: mutations.isValidating,
    isRejecting: mutations.isRejecting,
    isGenerandoActa: mutations.isGenerandoActa,
    isFinalizando: mutations.isFinalizando,
    isAsignandoFolio: mutations.isAsignandoFolio,
    isSaving: mutations.isSaving,
    refetch,

    isModalOpen: modals.isModalOpen,
    trabajoToEdit: modals.trabajoToEdit,
    handleCloseModal: modals.handleCloseModal,
    handleSaveTrabajo: (payload: GuardarTrabajoPayload) =>
      mutations.handleSaveTrabajo(payload, modals.trabajoToEdit),

    confirmDialog: modals.confirmDialog,
    handleCloseConfirmDialog: modals.handleCloseConfirmDialog,

    isAdministradorUser,
    userIsDirectivo,
    isDirectorUser,
    isSecretariaUser,
    isSecretariaGrupoUser,
    isJefeCarreraUser,
    jefeCarreraId,
    jefeCarreraNombre,
    userNumeroPersonal: user?.numeroPersonal,
    tieneGruposERActivos,
    canSeeBorradores,
    userCanRegistrar,
    userCanRecibirDocumentos,
    canAdministrarDocumentosTrabajo: (trabajo?: TrabajoRecepcional | null) =>
      canAdministrarDocumentos(
        user,
        trabajo?.EstadoListum?.EstadoNombre || trabajo?.EstadoLista?.EstadoNombre
      ),
    userCanGenerarActa,
    userCanFinalizarTrabajo,
    userCanValidarTrabajo,
    userCanEnviarAFacultad,
    handleEnviarAFacultad: mutations.handleEnviarAFacultad,
    estaEnviadoAFacultad: mutations.estaEnviadoAFacultad,
    userCanGenerarConstancia,
    handleSolicitarConstancia: mutations.handleSolicitarConstancia,

    canEditarTrabajo: (estado?: string, trabajo?: TrabajoRecepcional | null) =>
      canEditarTrabajo(user, estado, esTrabajoVinculado(trabajo)),
    canEliminarTrabajo: (estado?: string, trabajo?: TrabajoRecepcional | null) =>
      canEliminarTrabajo(user, estado, esTrabajoVinculado(trabajo)),
    canEnviarTrabajo: (estado?: string, trabajo?: TrabajoRecepcional | null) =>
      canEnviarARecepcion(user, estado, esTrabajoVinculado(trabajo)),
    canRechazarTrabajo: (estado?: string) => canRechazarTrabajo(user, estado),
    canVerMotivoRechazo: (trabajo?: TrabajoRecepcional | null) =>
      canVerMotivoRechazoTrabajo(user, trabajo),
  };
};
