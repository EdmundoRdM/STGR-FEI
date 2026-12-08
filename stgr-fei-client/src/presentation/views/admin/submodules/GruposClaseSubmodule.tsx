import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  BookOpen,
  Users,
  UserCheck,
  Calendar,
  Plus,
  Search,
  Edit3,
  Trash2,
  UserPlus,
  UserMinus,
  RefreshCw,
  X,
  Check,
  GraduationCap,
  CalendarRange,
} from 'lucide-react';
import { cursoService, type GuardarCursoPayload } from '@/services/cursos/cursoService';
import { academicoService } from '@/services/academicos/academicoService';
import { estudianteService } from '@/services/estudiantes/estudianteService';
import type { GrupoClaseAdmin } from '@/domain/models/curso.types';
import {
  describirOrigenVigencia,
  extraerErrorPeriodo,
  type PeriodoEscolarDTO,
  type PeriodoFormValues,
} from '@/domain/models/periodo.types';
import { CARRERAS_OPCIONES } from '@/presentation/views/profesor/constants/trabajoCatalogos';
import { ConfirmDialog } from '@/presentation/components/ConfirmDialog';
import { useAuth } from '@/context/AuthContext';
import { canAccederModuloAdmin } from '@/utils/roleUtils';
import { compararMatriculasDescendente } from '@/utils/matriculaUtils';
import { QUERY_STALE_TIME } from '@/config/queryConfig';
import { usePeriodosAdmin } from '@/controllers/hooks/usePeriodosAdmin';
import { PeriodosEscolaresPanel } from './periodos/PeriodosEscolaresPanel';
import { PeriodoFormModal } from './periodos/PeriodoFormModal';

export const GruposClaseSubmodule: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [carreraFilter, setCarreraFilter] = useState<number | 'todas'>('todas');
  const [periodoFilter, setPeriodoFilter] = useState<number | 'todos'>('todos');
  const [seccionFilter, setSeccionFilter] = useState<number | 'todas'>('todas');

  const [isGrupoModalOpen, setIsGrupoModalOpen] = useState(false);
  const [grupoToEdit, setGrupoToEdit] = useState<GrupoClaseAdmin | null>(null);
  const [grupoForm, setGrupoForm] = useState<GuardarCursoPayload>({
    NRC: '',
    Nombre: 'Experiencia Recepcional',
    Seccion: 1,
    Id_Periodo: 2,
    Id_Carrera: 1,
    Numero_Personal: '',
  });

  const [grupoParaAlumnos, setGrupoParaAlumnos] = useState<GrupoClaseAdmin | null>(null);
  const [alumnoSearchTerm, setAlumnoSearchTerm] = useState('');
  const [selectedMatriculas, setSelectedMatriculas] = useState<string[]>([]);

  const [confirmDeleteGrupo, setConfirmDeleteGrupo] = useState<{
    isOpen: boolean;
    grupo: GrupoClaseAdmin | null;
  }>({
    isOpen: false,
    grupo: null,
  });

  const [activeSection, setActiveSection] = useState<'grupos' | 'periodos'>('grupos');
  const [isPeriodoModalOpen, setIsPeriodoModalOpen] = useState(false);
  const [periodoToEdit, setPeriodoToEdit] = useState<PeriodoEscolarDTO | null>(null);
  const [confirmToggleEstadoPeriodo, setConfirmToggleEstadoPeriodo] =
    useState<PeriodoEscolarDTO | null>(null);
  const [confirmEliminarPeriodo, setConfirmEliminarPeriodo] =
    useState<PeriodoEscolarDTO | null>(null);
  const [confirmDesactivarReferenciado, setConfirmDesactivarReferenciado] = useState<{
    periodo: PeriodoEscolarDTO;
    totalCursos: number;
    detalle: string;
  } | null>(null);

  const {
    periodos: periodosAdmin,
    periodosActivos,
    periodoVigente: periodoVigenteAdmin,
    origenVigencia,
    isLoading: isLoadingPeriodosAdmin,
    savePeriodoMutation,
    cambiarEstadoMutation,
    eliminarPeriodoMutation,
    refetchAll: refetchPeriodosAdmin,
  } = usePeriodosAdmin();

  const {
    data: grupos = [],
    isLoading: isLoadingGrupos,
    refetch: refetchGrupos,
  } = useQuery({
    queryKey: ['admin-grupos-clase'],
    queryFn: () => cursoService.getCursosConDetalles(),
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const { data: periodos = [] } = useQuery({
    queryKey: ['periodos-escolares'],
    queryFn: () => cursoService.getPeriodos(),
    staleTime: QUERY_STALE_TIME.STATIC_CATALOG,
  });

  const { data: periodoActual } = useQuery({
    queryKey: ['periodo-actual'],
    queryFn: () => cursoService.getPeriodoActual(),
    staleTime: QUERY_STALE_TIME.STATIC_CATALOG,
  });

  const { data: academicos = [] } = useQuery({
    queryKey: ['academicos'],
    queryFn: () => academicoService.getAcademicos(),
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const { data: todosEstudiantes = [] } = useQuery({
    queryKey: ['estudiantes'],
    queryFn: () => estudianteService.getEstudiantes(),
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  // Sincronizar grupoParaAlumnos con datos frescos cuando cambia la query de grupos
  const grupoActivoAlumnos = useMemo(() => {
    if (!grupoParaAlumnos) return null;
    return (
      grupos.find((g) => g.curso.Id_Curso === grupoParaAlumnos.curso.Id_Curso) ||
      grupoParaAlumnos
    );
  }, [grupos, grupoParaAlumnos]);

  const saveGrupoMutation = useMutation({
    mutationFn: async (payload: GuardarCursoPayload) => {
      if (grupoToEdit) {
        return cursoService.actualizarCurso(grupoToEdit.curso.Id_Curso, payload);
      }
      return cursoService.crearCurso(payload);
    },
    onSuccess: () => {
      toast.success(
        grupoToEdit
          ? 'Grupo de clase actualizado correctamente'
          : 'Grupo de clase creado correctamente'
      );
      queryClient.invalidateQueries({ queryKey: ['admin-grupos-clase'] });
      setIsGrupoModalOpen(false);
      setGrupoToEdit(null);
    },
    onError: (err: any) => {
      toast.error('Error al guardar el grupo de clase', {
        description: err.response?.data?.detalle || err.message,
      });
    },
  });

  const deleteGrupoMutation = useMutation({
    mutationFn: (idCurso: number) => cursoService.eliminarCurso(idCurso),
    onSuccess: () => {
      toast.success('Grupo de clase eliminado');
      queryClient.invalidateQueries({ queryKey: ['admin-grupos-clase'] });
      setConfirmDeleteGrupo({ isOpen: false, grupo: null });
    },
    onError: (err: any) => {
      toast.error('Error al eliminar grupo', {
        description: err.response?.data?.detalle || err.message,
      });
      setConfirmDeleteGrupo({ isOpen: false, grupo: null });
    },
  });

  const vincularLoteMutation = useMutation({
    mutationFn: async ({
      idCurso,
      idPeriodo,
      matriculas,
    }: {
      idCurso: number;
      idPeriodo: number;
      matriculas: string[];
    }) => {
      return cursoService.inscribirLote({
        Id_Curso: idCurso,
        Id_Periodo: idPeriodo,
        matriculas,
        Matriculas: matriculas,
      });
    },
    onSuccess: (_, variables) => {
      toast.success(
        `${variables.matriculas.length} ${
          variables.matriculas.length === 1 ? 'alumno vinculado' : 'alumnos vinculados'
        } al grupo exitosamente`
      );
      setSelectedMatriculas([]);
      queryClient.invalidateQueries({ queryKey: ['admin-grupos-clase'] });
    },
    onError: (err: any) => {
      toast.error('Error al vincular alumnos al grupo', {
        description: err.response?.data?.detalle || err.message,
      });
    },
  });

  const desvincularAlumnoMutation = useMutation({
    mutationFn: async ({
      idCurso,
      matricula,
    }: {
      idCurso: number;
      matricula: string;
    }) => {
      return cursoService.desvincularEstudiante(idCurso, matricula);
    },
    onSuccess: () => {
      toast.success('Alumno desvinculado de la clase');
      queryClient.invalidateQueries({ queryKey: ['admin-grupos-clase'] });
    },
    onError: (err: any) => {
      toast.error('Error al desvincular alumno', {
        description: err.response?.data?.detalle || err.message,
      });
    },
  });

  const filteredGrupos = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return grupos.filter((g) => {
      const cId = g.curso.Id_Carrera ?? g.carrera?.Id_Carrera;
      if (carreraFilter !== 'todas' && Number(cId) !== Number(carreraFilter)) {
        return false;
      }

      const pId = g.curso.Id_Periodo ?? g.periodo?.Id_Periodo;
      if (periodoFilter !== 'todos' && Number(pId) !== Number(periodoFilter)) {
        return false;
      }

      if (seccionFilter !== 'todas' && Number(g.curso.Seccion || 1) !== Number(seccionFilter)) {
        return false;
      }

      if (!term) return true;
      const matchNrc = String(g.curso.NRC || '').toLowerCase().includes(term);
      const matchNombre = String(g.curso.Nombre || '').toLowerCase().includes(term);
      const matchProf = g.profesor
        ? `${g.profesor.Nombre} ${g.profesor.ApellidoP} ${g.profesor.ApellidoM || ''}`
            .toLowerCase()
            .includes(term) ||
          String(g.profesor.Numero_Personal || '').toLowerCase().includes(term)
        : false;
      const matchEst = g.estudiantes.some(
        (e) =>
          String(e.Matricula || '').toLowerCase().includes(term) ||
          String(e.NombreCompleto || '').toLowerCase().includes(term)
      );

      return matchNrc || matchNombre || matchProf || matchEst;
    });
  }, [grupos, searchTerm, carreraFilter, periodoFilter, seccionFilter]);

  const periodosCatalogoFiltro = useMemo(
    () => (periodosAdmin.length > 0 ? periodosAdmin : periodos),
    [periodosAdmin, periodos]
  );

  const periodosDisponiblesFormulario = useMemo(() => {
    if (periodosAdmin.length === 0) return periodos;
    const base = [...periodosActivos];
    const idActualGrupo = grupoToEdit
      ? grupoToEdit.curso.Id_Periodo ?? grupoToEdit.periodo?.Id_Periodo
      : null;
    if (idActualGrupo) {
      const actual = periodosAdmin.find((p) => p.Id_Periodo === Number(idActualGrupo));
      if (actual && !base.some((p) => p.Id_Periodo === actual.Id_Periodo)) {
        base.push(actual);
      }
    }
    return base;
  }, [periodosAdmin, periodosActivos, periodos, grupoToEdit]);

  const periodoVigenteEfectivo = useMemo(
    () => periodoVigenteAdmin ?? periodoActual ?? periodosCatalogoFiltro[0] ?? null,
    [periodoVigenteAdmin, periodoActual, periodosCatalogoFiltro]
  );

  const stats = useMemo(() => {
    let totalInscritos = 0;
    const profsSet = new Set<string>();
    grupos.forEach((g) => {
      totalInscritos += g.estudiantes.length;
      if (g.profesor?.Numero_Personal) {
        profsSet.add(String(g.profesor.Numero_Personal));
      }
    });
    return {
      totalGrupos: grupos.length,
      totalInscritos,
      totalProfesores: profsSet.size,
      periodoVigente: periodoVigenteEfectivo?.Nomenclatura || 'Sin periodo vigente',
    };
  }, [grupos, periodoVigenteEfectivo]);

  const estudiantesDisponiblesParaVincular = useMemo(() => {
    if (!grupoActivoAlumnos) return [];
    const inscritosSet = new Set(
      grupoActivoAlumnos.estudiantes.map((e) => e.Matricula.toLowerCase())
    );
    const idCarreraGrupo =
      grupoActivoAlumnos.curso.Id_Carrera ?? grupoActivoAlumnos.carrera?.Id_Carrera;
    const term = alumnoSearchTerm.toLowerCase().trim();

    return todosEstudiantes
      .filter((est) => {
        if (inscritosSet.has(est.Matricula.toLowerCase())) return false;
        const estCarrera = est.Id_Carrera ?? est.Carrera?.Id_Carrera;
        if (!idCarreraGrupo || !estCarrera || Number(estCarrera) !== Number(idCarreraGrupo)) {
          return false;
        }
        if (!term) return true;
        return (
          est.Matricula.toLowerCase().includes(term) ||
          est.NombreCompleto.toLowerCase().includes(term) ||
          String(est.CorreoInstitucional || '').toLowerCase().includes(term)
        );
      })
      .sort((a, b) => compararMatriculasDescendente(a.Matricula, b.Matricula));
  }, [grupoActivoAlumnos, todosEstudiantes, alumnoSearchTerm]);

  const handleOpenCrearGrupo = () => {
    setGrupoToEdit(null);
    setGrupoForm({
      NRC: '',
      Nombre: 'Experiencia Recepcional',
      Seccion: 1,
      Id_Periodo:
        periodoVigenteEfectivo?.Id_Periodo ||
        periodosDisponiblesFormulario[0]?.Id_Periodo ||
        2,
      Id_Carrera: 1,
      Numero_Personal: '',
    });
    setIsGrupoModalOpen(true);
  };

  const handleOpenEditarGrupo = (g: GrupoClaseAdmin) => {
    setGrupoToEdit(g);
    setGrupoForm({
      NRC: g.curso.NRC,
      Nombre: g.curso.Nombre || 'Experiencia Recepcional',
      Seccion: g.curso.Seccion || 1,
      Id_Periodo:
        g.curso.Id_Periodo ??
        g.periodo?.Id_Periodo ??
        periodoVigenteEfectivo?.Id_Periodo ??
        2,
      Id_Carrera: g.curso.Id_Carrera ?? g.carrera?.Id_Carrera ?? 1,
      Numero_Personal: g.profesor?.Numero_Personal
        ? String(g.profesor.Numero_Personal)
        : '',
    });
    setIsGrupoModalOpen(true);
  };

  const handleOpenCrearPeriodo = () => {
    setPeriodoToEdit(null);
    setIsPeriodoModalOpen(true);
  };

  const handleOpenEditarPeriodo = (periodo: PeriodoEscolarDTO) => {
    setPeriodoToEdit(periodo);
    setIsPeriodoModalOpen(true);
  };

  const handleSubmitPeriodo = async (values: PeriodoFormValues) => {
    await savePeriodoMutation.mutateAsync({
      id: periodoToEdit?.Id_Periodo,
      values,
    });
    setIsPeriodoModalOpen(false);
    setPeriodoToEdit(null);
  };

  const handleConfirmEliminarPeriodo = async () => {
    if (!confirmEliminarPeriodo) return;
    const periodo = confirmEliminarPeriodo;
    try {
      await eliminarPeriodoMutation.mutateAsync({ id: periodo.Id_Periodo });
      setConfirmEliminarPeriodo(null);
    } catch (err) {
      const info = extraerErrorPeriodo(err);
      setConfirmEliminarPeriodo(null);
      if (info.status === 409 && info.tieneReferencias) {
        setConfirmDesactivarReferenciado({
          periodo,
          totalCursos: info.totalCursos,
          detalle: info.message,
        });
      }
    }
  };

  const handleOpenGestionarAlumnos = (g: GrupoClaseAdmin) => {
    setGrupoParaAlumnos(g);
    setAlumnoSearchTerm('');
    setSelectedMatriculas([]);
  };

  const handleSubmitGrupo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!grupoForm.NRC.trim() || !grupoForm.Nombre.trim()) {
      toast.error('El NRC y el Nombre de la experiencia educativa son obligatorios');
      return;
    }
    saveGrupoMutation.mutate(grupoForm);
  };

  const handleToggleSelectAlumno = (matricula: string) => {
    setSelectedMatriculas((prev) =>
      prev.includes(matricula) ? prev.filter((m) => m !== matricula) : [...prev, matricula]
    );
  };

  const handleVincularSeleccionados = () => {
    if (!grupoActivoAlumnos || selectedMatriculas.length === 0) return;
    const idPeriodo =
      grupoActivoAlumnos.curso.Id_Periodo ??
      grupoActivoAlumnos.periodo?.Id_Periodo ??
      periodoVigenteEfectivo?.Id_Periodo ??
      2;

    vincularLoteMutation.mutate({
      idCurso: grupoActivoAlumnos.curso.Id_Curso,
      idPeriodo: Number(idPeriodo),
      matriculas: selectedMatriculas,
    });
  };

  const getCarreraNombre = (g: GrupoClaseAdmin) => {
    if (g.carrera?.NombreCarrera) return g.carrera.NombreCarrera;
    if (g.curso.Carrera?.NombreCarrera) return g.curso.Carrera.NombreCarrera;
    const found = CARRERAS_OPCIONES.find(
      (c) => c.id === Number(g.curso.Id_Carrera)
    );
    return found ? found.nombre : 'General FEI';
  };

  const getPeriodoNombre = (g: GrupoClaseAdmin) => {
    const pId = g.curso.Id_Periodo ?? g.periodo?.Id_Periodo;
    const found = periodosCatalogoFiltro.find((p) => p.Id_Periodo === Number(pId));
    if (found) return found.Nomenclatura;
    if (g.periodo?.Nomenclatura) return g.periodo.Nomenclatura;
    return 'Periodo Actual';
  };

  if (!canAccederModuloAdmin(user)) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Grupos de Clase
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-0.5">{stats.totalGrupos}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#003882] flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Alumnos Vinculados
            </p>
            <p className="text-2xl font-extrabold text-[#00873e] mt-0.5">
              {stats.totalInscritos}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#00873e] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Profesores Titulares
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-0.5">
              {stats.totalProfesores}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs">
          <div className="text-left min-w-0">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Periodo Escolar Vigente
            </p>
            <p className="text-base sm:text-lg font-extrabold text-[#003882] mt-0.5 truncate">
              {stats.periodoVigente}
            </p>
            <p className="text-[11px] font-medium text-slate-500 truncate">
              {describirOrigenVigencia(origenVigencia)}
            </p>
            <button
              type="button"
              onClick={() =>
                setActiveSection((prev) => (prev === 'grupos' ? 'periodos' : 'grupos'))
              }
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-[#00873e] hover:text-emerald-700 cursor-pointer"
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>
                {activeSection === 'periodos' ? 'Ver Grupos de Clase' : 'Gestionar Periodos'}
              </span>
            </button>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveSection('grupos')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeSection === 'grupos'
              ? 'bg-[#003882] text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Grupos de Clase ({stats.totalGrupos})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('periodos')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeSection === 'periodos'
              ? 'bg-[#003882] text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Periodos Escolares ({periodosCatalogoFiltro.length})</span>
        </button>
      </div>

      {activeSection === 'periodos' ? (
        <PeriodosEscolaresPanel
          periodos={periodosAdmin}
          periodoVigente={periodoVigenteAdmin}
          origenVigencia={origenVigencia}
          isLoading={isLoadingPeriodosAdmin}
          isMutating={
            savePeriodoMutation.isPending ||
            cambiarEstadoMutation.isPending ||
            eliminarPeriodoMutation.isPending
          }
          onRefetch={refetchPeriodosAdmin}
          onCreate={handleOpenCrearPeriodo}
          onEdit={handleOpenEditarPeriodo}
          onRequestToggleEstado={(p) => setConfirmToggleEstadoPeriodo(p)}
          onRequestEliminar={(p) => setConfirmEliminarPeriodo(p)}
        />
      ) : (
        <>
          <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar grupo por NRC, nombre de clase, profesor titular o alumno inscrito..."
                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003882]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={periodoFilter}
                onChange={(e) =>
                  setPeriodoFilter(
                    e.target.value === 'todos' ? 'todos' : Number(e.target.value)
                  )
                }
                aria-label="Filtrar grupos por periodo escolar"
                className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-700"
              >
                <option value="todos">Todos los periodos</option>
                {periodosCatalogoFiltro.map((p) => (
                  <option key={p.Id_Periodo} value={p.Id_Periodo}>
                    {p.Nomenclatura}
                    {p.Activo === false ? ' (Inactivo)' : ''}
                  </option>
                ))}
              </select>

              <select
                value={carreraFilter}
                onChange={(e) =>
                  setCarreraFilter(
                    e.target.value === 'todas' ? 'todas' : Number(e.target.value)
                  )
                }
                className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-700"
              >
                <option value="todas">Todas las licenciaturas</option>
                {CARRERAS_OPCIONES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>

              <select
                value={seccionFilter}
                onChange={(e) =>
                  setSeccionFilter(
                    e.target.value === 'todas' ? 'todas' : Number(e.target.value)
                  )
                }
                className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-700"
              >
                <option value="todas">Todas las secciones</option>
                <option value={1}>Sección 1</option>
                <option value={2}>Sección 2</option>
                <option value={3}>Sección 3</option>
              </select>

              <button
                type="button"
                onClick={() => refetchGrupos()}
                className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                title="Actualizar grupos"
              >
                <RefreshCw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('periodos')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-[#003882] border border-slate-300 text-xs sm:text-sm font-bold shadow-2xs transition-all cursor-pointer"
              >
                <CalendarRange className="w-4 h-4" />
                <span>Periodos Escolares</span>
              </button>

              <button
                type="button"
                onClick={handleOpenCrearGrupo}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#003882] hover:bg-blue-900 text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Crear Grupo de Clase</span>
              </button>
            </div>
          </div>

      {isLoadingGrupos ? (
        <div className="p-12 text-center bg-white border border-slate-200 rounded-2xl text-slate-500 text-sm">
          Cargando grupos de clase y matrículas vinculadas...
        </div>
      ) : filteredGrupos.length === 0 ? (
        <div className="p-12 text-center bg-white border border-slate-200 rounded-2xl text-slate-400 italic text-sm">
          No se encontraron grupos de clase con los filtros seleccionados.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGrupos.map((g) => {
            const profNombre = g.profesor
              ? `${g.profesor.TituloEstudio?.Abreviatura || ''} ${g.profesor.Nombre} ${
                  g.profesor.ApellidoP
                } ${g.profesor.ApellidoM || ''}`.trim()
              : null;

            return (
              <div
                key={g.curso.Id_Curso}
                className="bg-white border border-slate-200 rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden"
              >
                <div className="p-5 space-y-3.5 text-left">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-[#003882] text-white font-mono font-extrabold text-xs">
                        NRC {g.curso.NRC}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs border border-slate-200">
                        Sección {g.curso.Seccion || 1}
                      </span>
                    </div>

                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#00873e] border border-emerald-200 font-bold text-[11px]">
                      {getPeriodoNombre(g)}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-base font-extrabold text-slate-900 leading-snug">
                      {g.curso.Nombre || 'Experiencia Recepcional'}
                    </h4>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                      {getCarreraNombre(g)}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <span className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block">
                      Profesor Titular Asignado
                    </span>
                    {profNombre ? (
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-slate-800">{profNombre}</p>
                        {g.profesor?.CorreoInstitucional && (
                          <p className="text-[11px] text-slate-500">
                            {g.profesor.CorreoInstitucional}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-amber-700 font-semibold italic">
                        Sin profesor titular asignado
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#00873e]" />
                      <span className="text-xs font-bold text-slate-700">
                        {g.estudiantes.length}{' '}
                        {g.estudiantes.length === 1 ? 'alumno vinculado' : 'alumnos vinculados'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenGestionarAlumnos(g)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00873e] hover:bg-emerald-700 text-white font-bold text-xs transition-colors cursor-pointer shadow-2xs"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Vincular / Ver Alumnos</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEditarGrupo(g)}
                      className="p-1.5 rounded-lg bg-white hover:bg-blue-50 text-slate-600 hover:text-[#003882] border border-slate-200 transition-colors cursor-pointer"
                      title="Editar grupo y profesor"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteGrupo({ isOpen: true, grupo: g })}
                      className="p-1.5 rounded-lg bg-white hover:bg-red-50 text-slate-600 hover:text-red-700 border border-slate-200 transition-colors cursor-pointer"
                      title="Eliminar grupo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}

      {isGrupoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-[#003882] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5" />
                <h3 className="text-base font-bold">
                  {grupoToEdit ? 'Editar Grupo de Clase' : 'Crear Nuevo Grupo de Clase'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsGrupoModalOpen(false)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitGrupo} className="p-6 space-y-4 text-left">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">NRC *</label>
                  <input
                    type="text"
                    value={grupoForm.NRC}
                    onChange={(e) => setGrupoForm((prev) => ({ ...prev, NRC: e.target.value }))}
                    placeholder="Ej. 45901"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Sección (Bloque 1 a 3) *
                  </label>
                  <select
                    value={grupoForm.Seccion ?? 1}
                    onChange={(e) =>
                      setGrupoForm((prev) => ({ ...prev, Seccion: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value={1}>Sección 1</option>
                    <option value={2}>Sección 2</option>
                    <option value={3}>Sección 3</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nombre de la Experiencia Educativa *
                </label>
                <input
                  type="text"
                  value={grupoForm.Nombre}
                  onChange={(e) => setGrupoForm((prev) => ({ ...prev, Nombre: e.target.value }))}
                  placeholder="Experiencia Recepcional"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Licenciatura *
                  </label>
                  <select
                    value={grupoForm.Id_Carrera ?? 1}
                    onChange={(e) =>
                      setGrupoForm((prev) => ({ ...prev, Id_Carrera: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    {CARRERAS_OPCIONES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Periodo Escolar *
                  </label>
                  <select
                    value={grupoForm.Id_Periodo ?? 2}
                    onChange={(e) =>
                      setGrupoForm((prev) => ({ ...prev, Id_Periodo: Number(e.target.value) }))
                    }
                    aria-label="Periodo escolar del grupo"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    {periodosDisponiblesFormulario.map((p) => (
                      <option key={p.Id_Periodo} value={p.Id_Periodo}>
                        {p.Nomenclatura}
                        {p.Es_Vigente ? ' (Vigente)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Profesor Titular del Grupo
                </label>
                <select
                  value={grupoForm.Numero_Personal ?? ''}
                  onChange={(e) =>
                    setGrupoForm((prev) => ({ ...prev, Numero_Personal: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  <option value="">-- Seleccionar profesor titular --</option>
                  {academicos.map((ac) => (
                    <option key={String(ac.Numero_Personal)} value={String(ac.Numero_Personal)}>
                      {`${ac.Nombre} ${ac.ApellidoP} ${ac.ApellidoM || ''}`.trim()} (No.{' '}
                      {ac.Numero_Personal})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsGrupoModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saveGrupoMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-[#003882] hover:bg-blue-900 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {saveGrupoMutation.isPending
                    ? 'Guardando...'
                    : grupoToEdit
                    ? 'Guardar Cambios'
                    : 'Crear Grupo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {grupoActivoAlumnos && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[90vh] overflow-hidden">
            <div className="px-6 py-4 bg-[#00873e] text-white flex items-center justify-between shrink-0">
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-white/20 font-mono font-bold text-xs">
                    NRC {grupoActivoAlumnos.curso.NRC}
                  </span>
                  <span className="text-xs font-semibold text-emerald-100">
                    Sección {grupoActivoAlumnos.curso.Seccion || 1} •{' '}
                    {getPeriodoNombre(grupoActivoAlumnos)}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold mt-0.5">
                  Vinculación de Alumnos — {grupoActivoAlumnos.curso.Nombre} (
                  {getCarreraNombre(grupoActivoAlumnos)})
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setGrupoParaAlumnos(null)}
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-6 text-left flex-1">
              <div className="flex flex-col border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/50">
                <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-[#003882]" />
                    <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                      Alumnos Inscritos en la Clase ({grupoActivoAlumnos.estudiantes.length})
                    </h4>
                  </div>
                </div>

                <div className="divide-y divide-slate-200/80 overflow-y-auto max-h-[420px] flex-1 bg-white">
                  {grupoActivoAlumnos.estudiantes.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400 italic">
                      Aún no hay alumnos vinculados a este grupo de clase. Seleccione alumnos de la
                      lista derecha para inscribirlos.
                    </div>
                  ) : (
                    grupoActivoAlumnos.estudiantes.map((est) => (
                      <div
                        key={est.Matricula}
                        className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50"
                      >
                        <div>
                          <p className="text-xs sm:text-sm font-bold text-slate-900">
                            {est.NombreCompleto}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500">
                            <span className="font-mono font-bold text-[#003882]">
                              {est.Matricula}
                            </span>
                            {est.Turno && <span>• {est.Turno}</span>}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={desvincularAlumnoMutation.isPending}
                          onClick={() =>
                            desvincularAlumnoMutation.mutate({
                              idCurso: grupoActivoAlumnos.curso.Id_Curso,
                              matricula: est.Matricula,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs transition-colors cursor-pointer shrink-0"
                          title="Desvincular alumno de este grupo"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>Desvincular</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <section
                aria-label="Panel de alumnos disponibles para vincular"
                className="flex flex-col border border-slate-200 rounded-2xl overflow-hidden bg-white"
              >
                <div className="px-4 py-3 bg-emerald-50/70 border-b border-emerald-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-[#00873e]" />
                      <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                        Vincular Alumnos Disponibles ({estudiantesDisponiblesParaVincular.length})
                      </h4>
                    </div>

                    <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-[11px] font-bold text-[#00873e] shrink-0">
                      {getCarreraNombre(grupoActivoAlumnos)}
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={alumnoSearchTerm}
                      onChange={(e) => setAlumnoSearchTerm(e.target.value)}
                      placeholder="Buscar por matrícula o nombre para vincular..."
                      className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div className="divide-y divide-slate-200/80 overflow-y-auto max-h-[360px] flex-1">
                  {estudiantesDisponiblesParaVincular.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400 italic">
                      No hay estudiantes de esta carrera disponibles para vincular con este filtro.
                    </div>
                  ) : (
                    estudiantesDisponiblesParaVincular.map((est) => {
                      const isSelected = selectedMatriculas.includes(est.Matricula);
                      return (
                        <div
                          key={est.Matricula}
                          onClick={() => handleToggleSelectAlumno(est.Matricula)}
                          className={`px-4 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-50/90' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-4 h-4 rounded flex items-center justify-center border ${
                                isSelected
                                  ? 'bg-[#00873e] border-[#00873e] text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3" />}
                            </div>
                            <div>
                              <p className="text-xs sm:text-sm font-bold text-slate-900">
                                {est.NombreCompleto}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                <span className="font-mono font-semibold text-slate-700">
                                  {est.Matricula}
                                </span>{' '}
                                • {est.Turno || 'Matutino'}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const idPeriodo =
                                grupoActivoAlumnos.curso.Id_Periodo ??
                                grupoActivoAlumnos.periodo?.Id_Periodo ??
                                periodoVigenteEfectivo?.Id_Periodo ??
                                2;
                              vincularLoteMutation.mutate({
                                idCurso: grupoActivoAlumnos.curso.Id_Curso,
                                idPeriodo: Number(idPeriodo),
                                matriculas: [est.Matricula],
                              });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-[#00873e] text-[#00873e] hover:text-white font-bold text-xs transition-colors cursor-pointer"
                          >
                            + Vincular
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">
                    {selectedMatriculas.length} seleccionados
                  </span>
                  <button
                    type="button"
                    disabled={
                      selectedMatriculas.length === 0 || vincularLoteMutation.isPending
                    }
                    onClick={handleVincularSeleccionados}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#00873e] hover:bg-emerald-700 text-white font-bold text-xs transition-all cursor-pointer disabled:opacity-40"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>
                      {vincularLoteMutation.isPending
                        ? 'Vinculando...'
                        : `Vincular seleccionados (${selectedMatriculas.length})`}
                    </span>
                  </button>
                </div>
              </section>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setGrupoParaAlumnos(null)}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDeleteGrupo.isOpen}
        title="Eliminar Grupo de Clase"
        message={`¿Está seguro de que desea eliminar el grupo NRC ${confirmDeleteGrupo.grupo?.curso.NRC} (${confirmDeleteGrupo.grupo?.curso.Nombre})?`}
        confirmText="Sí, eliminar grupo"
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => {
          if (confirmDeleteGrupo.grupo) {
            deleteGrupoMutation.mutate(confirmDeleteGrupo.grupo.curso.Id_Curso);
          }
        }}
        onCancel={() => setConfirmDeleteGrupo({ isOpen: false, grupo: null })}
        isLoading={deleteGrupoMutation.isPending}
      />

      {isPeriodoModalOpen && (
        <PeriodoFormModal
          key={periodoToEdit?.Id_Periodo ?? 'nuevo-periodo'}
          periodoToEdit={periodoToEdit}
          isSubmitting={savePeriodoMutation.isPending}
          onClose={() => {
            setIsPeriodoModalOpen(false);
            setPeriodoToEdit(null);
          }}
          onSubmit={handleSubmitPeriodo}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmToggleEstadoPeriodo)}
        title={
          confirmToggleEstadoPeriodo?.Activo
            ? 'Desactivar Periodo Escolar'
            : 'Activar Periodo Escolar'
        }
        message={
          confirmToggleEstadoPeriodo?.Activo
            ? `¿Desea desactivar el periodo "${confirmToggleEstadoPeriodo.Nomenclatura}"?${
                confirmToggleEstadoPeriodo.esVigenteEfectivo
                  ? ' Al desactivarlo dejará de considerarse como el periodo vigente actual.'
                  : ''
              }`
            : `¿Desea activar nuevamente el periodo "${confirmToggleEstadoPeriodo?.Nomenclatura}" para habilitarlo en los catálogos?`
        }
        confirmText={
          confirmToggleEstadoPeriodo?.Activo ? 'Sí, desactivar' : 'Sí, activar'
        }
        cancelText="Cancelar"
        variant={confirmToggleEstadoPeriodo?.Activo ? 'warning' : 'primary'}
        onConfirm={async () => {
          if (!confirmToggleEstadoPeriodo) return;
          try {
            await cambiarEstadoMutation.mutateAsync({
              id: confirmToggleEstadoPeriodo.Id_Periodo,
              activo: !confirmToggleEstadoPeriodo.Activo,
            });
          } catch {
            // El hook ya muestra la notificación de error
          } finally {
            setConfirmToggleEstadoPeriodo(null);
          }
        }}
        onCancel={() => setConfirmToggleEstadoPeriodo(null)}
        isLoading={cambiarEstadoMutation.isPending}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmEliminarPeriodo)}
        title="Eliminar Periodo Escolar"
        message={`¿Está seguro de que desea eliminar el periodo "${confirmEliminarPeriodo?.Nomenclatura}"? Esta acción no se puede deshacer si no tiene grupos vinculados.`}
        confirmText="Sí, eliminar"
        cancelText="Cancelar"
        variant="danger"
        onConfirm={handleConfirmEliminarPeriodo}
        onCancel={() => setConfirmEliminarPeriodo(null)}
        isLoading={eliminarPeriodoMutation.isPending}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmDesactivarReferenciado)}
        title="Periodo con Grupos Asociados"
        message={`El periodo "${confirmDesactivarReferenciado?.periodo.Nomenclatura}" tiene ${
          confirmDesactivarReferenciado?.totalCursos ?? 0
        } ${
          confirmDesactivarReferenciado?.totalCursos === 1
            ? 'grupo vinculado'
            : 'grupos vinculados'
        } y no puede eliminarse físicamente (${
          confirmDesactivarReferenciado?.detalle || 'existen referencias activas'
        }). ¿Desea desactivarlo en su lugar para conservar el historial?`}
        confirmText="Desactivar periodo"
        cancelText="Cancelar"
        variant="warning"
        onConfirm={async () => {
          if (!confirmDesactivarReferenciado) return;
          try {
            await eliminarPeriodoMutation.mutateAsync({
              id: confirmDesactivarReferenciado.periodo.Id_Periodo,
              desactivarSiReferenciado: true,
            });
          } catch {
            // El hook ya muestra la notificación de error
          } finally {
            setConfirmDesactivarReferenciado(null);
          }
        }}
        onCancel={() => setConfirmDesactivarReferenciado(null)}
        isLoading={eliminarPeriodoMutation.isPending}
      />
    </div>
  );
};
