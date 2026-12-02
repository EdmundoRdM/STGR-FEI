import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { academicoService } from '@/services/academicos/academicoService';
import { estudianteService } from '@/services/estudiantes/estudianteService';
import { trabajoService, type GuardarTrabajoPayload } from '@/services/trabajos/trabajoService';
import { participanteExternoService } from '@/services/participantesExternos/participanteExternoService';
import { cursoService } from '@/services/cursos/cursoService';
import { useAuth } from '@/context/AuthContext';
import { QUERY_STALE_TIME } from '@/config/queryConfig';
import { isDirector, isSoloProfesor, isJefeCarrera, isCoordinadorAcademico, getUserCarreraId, normalizeEstadoNombre } from '@/utils/roleUtils';
import type { SelectOption } from '@/presentation/components/SearchableSelect';
import type { TrabajoRecepcional, ParticipanteExterno } from '@/domain/models/trabajo.types';
import { CARRERAS_OPCIONES } from '../constants/trabajoCatalogos';
import { useAgendaDisponibilidad } from './useAgendaDisponibilidad';
import { useFolioLibro } from './useFolioLibro';
import { extraerTomo, extraerNumeroFolio, formatFolioString } from '@/utils/folioUtils';


// Helper para formatear cualquier fecha proveniente de la API al formato estricto de datetime-local (YYYY-MM-DDTHH:mm)
export const formatToDateTimeLocal = (fechaRaw?: string | null): string => {
  if (!fechaRaw) return '';
  const str = fechaRaw.trim();
  if (!str) return '';

  if (str.includes('T') || str.includes(' ')) {
    const parts = str.replace(' ', 'T').split('T');
    const datePart = parts[0];
    let timePart = parts[1] || '09:00';
    timePart = timePart.substring(0, 5);
    if (!timePart || timePart === '00:00') {
      timePart = '09:00';
    }
    return `${datePart}T${timePart}`;
  }

  return `${str}T09:00`;
};

// Helper para extraer fecha (YYYY-MM-DD), hora de inicio (HH:mm) y hora de fin (HH:mm)
export const extraerFechaYHoras = (
  fechaInicioRaw?: string | null,
  fechaFinRaw?: string | null
): { fecha: string; horaInicio: string; horaFin: string } => {
  if (!fechaInicioRaw) {
    return { fecha: '', horaInicio: '10:00', horaFin: '12:00' };
  }

  const strIni = fechaInicioRaw.trim();
  let fecha = '';
  let horaInicio = '10:00';
  let horaFin = '12:00';

  if (strIni.includes('T') || strIni.includes(' ')) {
    const parts = strIni.replace(' ', 'T').split('T');
    fecha = parts[0] || '';
    const rawTime = (parts[1] || '').substring(0, 5);
    if (rawTime && rawTime !== '00:00') {
      horaInicio = rawTime;
    }
  } else {
    fecha = strIni;
  }

  if (fechaFinRaw) {
    const strFin = fechaFinRaw.trim();
    if (strFin.includes('T') || strFin.includes(' ')) {
      const partsFin = strFin.replace(' ', 'T').split('T');
      const rawTimeFin = (partsFin[1] || '').substring(0, 5);
      if (rawTimeFin && rawTimeFin !== '00:00') {
        horaFin = rawTimeFin;
      }
    }
  } else if (horaInicio) {
    // Si no hay hora fin explícita, sugerir 2 horas después de la hora de inicio
    const [hStr, mStr] = horaInicio.split(':');
    const hNum = parseInt(hStr, 10);
    if (!isNaN(hNum)) {
      const finH = Math.min(hNum + 2, 23);
      horaFin = `${String(finH).padStart(2, '0')}:${mStr || '00'}`;
    }
  }

  return { fecha, horaInicio, horaFin };
};


// Helper para detectar contenido malicioso, inyecciones XSS o SQL
export const detectarContenidoMalicioso = (texto: string): string | null => {
  if (!texto) return null;

  // 1. Detección de etiquetas HTML o scripts (XSS)
  const xssTagPattern = /<[a-z\s\S]*?>/i;
  if (xssTagPattern.test(texto)) {
    return 'No se permiten etiquetas HTML ni código de scripts.';
  }

  // 2. Detección de URLs con esquema ejecutable (javascript:, data:text/html)
  const dangerousSchemePattern = /(javascript:|data:text\/html|vbscript:)/i;
  if (dangerousSchemePattern.test(texto)) {
    return 'No se permiten enlaces o esquemas ejecutables.';
  }

  // 3. Detección de controladores de eventos HTML
  const eventHandlerPattern = /\bon\w+\s*=/i;
  if (eventHandlerPattern.test(texto)) {
    return 'No se permiten controladores de eventos en las entradas.';
  }

  // 4. Detección de inyecciones SQL comunes
  const sqlInjectionPattern =
    /\b(union\s+select|select\s+[\s\S]+?\s+from|insert\s+into|delete\s+from|drop\s+table|drop\s+database|alter\s+table|exec\s*\(|xp_cmdshell)\b/i;
  if (sqlInjectionPattern.test(texto)) {
    return 'No se permiten sentencias o palabras reservadas de bases de datos.';
  }

  // 5. Detección de patrones de ataque de comentarios SQL o inyecciones booleanas
  const sqlAttackPattern = /('--|;\s*--|\/\*|\*\/|'\s*or\s*'1'\s*=\s*'1|"\s*or\s*"1"\s*=\s*"1)/i;
  if (sqlAttackPattern.test(texto)) {
    return 'Se detectaron patrones de inyección o caracteres no permitidos.';
  }

  return null;
};

// Normalizador de texto para comparaciones insensibles a mayúsculas y acentos
const normalizeText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

// Helper robusto para encontrar el Número de Personal de un participante según su rol
const findNumeroPersonalByRol = (
  participantes: any[],
  rolId: number,
  nombreRol: string
): string | undefined => {
  const targetNorm = normalizeText(nombreRol);
  const part = participantes.find((p: any) => {
    // 1. Coincidencia por ID numérico en múltiples variantes de nomenclatura
    const pRolId = Number(
      p.Id_rol ??
        p.Id_Rol ??
        p.id_rol ??
        p.idRol ??
        p.RolDeParticipacion?.Id_rol ??
        p.RolDeParticipacion?.Id_Rol ??
        p.Rol_de_participacion?.Id_rol ??
        p.Rol_de_participacion?.Id_Rol ??
        p.Rol?.Id_Rol ??
        p.Rol?.Id_rol
    );
    if (!isNaN(pRolId) && pRolId === rolId) {
      return true;
    }

    // 2. Coincidencia por nombre de rol
    const pNombre = normalizeText(
      p.RolDeParticipacion?.NombreRol ??
        p.Rol_de_participacion?.NombreRol ??
        p.Rol?.NombreRol ??
        p.NombreRol ??
        p.nombreRol ??
        ''
    );

    if (!pNombre) return false;

    // Distinción clara entre Director y Codirector
    if (targetNorm === 'director') {
      return pNombre === 'director' || (pNombre.includes('director') && !pNombre.includes('co'));
    }
    if (targetNorm === 'codirector') {
      return (
        pNombre.includes('codirector') ||
        pNombre.includes('co-director') ||
        pNombre.includes('co director')
      );
    }

    return pNombre.includes(targetNorm);
  });

  if (!part) return undefined;

  const numPersonal =
    part.Numero_Personal ??
    part.numeroPersonal ??
    part.NumeroPersonal ??
    part.Academico?.Numero_Personal ??
    part.Academico?.numeroPersonal ??
    part.academico?.Numero_Personal ??
    part.academico?.numeroPersonal;

  return numPersonal !== undefined && numPersonal !== null ? String(numPersonal) : undefined;
};

export interface GrupoEROption {
  value: string;
  nrc: string;
  nombre: string;
  carreraId?: number | null;
  totalEstudiantes: number;
  label: string;
}

interface UseTrabajoFormParams {
  isOpen: boolean;
  onClose: () => void;
  onSave: (payload: GuardarTrabajoPayload) => Promise<void>;
  trabajoToEdit?: TrabajoRecepcional | null;
  existingTrabajos?: TrabajoRecepcional[];
}

export const useTrabajoForm = ({
  isOpen,
  onClose,
  onSave,
  trabajoToEdit,
  existingTrabajos = [],
}: UseTrabajoFormParams) => {
  const { user } = useAuth();
  const esDirectorUser = isDirector(user);

  const esDocenteUser = isSoloProfesor(user);
  const esJefeCarrera = isJefeCarrera(user);
  const esCoordinadorUser = isCoordinadorAcademico(user);
  const userCarreraId = getUserCarreraId(user);
  // Un docente titular, el Director de la Facultad, Jefe de Carrera o Coordinador Académico registran con base en sus grupos de ER
  const esProfesorRegistrando = (esDocenteUser || esDirectorUser || esJefeCarrera || esCoordinadorUser) && !trabajoToEdit;

  const [carreraId, setCarreraId] = useState<number>(userCarreraId || 1);
  const [modalidad, setModalidad] = useState<string>('Monografía');
  const [titulo, setTitulo] = useState<string>('');
  const [fecha, setFecha] = useState<string>('');
  const [horaInicio, setHoraInicio] = useState<string>('10:00');
  const [horaFin, setHoraFin] = useState<string>('12:00');
  const [fechaHora, setFechaHora] = useState<string>('');
  const [lugarId, setLugarId] = useState<number>(1);
  const [resultado, setResultado] = useState<string>('Pendiente');
  const estadoTrabajoEdit = normalizeEstadoNombre(
    trabajoToEdit?.EstadoListum?.EstadoNombre || trabajoToEdit?.EstadoLista?.EstadoNombre
  );
  const folioLibro = useFolioLibro('Pendiente', {
    idCarrera: carreraId,
    idTrabajoR: trabajoToEdit?.Id_TrabajoR,
    isOpen,
    enableRealtimeCheck: Boolean(trabajoToEdit && estadoTrabajoEdit === 'Finalizado'),
  });


  const [matriculasEstudiantes, setMatriculasEstudiantes] = useState<string[]>(['']);

  const [grupoSeleccionadoId, setGrupoSeleccionadoId] = useState<string>('');

  const [directorId, setDirectorId] = useState<string | number | undefined>(undefined);
  const [codirectorId, setCodirectorId] = useState<string | number | undefined>(undefined);
  const [presidenteId, setPresidenteId] = useState<string | number | undefined>(undefined);
  const [secretarioId, setSecretarioId] = useState<string | number | undefined>(undefined);
  const [vocalId, setVocalId] = useState<string | number | undefined>(undefined);
  const [sinodalId, setSinodalId] = useState<string | number | undefined>(undefined);

  const [participanteExternoId, setParticipanteExternoId] = useState<string | number | undefined>(undefined);
  const [participanteExternoRolId, setParticipanteExternoRolId] = useState<number>(2);
  const [incluirParticipanteExterno, setIncluirParticipanteExterno] = useState<boolean>(false);

  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const {
    data: participantesExternos = [],
    refetch: refetchParticipantesExternos,
  } = useQuery({
    queryKey: ['participantes-externos'],
    queryFn: () => participanteExternoService.getParticipantesExternos(),
    enabled: isOpen,
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const { data: academicos = [] } = useQuery({
    queryKey: ['academicos'],
    queryFn: () => academicoService.getAcademicos(),
    enabled: isOpen,
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const { data: estudiantes = [] } = useQuery({
    queryKey: ['estudiantes'],
    queryFn: () => estudianteService.getEstudiantes(),
    enabled: isOpen && (!esProfesorRegistrando || !!trabajoToEdit),
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  // Consultar grupos de Experiencia Recepcional: para el Coordinador trae todos los de su carrera, para el profesor sus grupos asignados
  const {
    data: misGrupos = [],
    isLoading: isLoadingGrupos,
  } = useQuery({
    queryKey: ['mis-grupos-actual-form', user?.numeroPersonal, esCoordinadorUser],
    queryFn: () =>
      esCoordinadorUser
        ? cursoService.getGruposCoordinador({ soloActual: true, numeroPersonal: user?.numeroPersonal })
        : cursoService.getMisGrupos({ soloActual: true }),
    enabled: isOpen && esProfesorRegistrando,
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const { data: periodoActual } = useQuery({
    queryKey: ['periodo-actual'],
    queryFn: () => cursoService.getPeriodoActual(),
    enabled: isOpen,
    staleTime: QUERY_STALE_TIME.STATIC_CATALOG,
  });

  // Consultar directamente a la API los participantes del trabajo al editar para garantizar datos actualizados
  const { data: participantesDetalle } = useQuery({
    queryKey: ['participantes-detalle', trabajoToEdit?.Id_TrabajoR],
    queryFn: () => trabajoService.getParticipantesByTrabajo(trabajoToEdit!.Id_TrabajoR),
    enabled: isOpen && !!trabajoToEdit?.Id_TrabajoR,
    staleTime: QUERY_STALE_TIME.OPERATIONAL,
  });

  // Precondición: el profesor registrando no tiene grupos de ER asignados en el periodo actual
  const sinGruposPeriodoActual = Boolean(
    esProfesorRegistrando && !isLoadingGrupos && misGrupos.length === 0
  );

  // Carreras disponibles en el combobox de Licenciatura:
  // - Si el usuario está registrando: ÚNICAMENTE las licenciaturas en las que tiene grupos de ER asignados.
  // - Si está en modo edición: la carrera del trabajo recepcional o todas las del catálogo.
  const carrerasDisponibles = useMemo<Array<{ id: number; nombre: string }>>(() => {
    if (trabajoToEdit) {
      const currentCId = trabajoToEdit.Id_Carrera || trabajoToEdit.Carrera?.Id_Carrera;
      const currentNombre = trabajoToEdit.Carrera?.NombreCarrera;
      const existeEnCatalogo = CARRERAS_OPCIONES.some((c) => c.id === currentCId);
      if (currentCId && !existeEnCatalogo && currentNombre) {
        return [...CARRERAS_OPCIONES, { id: Number(currentCId), nombre: currentNombre }];
      }
      return CARRERAS_OPCIONES;
    }

    if (esProfesorRegistrando) {
      if (esJefeCarrera && userCarreraId) {
        const found = CARRERAS_OPCIONES.find((c) => c.id === userCarreraId);
        return found ? [found] : [{ id: userCarreraId, nombre: 'Licenciatura asignada' }];
      }

      const carrerasConGruposIds = new Set<number>();
      misGrupos.forEach((g) => {
        const cId =
          g.curso?.Id_Carrera ??
          g.curso?.Carrera?.Id_Carrera ??
          (g as any).carrera?.Id_Carrera;
        if (cId !== undefined && cId !== null && Number(cId) > 0) {
          carrerasConGruposIds.add(Number(cId));
        }
      });

      if (carrerasConGruposIds.size > 0) {
        const lista: Array<{ id: number; nombre: string }> = [];
        carrerasConGruposIds.forEach((id) => {
          const grupoConCarrera = misGrupos.find((g) => {
            const gId =
              g.curso?.Id_Carrera ??
              g.curso?.Carrera?.Id_Carrera ??
              (g as any).carrera?.Id_Carrera;
            return Number(gId) === id;
          });
          const nombreDesdeGrupo =
            grupoConCarrera?.curso?.Carrera?.NombreCarrera ||
            (grupoConCarrera as any)?.carrera?.NombreCarrera;

          const optCatalogo = CARRERAS_OPCIONES.find((c) => c.id === id);
          lista.push({
            id,
            nombre: nombreDesdeGrupo || optCatalogo?.nombre || `Licenciatura ${id}`,
          });
        });

        return lista.sort((a, b) => a.id - b.id);
      }

      return [];
    }

    return CARRERAS_OPCIONES;
  }, [trabajoToEdit, esProfesorRegistrando, esJefeCarrera, userCarreraId, misGrupos]);

  // Opciones de todos los grupos de Experiencia Recepcional asignados en el periodo actual
  const todosGruposOptions: GrupoEROption[] = useMemo(() => {
    if (!esProfesorRegistrando || sinGruposPeriodoActual) return [];
    return misGrupos.map((g, idx) => {
      const idVal = String(g.curso?.Id_Curso ?? g.curso?.NRC ?? g.idAsignacion);
      const nrc = g.curso?.NRC || '';
      const nombre = g.curso?.Nombre || 'Experiencia Recepcional';
      const seccionNum = Number(g.curso?.Seccion) || idx + 1;
      const carreraCursoId =
        g.curso?.Id_Carrera ??
        g.curso?.Carrera?.Id_Carrera ??
        (g as any).carrera?.Id_Carrera ??
        null;
      const totalEstudiantes = (g.estudiantes || []).length;
      const labelAlumnos = `${totalEstudiantes} ${totalEstudiantes === 1 ? 'alumno' : 'alumnos'}`;
      return {
        value: idVal,
        nrc,
        nombre,
        carreraId: carreraCursoId ? Number(carreraCursoId) : null,
        totalEstudiantes,
        label: `NRC ${nrc} - ${nombre} - Sección ${seccionNum} (${labelAlumnos})`,
      };
    });
  }, [esProfesorRegistrando, sinGruposPeriodoActual, misGrupos]);

  // Grupos de Experiencia Recepcional filtrados estrictamente por la Licenciatura (carreraId) seleccionada
  const gruposOptions: GrupoEROption[] = useMemo(() => {
    if (!esProfesorRegistrando || sinGruposPeriodoActual) return [];
    if (!carreraId) return todosGruposOptions;

    const filtrados = todosGruposOptions.filter((g) => {
      if (!g.carreraId) return true;
      return Number(g.carreraId) === Number(carreraId);
    });

    return filtrados.length > 0 ? filtrados : todosGruposOptions;
  }, [esProfesorRegistrando, sinGruposPeriodoActual, todosGruposOptions, carreraId]);

  // Grupo actualmente seleccionado en el dropdown (o el primero de la carrera seleccionada por defecto)
  const grupoActivo = useMemo(() => {
    if (!esProfesorRegistrando || misGrupos.length === 0) return null;
    if (grupoSeleccionadoId) {
      const encontrado = misGrupos.find(
        (g) =>
          String(g.curso?.Id_Curso ?? g.curso?.NRC ?? g.idAsignacion) === String(grupoSeleccionadoId)
      );
      if (encontrado) return encontrado;
    }
    // Si no hay seleccionado o no coincide, tomar el primer grupo de la carrera seleccionada
    const primerGrupoDeCarrera = misGrupos.find((g) => {
      const cId =
        g.curso?.Id_Carrera ??
        g.curso?.Carrera?.Id_Carrera ??
        (g as any).carrera?.Id_Carrera;
      return !carreraId || !cId || Number(cId) === Number(carreraId);
    });

    return primerGrupoDeCarrera || misGrupos[0];
  }, [esProfesorRegistrando, misGrupos, grupoSeleccionadoId, carreraId]);

  // Sincronizar selección inicial de Licenciatura cuando se cargan las carreras con grupos
  useEffect(() => {
    if (isOpen && esProfesorRegistrando && carrerasDisponibles.length > 0) {
      const carreraValida = carrerasDisponibles.some((c) => c.id === Number(carreraId));
      if (!carreraId || !carreraValida) {
        const primeraCarrera = carrerasDisponibles[0];
        setCarreraId(primeraCarrera.id);
      }
    }
  }, [isOpen, esProfesorRegistrando, carrerasDisponibles, carreraId]);

  // Sincronizar selección de grupo cuando cambian los grupos disponibles de la carrera seleccionada
  useEffect(() => {
    if (isOpen && esProfesorRegistrando && gruposOptions.length > 0) {
      const existeSeleccion = gruposOptions.some((opt) => opt.value === grupoSeleccionadoId);
      if (!grupoSeleccionadoId || !existeSeleccion) {
        const primerGrupo = gruposOptions[0];
        setGrupoSeleccionadoId(primerGrupo.value);
      }
    }
  }, [isOpen, esProfesorRegistrando, gruposOptions, grupoSeleccionadoId]);

  // Extraer estudiantes únicamente del grupo de ER seleccionado en el dropdown
  const estudiantesGrupoActual = useMemo(() => {
    const lista: Array<{
      matricula: string;
      nombreCompleto: string;
      correo?: string;
      nrc?: string;
      nombreCurso?: string;
      seccion?: number;
    }> = [];

    if (!grupoActivo) return lista;

    const nrc = grupoActivo.curso?.NRC || '';
    const nombreCurso = grupoActivo.curso?.Nombre || 'Experiencia Recepcional';
    const seccion = Number(grupoActivo.curso?.Seccion) || 1;
    (grupoActivo.estudiantes || []).forEach((est) => {
      if (!lista.some((e) => e.matricula === est.Matricula)) {
        lista.push({
          matricula: est.Matricula,
          nombreCompleto: est.NombreCompleto,
          correo: est.CorreoInstitucional,
          nrc,
          nombreCurso,
          seccion,
        });
      }
    });

    return lista;
  }, [grupoActivo]);

  // Información contextual del grupo y periodo para mostrar al profesor
  const infoGrupos = useMemo(() => {
    if (!esProfesorRegistrando) return undefined;
    if (sinGruposPeriodoActual) return undefined;
    const nrcActivo = grupoActivo?.curso?.NRC || 'asignado';
    const nombreActivo = grupoActivo?.curso?.Nombre || 'Experiencia Recepcional';
    const seccionActiva = Number(grupoActivo?.curso?.Seccion) || 1;
    const periodoNom = periodoActual?.Nomenclatura ? ` (${periodoActual.Nomenclatura})` : '';
    return `Mostrando alumnos del grupo${periodoNom}: NRC ${nrcActivo} - ${nombreActivo} - Sección ${seccionActiva}.`;
  }, [esProfesorRegistrando, sinGruposPeriodoActual, grupoActivo, periodoActual]);

  const participantesLista: any[] = useMemo(() => {
    if (participantesDetalle?.academicos && participantesDetalle.academicos.length > 0) {
      return participantesDetalle.academicos;
    }
    return (
      (trabajoToEdit as any)?.academicos ||
      (trabajoToEdit as any)?.participantes ||
      trabajoToEdit?.ParticipantesTrabajos ||
      (trabajoToEdit as any)?.Participantes ||
      []
    );
  }, [participantesDetalle, trabajoToEdit]);

  const externosLista: any[] = useMemo(() => {
    if (
      participantesDetalle?.participantesExternos &&
      participantesDetalle.participantesExternos.length > 0
    ) {
      return participantesDetalle.participantesExternos;
    }
    return (
      (trabajoToEdit as any)?.participantesExternos ||
      (trabajoToEdit as any)?.ParticipantesExternosTrabajos ||
      trabajoToEdit?.ParticipantesExternosTrabajos ||
      []
    );
  }, [participantesDetalle, trabajoToEdit]);

  const participantesExternosOptions: SelectOption[] = useMemo(() => {
    return participantesExternos.map((ext) => ({
      value: String(ext.Id_ParticipanteExt),
      label: `${ext.Nombre} ${ext.ApellidoP} ${ext.ApellidoM || ''}`.trim(),
      sublabel: [ext.Institucion, ext.CorreoElectronico].filter(Boolean).join(' • '),
    }));
  }, [participantesExternos]);

  const estudiantesLista: any[] = useMemo(() => {
    if (participantesDetalle?.estudiantes && participantesDetalle.estudiantes.length > 0) {
      return participantesDetalle.estudiantes;
    }
    return (
      (trabajoToEdit as any)?.estudiantes ||
      trabajoToEdit?.EstudianteTrabajos ||
      (trabajoToEdit as any)?.Estudiantes ||
      []
    );
  }, [participantesDetalle, trabajoToEdit]);

  const academicosOptions: SelectOption[] = useMemo(() => {
    return academicos.map((ac) => ({
      value: ac.Numero_Personal !== undefined && ac.Numero_Personal !== null ? String(ac.Numero_Personal) : '',
      label: `${ac.Nombre} ${ac.ApellidoP} ${ac.ApellidoM || ''}`.trim(),
      sublabel: ac.CorreoInstitucional,
    }));
  }, [academicos]);

  // Opciones de estudiantes:
  // - Si es profesor registrando: únicamente alumnos inscritos en su grupo de ER del periodo escolar actual
  // - Si es directivo o en modo edición: estudiantes del catálogo general o asignados
  const estudiantesOptions: SelectOption[] = useMemo(() => {
    if (esProfesorRegistrando) {
      return estudiantesGrupoActual.map((est) => ({
        value: est.matricula,
        label: `${est.nombreCompleto} (${est.matricula})`,
        sublabel: `NRC ${est.nrc} - ${est.nombreCurso} - Sección ${est.seccion || 1}${est.correo ? ` • ${est.correo}` : ''}`,
      }));
    }

    return estudiantes.map((est) => ({
      value: est.Matricula,
      label: `${est.NombreCompleto} (${est.Matricula})`,
      sublabel: est.CorreoInstitucional,
    }));
  }, [esProfesorRegistrando, estudiantesGrupoActual, estudiantes]);

  useEffect(() => {
    if (isOpen) {
      if (trabajoToEdit) {
        setTitulo(trabajoToEdit.Titulo || '');
        setModalidad(trabajoToEdit.Modalidad || 'Monografía');
        setCarreraId(trabajoToEdit.Id_Carrera || trabajoToEdit.Carrera?.Id_Carrera || 1);
        setLugarId(trabajoToEdit.Id_Lugar || trabajoToEdit.Lugar?.Id_Lugar || 1);
        const tExistente = extraerTomo(trabajoToEdit);
        const fExistente = extraerNumeroFolio(trabajoToEdit);
        folioLibro.resetFolio(
          tExistente,
          fExistente,
          formatFolioString(tExistente, fExistente)
        );
        setResultado(trabajoToEdit.Resultado || 'Pendiente');

        if (trabajoToEdit.Fecha_defensa) {
          const { fecha: pFecha, horaInicio: pHoraInicio, horaFin: pHoraFin } = extraerFechaYHoras(
            trabajoToEdit.Fecha_defensa,
            trabajoToEdit.Fecha_fin_defensa
          );
          setFecha(pFecha);
          setHoraInicio(pHoraInicio);
          setHoraFin(pHoraFin);
          setFechaHora(pFecha && pHoraInicio ? `${pFecha}T${pHoraInicio}` : '');
        } else {
          setFecha('');
          setHoraInicio('10:00');
          setHoraFin('12:00');
          setFechaHora('');
        }

        const mats = estudiantesLista
          .map((e: any) => e.Matricula || e.matricula || e.Estudiante?.Matricula || e.estudiante?.Matricula)
          .filter(Boolean) as string[];

        setMatriculasEstudiantes(mats.length > 0 ? mats : ['']);

        setDirectorId(findNumeroPersonalByRol(participantesLista, 1, 'director'));
        setCodirectorId(findNumeroPersonalByRol(participantesLista, 2, 'codirector'));
        setPresidenteId(findNumeroPersonalByRol(participantesLista, 3, 'presidente'));
        setSecretarioId(findNumeroPersonalByRol(participantesLista, 4, 'secretario'));
        setVocalId(findNumeroPersonalByRol(participantesLista, 5, 'vocal'));
        setSinodalId(findNumeroPersonalByRol(participantesLista, 6, 'sinodal'));

        if (externosLista.length > 0) {
          const primerExterno = externosLista[0];
          const extId = primerExterno.Id_ParticipanteExt || primerExterno.ParticipanteExterno?.Id_ParticipanteExt;
          const rolId = primerExterno.Id_rol || 2;
          setParticipanteExternoId(extId !== undefined ? String(extId) : undefined);
          setParticipanteExternoRolId(Number(rolId) || 2);
          setIncluirParticipanteExterno(true);
        } else {
          setParticipanteExternoId(undefined);
          setParticipanteExternoRolId(2);
          setIncluirParticipanteExterno(false);
        }
      } else {
        setTitulo('');
        setModalidad('Monografía');
        setCarreraId(userCarreraId || 1);
        setLugarId(1);
        setFecha('');
        setHoraInicio('10:00');
        setHoraFin('12:00');
        setFechaHora('');
        folioLibro.resetFolio(undefined, undefined, 'Pendiente');
        setResultado('Pendiente');
        setMatriculasEstudiantes(['']);
        setGrupoSeleccionadoId('');
        setParticipanteExternoId(undefined);
        setParticipanteExternoRolId(2);
        setIncluirParticipanteExterno(false);
        // Si el usuario es docente, director o coordinador registrando para su grupo, preasignarlo como Director del trabajo
        const titularDirector = (esDocenteUser || esDirectorUser || esCoordinadorUser) && user?.numeroPersonal ? String(user.numeroPersonal) : undefined;
        setDirectorId(titularDirector);
        setCodirectorId(undefined);
        setPresidenteId(undefined);
        setSecretarioId(undefined);
        setVocalId(undefined);
        setSinodalId(undefined);
      }
      setErrors({});
    }
  }, [isOpen, trabajoToEdit]);


  // Sincronizar participantes cuando lleguen datos de la API o cambie la lista de participantes
  useEffect(() => {
    if (isOpen && trabajoToEdit && participantesLista.length > 0) {
      const d = findNumeroPersonalByRol(participantesLista, 1, 'director');
      const cd = findNumeroPersonalByRol(participantesLista, 2, 'codirector');
      const pres = findNumeroPersonalByRol(participantesLista, 3, 'presidente');
      const sec = findNumeroPersonalByRol(participantesLista, 4, 'secretario');
      const voc = findNumeroPersonalByRol(participantesLista, 5, 'vocal');
      const sin = findNumeroPersonalByRol(participantesLista, 6, 'sinodal');

      if (d !== undefined) setDirectorId(d);
      if (cd !== undefined) setCodirectorId(cd);
      if (pres !== undefined) setPresidenteId(pres);
      if (sec !== undefined) setSecretarioId(sec);
      if (voc !== undefined) setVocalId(voc);
      if (sin !== undefined) setSinodalId(sin);
    }
  }, [isOpen, trabajoToEdit, participantesLista]);

  // Sincronizar participante externo cuando lleguen datos de la API
  useEffect(() => {
    if (isOpen && trabajoToEdit && externosLista.length > 0) {
      const primerExterno = externosLista[0];
      const extId = primerExterno.Id_ParticipanteExt || primerExterno.ParticipanteExterno?.Id_ParticipanteExt;
      const rolId = primerExterno.Id_rol || 2;
      if (extId !== undefined) {
        setParticipanteExternoId(String(extId));
        setParticipanteExternoRolId(Number(rolId) || 2);
        setIncluirParticipanteExterno(true);
      }
    }
  }, [isOpen, trabajoToEdit, externosLista]);

  const handleNuevoParticipanteExternoSuccess = async (nuevo: ParticipanteExterno) => {
    await refetchParticipantesExternos();
    setParticipanteExternoId(String(nuevo.Id_ParticipanteExt));
    setIncluirParticipanteExterno(true);
  };

  // Sincronizar estudiantes cuando lleguen datos de la API
  useEffect(() => {
    if (isOpen && trabajoToEdit && estudiantesLista.length > 0) {
      const mats = estudiantesLista
        .map((e: any) => e.Matricula || e.matricula || e.Estudiante?.Matricula || e.estudiante?.Matricula)
        .filter(Boolean) as string[];
      if (mats.length > 0) {
        setMatriculasEstudiantes(mats);
      }
    }
  }, [isOpen, trabajoToEdit, estudiantesLista]);

  // Reglas de negocio CU-05:
  const estadoNombreActual = normalizeEstadoNombre(
    trabajoToEdit?.EstadoListum?.EstadoNombre || trabajoToEdit?.EstadoLista?.EstadoNombre
  );
  const isFinalizado = estadoNombreActual === 'Finalizado';
  const isFolioResultadoLocked = !isFinalizado;



  const handleCarreraChange = (nuevaCarreraId: number) => {
    setCarreraId(nuevaCarreraId);
    if (esProfesorRegistrando) {
      const gruposDeNuevaCarrera = todosGruposOptions.filter(
        (g) => !g.carreraId || Number(g.carreraId) === Number(nuevaCarreraId)
      );
      const primerGrupo = gruposDeNuevaCarrera[0];
      setGrupoSeleccionadoId(primerGrupo?.value || '');
      setMatriculasEstudiantes(['']);
      setErrors((prev) => {
        const next = { ...prev };
        delete next.carreraId;
        delete next.estudiantes;
        return next;
      });
    }
  };

  const handleGrupoChange = (nuevoGrupoId: string) => {
    setGrupoSeleccionadoId(nuevoGrupoId);
    setMatriculasEstudiantes(['']);
    setErrors((prev) => {
      if (!prev.estudiantes) return prev;
      const next = { ...prev };
      delete next.estudiantes;
      return next;
    });
  };

  const handleAddEstudiante = () => {
    setMatriculasEstudiantes((prev) => [...prev, '']);
  };

  const handleRemoveEstudiante = (indexToRemove: number) => {
    setMatriculasEstudiantes((prev) => {
      const updated = prev.filter((_, idx) => idx !== indexToRemove);
      return updated.length === 0 ? [''] : updated;
    });
  };

  const handleEstudianteChange = (index: number, val: string | number | undefined) => {
    const matriculaStr = val ? String(val) : '';
    setMatriculasEstudiantes((prev) =>
      prev.map((m, idx) => (idx === index ? matriculaStr : m))
    );
  };

  // Validación de conflicto de horario y lugar / carrera mediante hook especializado
  const { conflictoLugar, conflictoCarrera, disponibilidadApi } = useAgendaDisponibilidad({
    isOpen,
    fecha,
    horaInicio,
    horaFin,
    lugarId,
    carreraId,
    existingTrabajos,
    trabajoToEdit,
  });

  const lugarConflictivo = conflictoLugar || conflictoCarrera;


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: { [key: string]: string } = {};

    const trimmedTitulo = titulo.trim();
    if (!trimmedTitulo) {
      newErrors.titulo = 'El título del trabajo recepcional es requerido.';
    } else if (trimmedTitulo.length < 5) {
      newErrors.titulo = 'El título debe tener al menos 5 caracteres.';
    } else if (trimmedTitulo.length > 255) {
      newErrors.titulo = 'El título no debe exceder los 255 caracteres.';
    } else {
      const errorMalicioso = detectarContenidoMalicioso(trimmedTitulo);
      if (errorMalicioso) {
        newErrors.titulo = errorMalicioso;
      }
    }

    if (!carreraId || Number(carreraId) <= 0) {
      newErrors.carreraId = 'Debe seleccionar una licenciatura válida.';
    }

    if (!modalidad || !modalidad.trim()) {
      newErrors.modalidad = 'Debe seleccionar una modalidad válida.';
    }

    if (!fecha || !fecha.trim()) {
      newErrors.fecha = 'Debe seleccionar una fecha para la defensa.';
    }
    if (!horaInicio || !horaInicio.trim()) {
      newErrors.horaInicio = 'Debe indicar la hora de inicio de la defensa.';
    }
    if (!horaFin || !horaFin.trim()) {
      newErrors.horaFin = 'Debe indicar la hora de finalización de la defensa.';
    } else if (horaInicio && horaFin <= horaInicio) {
      newErrors.horaFin = 'La hora de finalización debe ser estrictamente posterior a la hora de inicio.';
    }

    if (conflictoLugar) {
      newErrors.lugar = `Recinto ocupado por "${conflictoLugar.Titulo}" (${conflictoLugar.horaInicio} - ${conflictoLugar.horaFin}).`;
    }
    if (conflictoCarrera) {
      newErrors.carreraId = `Conflicto de carrera simultánea: Ya existe una defensa programada para ${conflictoCarrera.carreraNombre} el mismo día de ${conflictoCarrera.horaInicio} a ${conflictoCarrera.horaFin}.`;
    }

    if (!lugarId || Number(lugarId) <= 0) {
      newErrors.lugar = 'Debe seleccionar un recinto/lugar para la defensa.';
    }

    if (esProfesorRegistrando && sinGruposPeriodoActual) {
      newErrors.estudiantes =
        'No cuenta con un grupo de Experiencia Recepcional asignado en el periodo escolar vigente. No es posible registrar el trabajo.';
    }

    const validMatriculas = matriculasEstudiantes.filter((m) => m && m.trim() !== '');
    if (validMatriculas.length === 0) {
      newErrors.estudiantes = 'Debe asignar al menos un estudiante al trabajo recepcional.';
    } else if (matriculasEstudiantes.some((m) => !m || !m.trim())) {
      newErrors.estudiantes =
        'Todos los campos de estudiantes deben tener un estudiante seleccionado o ser eliminados.';
    } else {
      const matriculasUnicas = new Set(validMatriculas);
      if (matriculasUnicas.size !== validMatriculas.length) {
        newErrors.estudiantes = 'No puede seleccionar dos veces al mismo estudiante.';
      } else if (esProfesorRegistrando) {
        // Validación estricta para profesor: los alumnos deben pertenecer a su grupo de ER activo
        const permitidas = new Set(estudiantesGrupoActual.map((e) => e.matricula));
        const invalidas = validMatriculas.filter((m) => !permitidas.has(m));
        if (invalidas.length > 0) {
          newErrors.estudiantes = `El alumno (${invalidas.join(
            ', '
          )}) no está inscrito en tus grupos de Experiencia Recepcional del periodo escolar actual.`;
        }
      }
    }

    if (incluirParticipanteExterno && (!participanteExternoId || !String(participanteExternoId).trim())) {
      newErrors.participanteExterno = 'Debe seleccionar un participante externo o desactivar la opción.';
    }

    const externoEsDirector = incluirParticipanteExterno && Boolean(participanteExternoId) && participanteExternoRolId === 1;
    const externoEsSecretario = incluirParticipanteExterno && Boolean(participanteExternoId) && participanteExternoRolId === 4;
    const externoEsVocal = incluirParticipanteExterno && Boolean(participanteExternoId) && participanteExternoRolId === 5;

    // 7. Comité Académico (Director, Secretario y Vocal son obligatorios; los demás son opcionales)
    if (!directorId && !externoEsDirector) {
      newErrors.director = 'Debe seleccionar al Director del comité.';
    }
    if (!secretarioId && !externoEsSecretario) {
      newErrors.secretario = 'Debe seleccionar al Secretario del jurado.';
    }
    if (!vocalId && !externoEsVocal) {
      newErrors.vocal = 'Debe seleccionar al Vocal del jurado.';
    }

    // Verificar exclusividad de profesores:
    // Regla: Cada rol debe ser un profesor distinto, excepto que el Director puede ser también el Presidente
    const rolesAsignados: { rol: string; id: string | number }[] = [];
    if (directorId) rolesAsignados.push({ rol: 'Director', id: directorId });
    if (codirectorId) rolesAsignados.push({ rol: 'Codirector', id: codirectorId });
    if (presidenteId) rolesAsignados.push({ rol: 'Presidente', id: presidenteId });
    if (secretarioId) rolesAsignados.push({ rol: 'Secretario', id: secretarioId });
    if (vocalId) rolesAsignados.push({ rol: 'Vocal', id: vocalId });
    if (sinodalId) rolesAsignados.push({ rol: 'Sinodal/Lector', id: sinodalId });

    for (let i = 0; i < rolesAsignados.length; i++) {
      for (let j = i + 1; j < rolesAsignados.length; j++) {
        const a = rolesAsignados[i];
        const b = rolesAsignados[j];
        if (String(a.id) === String(b.id)) {
          const esDirectorYPresidente =
            (a.rol === 'Director' && b.rol === 'Presidente') ||
            (a.rol === 'Presidente' && b.rol === 'Director');
          if (!esDirectorYPresidente) {
            newErrors.comite = `Un profesor no puede desempeñar simultáneamente los roles de ${a.rol} y ${b.rol}.`;
            break;
          }
        }
      }
      if (newErrors.comite) break;
    }

    const tomoVal =
      folioLibro.tomo !== undefined && folioLibro.tomo !== null ? Number(folioLibro.tomo) : 1;
    const folioVal =
      folioLibro.numeroFolio !== undefined && folioLibro.numeroFolio !== null
        ? Number(folioLibro.numeroFolio)
        : 0;

    if (folioLibro.tomo !== undefined && (isNaN(tomoVal) || tomoVal < 1)) {
      newErrors.tomo = 'El Tomo debe ser un número entero mayor o igual a 1.';
    }

    if (folioLibro.numeroFolio !== undefined && (isNaN(folioVal) || folioVal < 0 || folioVal > 100)) {
      newErrors.numeroFolio = 'El folio debe ser un número entre 0 y 100 (0 para pendiente).';
    } else if (folioVal > 0) {
      // Regla institucional: el folio no debe estar ya ocupado en esa carrera
      const conflictoFolio = existingTrabajos.find((t) => {
        if (trabajoToEdit && t.Id_TrabajoR === trabajoToEdit.Id_TrabajoR) return false;
        const cId = t.Id_Carrera || t.Carrera?.Id_Carrera;
        if (Number(cId) !== Number(carreraId)) return false;
        const tTomo = extraerTomo(t);
        const tFolio = extraerNumeroFolio(t);
        return Number(tTomo) === Number(tomoVal) && Number(tFolio) === Number(folioVal);
      });

      if (conflictoFolio) {
        newErrors.numeroFolio = `El Folio ${folioVal} del Tomo ${tomoVal} ya se encuentra ocupado en esta carrera por el trabajo "${conflictoFolio.Titulo}".`;
      } else if (folioLibro.foliosOcupados.includes(folioVal)) {
        newErrors.numeroFolio = `El Folio ${folioVal} del Tomo ${tomoVal} ya se encuentra ocupado en esta carrera.`;
      } else if (folioLibro.conflictoFolioBackend) {
        newErrors.numeroFolio = folioLibro.conflictoFolioBackend;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast.error('Por favor complete todos los campos obligatorios con información válida.');
      return;
    }

    const participantes: Array<{ Numero_Personal: string | number; Id_rol: number }> = [];
    if (directorId && (!incluirParticipanteExterno || participanteExternoRolId !== 1)) {
      participantes.push({ Numero_Personal: directorId, Id_rol: 1 });
    }
    if (codirectorId && (!incluirParticipanteExterno || participanteExternoRolId !== 2)) {
      participantes.push({ Numero_Personal: codirectorId, Id_rol: 2 });
    }
    // Solo registrar presidente si es un profesor distinto al director para evitar duplicados en BD
    if (
      presidenteId &&
      String(presidenteId) !== String(directorId) &&
      (!incluirParticipanteExterno || participanteExternoRolId !== 3)
    ) {
      participantes.push({ Numero_Personal: presidenteId, Id_rol: 3 });
    }
    if (secretarioId && (!incluirParticipanteExterno || participanteExternoRolId !== 4)) {
      participantes.push({ Numero_Personal: secretarioId, Id_rol: 4 });
    }
    if (vocalId && (!incluirParticipanteExterno || participanteExternoRolId !== 5)) {
      participantes.push({ Numero_Personal: vocalId, Id_rol: 5 });
    }
    if (sinodalId && (!incluirParticipanteExterno || participanteExternoRolId !== 6)) {
      participantes.push({ Numero_Personal: sinodalId, Id_rol: 6 });
    }

    const participantesExternosPayload: Array<{ Id_ParticipanteExt: number; Id_rol: number }> = [];
    if (incluirParticipanteExterno && participanteExternoId) {
      participantesExternosPayload.push({
        Id_ParticipanteExt: Number(participanteExternoId),
        Id_rol: Number(participanteExternoRolId),
      });
    }

    const fechaDefensaIso = fecha && horaInicio ? `${fecha}T${horaInicio}:00` : fechaHora;
    const fechaFinDefensaIso = fecha && horaFin ? `${fecha}T${horaFin}:00` : undefined;

    let payloadTomo: number | null = tomoVal;
    let payloadNumeroFolio: number | null = folioVal > 0 ? folioVal : null;
    let payloadFolio: string = folioVal > 0 ? `Tomo ${tomoVal} - Folio ${folioVal}` : 'Pendiente';

    if (!trabajoToEdit && folioVal === 0) {
      payloadTomo = null;
      payloadNumeroFolio = null;
      payloadFolio = 'Pendiente';
    }

    const payload: GuardarTrabajoPayload = {
      Titulo: trimmedTitulo,
      Modalidad: modalidad,
      Fecha: fecha,
      Hora_inicio: horaInicio,
      Hora_fin: horaFin,
      Fecha_defensa: fechaDefensaIso,
      Fecha_fin_defensa: fechaFinDefensaIso,
      Id_Carrera: carreraId,
      Id_Lugar: lugarId,
      Folio: payloadFolio,
      Tomo: payloadTomo,
      Numero_Folio: payloadNumeroFolio,
      Resultado: trabajoToEdit?.Resultado || resultado?.trim() || 'Pendiente',
      participantes,
      participantesExternos: participantesExternosPayload,
      matriculasEstudiantes: validMatriculas,
    };

    try {
      await onSave(payload);
      onClose();
    } catch (err: any) {
      toast.error('Error al guardar el trabajo recepcional', {
        description: err.response?.data?.detalle || err.message || 'Intente nuevamente.',
      });
    }
  };

  return {
    carreraId,
    setCarreraId: handleCarreraChange,
    handleCarreraChange,
    carrerasDisponibles,
    modalidad,
    setModalidad,
    titulo,
    setTitulo,
    fecha,
    setFecha,
    horaInicio,
    setHoraInicio,
    horaFin,
    setHoraFin,
    fechaHora,
    setFechaHora,
    lugarId,
    setLugarId,
    folio: folioLibro.folio,
    setFolio: folioLibro.setFolio,
    tomo: folioLibro.tomo,
    setTomo: folioLibro.setTomo,
    numeroFolio: folioLibro.numeroFolio,
    setNumeroFolio: folioLibro.setNumeroFolio,
    handleTomoChange: folioLibro.handleTomoChange,
    handleNumeroFolioChange: folioLibro.handleNumeroFolioChange,
    resultado,
    setResultado,
    matriculasEstudiantes,
    directorId,
    setDirectorId,
    codirectorId,
    setCodirectorId,
    presidenteId,
    setPresidenteId,
    secretarioId,
    setSecretarioId,
    vocalId,
    setVocalId,
    sinodalId,
    setSinodalId,
    errors,
    academicosOptions,
    estudiantesOptions,
    lugarConflictivo,
    conflictoLugar,
    conflictoCarrera,
    disponibilidadApi,
    isFolioResultadoLocked,
    isJefeCarrera: esJefeCarrera,
    sinGruposPeriodoActual,
    infoGrupos,
    isLoadingGrupos,
    periodoActual,
    gruposOptions,
    grupoSeleccionadoId: grupoSeleccionadoId || gruposOptions[0]?.value || '',
    handleGrupoChange,
    handleAddEstudiante,
    handleRemoveEstudiante,
    handleEstudianteChange,
    handleSubmit,
    participantesExternosOptions,
    participanteExternoId,
    setParticipanteExternoId,
    participanteExternoRolId,
    setParticipanteExternoRolId,
    incluirParticipanteExterno,
    setIncluirParticipanteExterno,
    handleNuevoParticipanteExternoSuccess,
  };
};

