import React, { useState, useMemo, Suspense, lazy } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  FolderGit2,
  Search,
  Filter,
  Plus,
  Eye,
  Edit3,
  Trash2,
  RefreshCw,
  Calendar,
  BookOpen,
  UserCheck,
  GraduationCap,
  RotateCcw,
} from 'lucide-react';
import {
  trabajoService,
  type GuardarTrabajoPayload,
} from '@/services/trabajos/trabajoService';
import { cursoService } from '@/services/cursos/cursoService';
import { academicoService } from '@/services/academicos/academicoService';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';
import { useAuth } from '@/context/AuthContext';
import {
  canAccederModuloAdmin,
  canEditarTrabajo,
  canEliminarTrabajo,
  canEnviarARecepcion,
  canFinalizarTrabajo,
  canGenerarConstancia,
  canRecibirDocumentos,
  canRechazarTrabajo,
  canRegistrarTrabajo,
  canValidarTrabajo,
  canVerMotivoRechazoTrabajo,
  isSecretariaGrupo,
  normalizeEstadoNombre,
} from '@/utils/roleUtils';
import { formatFolioDisplay, tieneFolioAsignado } from '@/utils/folioUtils';
import { CARRERAS_OPCIONES } from '@/presentation/views/profesor/constants/trabajoCatalogos';
import { ConfirmDialog } from '@/presentation/components/ConfirmDialog';
import { PaginationControls } from '@/presentation/components/PaginationControls';
import { documentoService } from '@/services/documentos/documentoService';
import { QUERY_STALE_TIME } from '@/config/queryConfig';

const TrabajoModalForm = lazy(() =>
  import('@/presentation/views/profesor/TrabajoModalForm').then((m) => ({
    default: m.TrabajoModalForm,
  }))
);
const TrabajoDetalleModal = lazy(() =>
  import('@/presentation/views/profesor/TrabajoDetalleModal').then((m) => ({
    default: m.TrabajoDetalleModal,
  }))
);

export const HistorialTrabajosSubmodule: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const puedeRegistrar = canRegistrarTrabajo(user);
  const puedeGenerarConstancia = canGenerarConstancia(user);
  const puedeRecibirDocs = canRecibirDocumentos(user);
  const puedeValidar = canValidarTrabajo(user);
  const puedeFinalizar = canFinalizarTrabajo(user);
  const esSecGrupo = isSecretariaGrupo(user);

  const [searchTerm, setSearchTerm] = useState('');
  const [cursoFilter, setCursoFilter] = useState<number | 'todos'>('todos');
  const [periodoFilter, setPeriodoFilter] = useState<number | 'todos'>('todos');
  const [profesorFilter, setProfesorFilter] = useState<string>('todos');
  const [carreraFilter, setCarreraFilter] = useState<number | 'todas'>('todas');
  const [estadoFilter, setEstadoFilter] = useState<string>('todos');
  const [serverPage, setServerPage] = useState<number>(1);
  const [localPage, setLocalPage] = useState<number>(1);
  const [localPageSize, setLocalPageSize] = useState<number>(25);

  const estadoNombreToId = (nombre: string): number | undefined => {
    if (nombre === 'Borrador') return 1;
    if (nombre === 'En recepción') return 2;
    if (nombre === 'Pendiente de validación') return 3;
    if (nombre === 'Validado') return 4;
    if (nombre === 'Finalizado') return 5;
    return undefined;
  };

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [trabajoToEdit, setTrabajoToEdit] = useState<TrabajoRecepcional | null>(null);
  const [trabajoDetalle, setTrabajoDetalle] = useState<TrabajoRecepcional | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<{
    isOpen: boolean;
    trabajo: TrabajoRecepcional | null;
  }>({
    isOpen: false,
    trabajo: null,
  });

  const {
    data: trabajosPaginados,
    isLoading: isLoadingTrabajos,
    refetch: refetchTrabajos,
  } = useQuery({
    queryKey: ['admin-historial-trabajos', serverPage],
    queryFn: () => trabajoService.getTrabajosPaginados({ page: serverPage, limit: 100 }),
    staleTime: QUERY_STALE_TIME.OPERATIONAL,
  });

  const trabajos = useMemo(() => trabajosPaginados?.trabajos ?? [], [trabajosPaginados]);
  const serverPagination = trabajosPaginados?.pagination;

  const { data: estadisticasSql } = useQuery({
    queryKey: [
      'admin-trabajos-estadisticas',
      carreraFilter,
      estadoFilter,
      cursoFilter,
      periodoFilter,
    ],
    queryFn: () =>
      trabajoService.getEstadisticasReportes({
        Id_Carrera: carreraFilter !== 'todas' ? Number(carreraFilter) : undefined,
        Id_Estado: estadoNombreToId(estadoFilter),
        Id_Curso: cursoFilter !== 'todos' ? Number(cursoFilter) : undefined,
        Id_Periodo: periodoFilter !== 'todos' ? Number(periodoFilter) : undefined,
      }),
    staleTime: QUERY_STALE_TIME.OPERATIONAL,
    retry: false,
  });

  const { data: grupos = [] } = useQuery({
    queryKey: ['admin-grupos-clase'],
    queryFn: () => cursoService.getCursosConDetalles(),
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const { data: periodos = [] } = useQuery({
    queryKey: ['periodos-escolares'],
    queryFn: () => cursoService.getPeriodos(),
    staleTime: QUERY_STALE_TIME.STATIC_CATALOG,
  });

  const { data: academicos = [] } = useQuery({
    queryKey: ['academicos'],
    queryFn: () => academicoService.getAcademicos(),
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const saveTrabajoMutation = useMutation({
    mutationFn: async (payload: GuardarTrabajoPayload) => {
      if (trabajoToEdit) {
        return trabajoService.actualizarTrabajo(trabajoToEdit.Id_TrabajoR, payload);
      }
      return trabajoService.crearTrabajo(payload);
    },
    onSuccess: () => {
      toast.success(
        trabajoToEdit
          ? 'Trabajo recepcional actualizado exitosamente'
          : 'Trabajo recepcional registrado exitosamente'
      );
      queryClient.invalidateQueries({ queryKey: ['admin-historial-trabajos'] });
      queryClient.invalidateQueries({ queryKey: ['trabajos'] });
      setIsFormModalOpen(false);
      setTrabajoToEdit(null);
    },
    onError: (err: any) => {
      toast.error('Error al guardar el trabajo recepcional', {
        description: err.response?.data?.detalle || err.message,
      });
    },
  });

  const deleteTrabajoMutation = useMutation({
    mutationFn: (id: number) => trabajoService.eliminarTrabajo(id),
    onSuccess: () => {
      toast.success('Trabajo recepcional eliminado del sistema');
      queryClient.invalidateQueries({ queryKey: ['admin-historial-trabajos'] });
      queryClient.invalidateQueries({ queryKey: ['trabajos'] });
      setConfirmDelete({ isOpen: false, trabajo: null });
      setTrabajoDetalle(null);
    },
    onError: (err: any) => {
      toast.error('No se pudo eliminar el trabajo recepcional', {
        description: err.response?.data?.detalle || err.message,
      });
      setConfirmDelete({ isOpen: false, trabajo: null });
    },
  });

  // Mapa auxiliar: Matrícula -> Grupos de clase en los que está inscrito el alumno
  const matriculaToGruposMap = useMemo(() => {
    const map = new Map<
      string,
      Array<{
        idCurso: number;
        nrc: string;
        nombreCurso: string;
        seccion: number;
        idPeriodo?: number | null;
        periodoNomenclatura?: string;
        profesorNumeroPersonal?: string;
      }>
    >();

    grupos.forEach((g) => {
      const idCurso = g.curso.Id_Curso;
      const nrc = g.curso.NRC;
      const nombreCurso = g.curso.Nombre || 'Experiencia Recepcional';
      const seccion = g.curso.Seccion || 1;
      const idPeriodo = g.curso.Id_Periodo ?? g.periodo?.Id_Periodo ?? null;
      const periodoNomenclatura = g.periodo?.Nomenclatura;
      const profesorNumeroPersonal = g.profesor?.Numero_Personal
        ? String(g.profesor.Numero_Personal).trim()
        : undefined;

      g.estudiantes.forEach((est) => {
        const key = String(est.Matricula || '').trim().toLowerCase();
        if (!key) return;
        const prev = map.get(key) || [];
        prev.push({
          idCurso,
          nrc,
          nombreCurso,
          seccion,
          idPeriodo,
          periodoNomenclatura,
          profesorNumeroPersonal,
        });
        map.set(key, prev);
      });
    });

    return map;
  }, [grupos]);

  // Resolver Curso(s) y Periodo(s) vinculados a un Trabajo Recepcional
  const getTrabajoContextoEscolar = (trabajo: TrabajoRecepcional) => {
    const estList = trabajo.estudiantes || trabajo.EstudianteTrabajos || [];
    const matriculas = estList
      .map((e: any) =>
        String(e.Matricula || e.Estudiante?.Matricula || '')
          .trim()
          .toLowerCase()
      )
      .filter(Boolean);

    const cursosVinculados: Array<{
      idCurso: number;
      nrc: string;
      nombreCurso: string;
      seccion: number;
      idPeriodo?: number | null;
      periodoNomenclatura?: string;
      profesorNumeroPersonal?: string;
    }> = [];

    matriculas.forEach((mat) => {
      const asociados = matriculaToGruposMap.get(mat) || [];
      asociados.forEach((asoc) => {
        if (!cursosVinculados.some((c) => c.idCurso === asoc.idCurso)) {
          cursosVinculados.push(asoc);
        }
      });
    });

    // Determinar periodo por fecha de defensa si no hay curso explícito
    let periodoPorFecha: { Id_Periodo: number; Nomenclatura: string } | null = null;
    const fechaRef = (trabajo.Fecha_defensa || trabajo.Fecha_Cambio_Estado || '').split('T')[0];
    if (fechaRef) {
      const foundPeriodo = periodos.find(
        (p) => fechaRef >= p.Fecha_inicio && fechaRef <= p.Fecha_fin
      );
      if (foundPeriodo) {
        periodoPorFecha = {
          Id_Periodo: foundPeriodo.Id_Periodo,
          Nomenclatura: foundPeriodo.Nomenclatura,
        };
      }
    }

    return {
      cursosVinculados,
      periodoPorFecha,
    };
  };

  // Filtrado integral por Curso, Periodo, Profesor, Carrera, Estado y Texto
  const filteredTrabajos = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();

    return trabajos.filter((t) => {
      const { cursosVinculados, periodoPorFecha } = getTrabajoContextoEscolar(t);

      if (cursoFilter !== 'todos') {
        const perteneceAlCurso = cursosVinculados.some(
          (c) => Number(c.idCurso) === Number(cursoFilter)
        );
        if (!perteneceAlCurso) return false;
      }

      if (periodoFilter !== 'todos') {
        const matchPeriodoCurso = cursosVinculados.some(
          (c) => Number(c.idPeriodo) === Number(periodoFilter)
        );
        const matchPeriodoFecha =
          periodoPorFecha && Number(periodoPorFecha.Id_Periodo) === Number(periodoFilter);
        if (!matchPeriodoCurso && !matchPeriodoFecha) return false;
      }

      if (profesorFilter !== 'todos') {
        const targetProf = String(profesorFilter).trim();
        const participantes = t.academicos || t.ParticipantesTrabajos || [];
        const enComite = participantes.some((p: any) => {
          const num = String(p.Numero_Personal ?? p.Academico?.Numero_Personal ?? '').trim();
          return num === targetProf;
        });
        const esTitularCurso = cursosVinculados.some(
          (c) => c.profesorNumeroPersonal === targetProf
        );
        if (!enComite && !esTitularCurso) return false;
      }

      if (carreraFilter !== 'todas') {
        const cId = t.Id_Carrera ?? t.Carrera?.Id_Carrera;
        if (Number(cId) !== Number(carreraFilter)) return false;
      }

      if (estadoFilter !== 'todos') {
        const estNorm = normalizeEstadoNombre(
          t.EstadoListum?.EstadoNombre || t.EstadoLista?.EstadoNombre
        );
        if (estNorm !== estadoFilter) return false;
      }

      if (!term) return true;
      const matchTitulo = String(t.Titulo || '').toLowerCase().includes(term);
      const matchModalidad = String(t.Modalidad || '').toLowerCase().includes(term);
      const matchFolio = formatFolioDisplay(t).toLowerCase().includes(term);

      const estList = t.estudiantes || t.EstudianteTrabajos || [];
      const matchEstudiante = estList.some((e: any) => {
        const est = e.Estudiante || e;
        return (
          String(est.NombreCompleto || '').toLowerCase().includes(term) ||
          String(est.Matricula || '').toLowerCase().includes(term)
        );
      });

      const partList = t.academicos || t.ParticipantesTrabajos || [];
      const matchAcademico = partList.some((p: any) => {
        const ac = p.Academico || p;
        const full = `${ac.Nombre || ''} ${ac.ApellidoP || ''} ${ac.ApellidoM || ''}`.toLowerCase();
        return full.includes(term);
      });

      return matchTitulo || matchModalidad || matchFolio || matchEstudiante || matchAcademico;
    });
  }, [
    trabajos,
    searchTerm,
    cursoFilter,
    periodoFilter,
    profesorFilter,
    carreraFilter,
    estadoFilter,
    matriculaToGruposMap,
    periodos,
  ]);

  const handleLimpiarFiltros = () => {
    setSearchTerm('');
    setCursoFilter('todos');
    setPeriodoFilter('todos');
    setProfesorFilter('todos');
    setCarreraFilter('todas');
    setEstadoFilter('todos');
  };

  const renderEstadoBadge = (trabajo: TrabajoRecepcional) => {
    const estado = normalizeEstadoNombre(
      trabajo.EstadoListum?.EstadoNombre || trabajo.EstadoLista?.EstadoNombre
    );
    if (estado === 'Finalizado') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-200 text-slate-800 font-bold text-xs">
          Finalizado
        </span>
      );
    }
    if (estado === 'Validado') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs">
          Validado
        </span>
      );
    }
    if (estado === 'Pendiente de validación') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 font-bold text-xs">
          Pendiente de validación
        </span>
      );
    }
    if (estado === 'En recepción') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-blue-100 text-[#003882] font-bold text-xs">
          En recepción
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-bold text-xs">
        Borrador
      </span>
    );
  };

  const hayFiltrosActivos =
    cursoFilter !== 'todos' ||
    periodoFilter !== 'todos' ||
    profesorFilter !== 'todos' ||
    carreraFilter !== 'todas' ||
    estadoFilter !== 'todos' ||
    searchTerm.trim() !== '';

  if (!canAccederModuloAdmin(user)) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2 text-left">
            <Filter className="w-4 h-4 text-[#003882]" />
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wider">
              Filtros de Consulta Histórica (Curso, Periodo y Profesor)
            </h3>
          </div>

          <div className="flex items-center gap-2">
            {hayFiltrosActivos && (
              <button
                type="button"
                onClick={handleLimpiarFiltros}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-300 text-xs font-bold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpiar filtros</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => refetchTrabajos()}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              title="Actualizar historial"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            {puedeRegistrar && (
              <button
                type="button"
                onClick={() => {
                  setTrabajoToEdit(null);
                  setIsFormModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00873e] hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Registrar Trabajo</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3 text-left">
          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1">
              <BookOpen className="w-3.5 h-3.5 text-[#003882]" />
              <span>Curso / Grupo (NRC)</span>
            </label>
            <select
              value={cursoFilter}
              onChange={(e) =>
                setCursoFilter(e.target.value === 'todos' ? 'todos' : Number(e.target.value))
              }
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003882]"
            >
              <option value="todos">Todos los cursos (NRCs)</option>
              {grupos.map((g) => (
                <option key={g.curso.Id_Curso} value={g.curso.Id_Curso}>
                  NRC {g.curso.NRC} - Sec. {g.curso.Seccion || 1} (
                  {g.carrera?.NombreCarrera || g.curso.Nombre})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1">
              <Calendar className="w-3.5 h-3.5 text-[#00873e]" />
              <span>Periodo Escolar</span>
            </label>
            <select
              value={periodoFilter}
              onChange={(e) =>
                setPeriodoFilter(e.target.value === 'todos' ? 'todos' : Number(e.target.value))
              }
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00873e]"
            >
              <option value="todos">Todos los periodos</option>
              {periodos.map((p) => (
                <option key={p.Id_Periodo} value={p.Id_Periodo}>
                  {p.Nomenclatura}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1">
              <UserCheck className="w-3.5 h-3.5 text-amber-700" />
              <span>Profesor (Comité o Curso)</span>
            </label>
            <select
              value={profesorFilter}
              onChange={(e) => setProfesorFilter(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003882]"
            >
              <option value="todos">Todos los profesores</option>
              {academicos.map((ac) => (
                <option key={String(ac.Numero_Personal)} value={String(ac.Numero_Personal)}>
                  {`${ac.Nombre} ${ac.ApellidoP} ${ac.ApellidoM || ''}`.trim()}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1">
              <GraduationCap className="w-3.5 h-3.5 text-indigo-700" />
              <span>Licenciatura</span>
            </label>
            <select
              value={carreraFilter}
              onChange={(e) =>
                setCarreraFilter(e.target.value === 'todas' ? 'todas' : Number(e.target.value))
              }
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800"
            >
              <option value="todas">Todas las licenciaturas</option>
              {CARRERAS_OPCIONES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase mb-1">
              <FolderGit2 className="w-3.5 h-3.5 text-slate-600" />
              <span>Estado del Trabajo</span>
            </label>
            <select
              value={estadoFilter}
              onChange={(e) => setEstadoFilter(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800"
            >
              <option value="todos">Todos los estados</option>
              <option value="Borrador">Borrador</option>
              <option value="En recepción">En recepción</option>
              <option value="Pendiente de validación">Pendiente de validación</option>
              <option value="Validado">Validado</option>
              <option value="Finalizado">Finalizado</option>
            </select>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar en el historial por título del trabajo, estudiante, matrícula, modalidad o tomo/folio..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003882]"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
        <p className="text-xs font-bold text-slate-600">
          Mostrando <span className="text-slate-900 font-extrabold">{filteredTrabajos.length}</span>{' '}
          de <span className="text-slate-900 font-extrabold">{serverPagination?.total ?? trabajos.length}</span> trabajos
          recepcionales registrados
        </p>

        {estadisticasSql && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#003882] border border-blue-200 font-bold">
              Total filtrado (SQL): {estadisticasSql.totalTrabajos}
            </span>
            {(estadisticasSql.porEstado || []).slice(0, 5).map((item, idx) => {
              const label = item.EstadoNombre || item.estado || 'Estado';
              const val = item.total ?? item.count ?? 0;
              return (
                <span
                  key={`${label}-${idx}`}
                  className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-semibold"
                >
                  {label}: {val}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {serverPagination && serverPagination.totalPages > 1 && (
        <div className="flex items-center justify-between bg-blue-50/70 border border-blue-200 rounded-xl px-4 py-2 text-xs text-[#003882]">
          <span className="font-semibold">
            Bloque de servidor: página {serverPagination.page} de {serverPagination.totalPages} ({serverPagination.total} totales)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={serverPage <= 1}
              onClick={() => {
                setServerPage((p) => Math.max(1, p - 1));
                setLocalPage(1);
              }}
              className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 font-bold disabled:opacity-40 cursor-pointer"
            >
              Bloque anterior
            </button>
            <button
              type="button"
              disabled={serverPage >= serverPagination.totalPages}
              onClick={() => {
                setServerPage((p) => p + 1);
                setLocalPage(1);
              }}
              className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 font-bold disabled:opacity-40 cursor-pointer"
            >
              Siguiente bloque
            </button>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100/90 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
                <th className="py-3.5 px-4">Folio / Libro</th>
                <th className="py-3.5 px-4">Trabajo Recepcional y Estudiante(s)</th>
                <th className="py-3.5 px-4">Curso (NRC) y Periodo</th>
                <th className="py-3.5 px-4">Comité Académico</th>
                <th className="py-3.5 px-4">Estado</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 text-xs sm:text-sm">
              {isLoadingTrabajos ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    Cargando historial completo de trabajos recepcionales...
                  </td>
                </tr>
              ) : filteredTrabajos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 italic">
                    No se encontraron trabajos recepcionales con los filtros de curso, periodo o
                    profesor seleccionados.
                  </td>
                </tr>
              ) : (
                filteredTrabajos
                  .slice(
                    (Math.min(localPage, Math.max(1, Math.ceil(filteredTrabajos.length / localPageSize))) - 1) *
                      localPageSize,
                    Math.min(localPage, Math.max(1, Math.ceil(filteredTrabajos.length / localPageSize))) *
                      localPageSize
                  )
                  .map((t) => {
                  const { cursosVinculados, periodoPorFecha } = getTrabajoContextoEscolar(t);
                  const estudiantes = t.estudiantes || t.EstudianteTrabajos || [];
                  const participantes = t.academicos || t.ParticipantesTrabajos || [];
                  const externos =
                    t.participantesExternos || t.ParticipantesExternosTrabajos || [];

                  return (
                    <tr
                      key={t.Id_TrabajoR}
                      className="hover:bg-slate-50/80 transition-colors align-top"
                    >
                      <td className="py-4 px-4 whitespace-nowrap">
                        {tieneFolioAsignado(t) ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-200/80 text-slate-800 font-bold text-xs">
                            {formatFolioDisplay(t)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Pendiente</span>
                        )}
                      </td>

                      <td className="py-4 px-4 max-w-md space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-[#003882] font-bold text-[10.5px] border border-blue-200">
                            {t.Modalidad}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10.5px]">
                            {t.Carrera?.NombreCarrera || 'FEI'}
                          </span>
                        </div>

                        <p className="font-extrabold text-slate-900 leading-snug">{t.Titulo}</p>

                        {estudiantes.length > 0 && (
                          <div className="space-y-0.5 pt-0.5">
                            {estudiantes.map((e: any, idx: number) => {
                              const est = e.Estudiante || e;
                              return (
                                <p
                                  key={est.Matricula || idx}
                                  className="text-xs text-slate-600 font-medium"
                                >
                                  <span className="font-bold text-slate-700">Alumno:</span>{' '}
                                  {est.NombreCompleto}{' '}
                                  <span className="font-mono text-[11px] text-[#003882]">
                                    ({est.Matricula})
                                  </span>
                                </p>
                              );
                            })}
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        {cursosVinculados.length > 0 ? (
                          <div className="space-y-1">
                            {cursosVinculados.map((c) => (
                              <div key={c.idCurso} className="space-y-0.5">
                                <span className="inline-flex items-center px-2 py-0.5 rounded bg-blue-50 text-[#003882] font-mono font-bold text-xs border border-blue-200">
                                  NRC {c.nrc} (Sec. {c.seccion})
                                </span>
                                {c.periodoNomenclatura && (
                                  <p className="text-[11px] font-semibold text-[#00873e]">
                                    {c.periodoNomenclatura}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : periodoPorFecha ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#00873e] font-bold text-xs border border-emerald-200">
                            {periodoPorFecha.Nomenclatura}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Sin curso vinculado</span>
                        )}
                      </td>

                      <td className="py-4 px-4">
                        <div className="space-y-1">
                          {participantes.map((p: any, idx: number) => {
                            const rol =
                              p.RolDeParticipacion?.NombreRol ||
                              p.Rol_de_participacion?.NombreRol ||
                              'Integrante';
                            const nom = `${p.Academico?.Nombre || ''} ${
                              p.Academico?.ApellidoP || ''
                            } ${p.Academico?.ApellidoM || ''}`.trim();
                            return (
                              <p key={p.Id_Participacion || idx} className="text-xs text-slate-700">
                                <span className="font-bold text-slate-900">{rol}:</span> {nom}
                              </p>
                            );
                          })}
                          {externos.map((pe: any, idx: number) => {
                            const ext = pe.ParticipanteExterno || pe;
                            const rol =
                              pe.RolDeParticipacion?.NombreRol ||
                              pe.Rol_de_participacion?.NombreRol ||
                              'Codirector';
                            const nom = `${ext.Nombre || ''} ${ext.ApellidoP || ''} ${
                              ext.ApellidoM || ''
                            }`.trim();
                            return (
                              <p
                                key={pe.Id_ParticipanteExtTrabajo || `ext-${idx}`}
                                className="text-xs text-sky-900 flex items-center gap-1 flex-wrap"
                              >
                                <span className="font-bold">{rol}:</span> {nom}
                                <span className="px-1.5 py-0.2 rounded bg-sky-100 text-sky-800 border border-sky-200 text-[9.5px] font-bold">
                                  Externo
                                </span>
                              </p>
                            );
                          })}
                          {participantes.length === 0 && externos.length === 0 && (
                            <span className="text-xs text-slate-400 italic">Sin comité</span>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">{renderEstadoBadge(t)}</td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setTrabajoDetalle(t)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                            title="Ver detalle completo"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Detalle</span>
                          </button>

                          {canEditarTrabajo(
                            user,
                            t.EstadoListum?.EstadoNombre || t.EstadoLista?.EstadoNombre,
                            true
                          ) && (
                            <button
                              type="button"
                              onClick={() => {
                                setTrabajoToEdit(t);
                                setIsFormModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#003882] font-semibold text-xs transition-colors cursor-pointer"
                              title="Editar trabajo recepcional"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>
                          )}

                          {canEliminarTrabajo(
                            user,
                            t.EstadoListum?.EstadoNombre || t.EstadoLista?.EstadoNombre,
                            true
                          ) && (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ isOpen: true, trabajo: t })}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-xs transition-colors cursor-pointer"
                              title="Eliminar trabajo recepcional"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Eliminar</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!isLoadingTrabajos && filteredTrabajos.length > 0 && (
          <PaginationControls
            currentPage={Math.min(
              localPage,
              Math.max(1, Math.ceil(filteredTrabajos.length / localPageSize))
            )}
            totalPages={Math.max(1, Math.ceil(filteredTrabajos.length / localPageSize))}
            totalItems={filteredTrabajos.length}
            pageSize={localPageSize}
            onPageChange={setLocalPage}
            onPageSizeChange={(newSize) => {
              setLocalPageSize(newSize);
              setLocalPage(1);
            }}
            itemLabel="trabajos"
          />
        )}
      </div>

      {isFormModalOpen && (
        <Suspense fallback={null}>
          <TrabajoModalForm
            isOpen={isFormModalOpen}
            onClose={() => {
              setIsFormModalOpen(false);
              setTrabajoToEdit(null);
            }}
            onSave={async (payload) => {
              await saveTrabajoMutation.mutateAsync(payload);
            }}
            trabajoToEdit={trabajoToEdit}
            existingTrabajos={trabajos}
            isLoading={saveTrabajoMutation.isPending}
          />
        </Suspense>
      )}

      {!!trabajoDetalle && (
        <Suspense fallback={null}>
          <TrabajoDetalleModal
            isOpen={!!trabajoDetalle}
            onClose={() => setTrabajoDetalle(null)}
            trabajo={trabajoDetalle}
            openedFromTab="todos"
            isSecretariaGrupoUser={esSecGrupo}
            userCanRecibirDocumentos={puedeRecibirDocs}
            userCanValidarTrabajo={puedeValidar}
            userCanFinalizarTrabajo={puedeFinalizar}
            userCanGenerarConstancia={puedeGenerarConstancia}
            canEditarTrabajo={(estado) => canEditarTrabajo(user, estado, true)}
            canEliminarTrabajo={(estado) => canEliminarTrabajo(user, estado, true)}
            canEnviarTrabajo={(estado) => canEnviarARecepcion(user, estado, true)}
            canRechazarTrabajo={(estado) => canRechazarTrabajo(user, estado)}
            canVerMotivoRechazo={(trab) => canVerMotivoRechazoTrabajo(user, trab)}
            estaEnviadoAFacultad={() => false}
            onSolicitarConstancia={async (trab, part) => {
              try {
                const directorEnTurno = await documentoService.getDirectorEnTurnoVigente();
                if (!directorEnTurno) {
                  toast.error('No se encontró un Director en Turno vigente para firmar la constancia');
                  return;
                }
                const { generarConstanciaParticipacionPDF } = await import(
                  '@/services/documentos/constanciaGenerator'
                );
                await generarConstanciaParticipacionPDF(trab, part, directorEnTurno);
                toast.success('Constancia generada correctamente');
              } catch (error: any) {
                toast.error('No fue posible generar la constancia PDF', {
                  description: error?.message,
                });
              }
            }}
            onAbrirVerMotivo={() => {}}
            onAbrirDocumentos={() => {}}
            onEditar={(trab) => {
              setTrabajoDetalle(null);
              setTrabajoToEdit(trab);
              setIsFormModalOpen(true);
            }}
            onEliminar={(id) => {
              const found = trabajos.find((tr) => tr.Id_TrabajoR === id);
              if (found) {
                setConfirmDelete({ isOpen: true, trabajo: found });
              }
            }}
            onEnviar={() => {}}
            onEnviarAFacultad={() => {}}
            onAceptar={() => {}}
            onAbrirRechazar={() => {}}
            onAbrirFinalizar={() => {}}
          />
        </Suspense>
      )}

      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        title="Eliminar Trabajo Recepcional"
        message={`¿Está seguro de que desea eliminar el trabajo recepcional "${confirmDelete.trabajo?.Titulo}"? Esta acción no se puede deshacer.`}
        confirmText="Sí, eliminar trabajo"
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => {
          if (confirmDelete.trabajo) {
            deleteTrabajoMutation.mutate(confirmDelete.trabajo.Id_TrabajoR);
          }
        }}
        onCancel={() => setConfirmDelete({ isOpen: false, trabajo: null })}
        isLoading={deleteTrabajoMutation.isPending}
      />
    </div>
  );
};
