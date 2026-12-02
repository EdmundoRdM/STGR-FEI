import { useState, useMemo, useEffect, useRef } from 'react';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';
import type { GrupoProfesor, GrupoCoordinador } from '@/domain/models/curso.types';
import { CARRERAS_OPCIONES } from '@/presentation/views/profesor/constants/trabajoCatalogos';
import { normalizeEstadoNombre } from '@/utils/roleUtils';

export type SortField = 'folio' | 'modalidad' | 'fecha';
export type SortOrder = 'asc' | 'desc';
export type StatusFilter =
  | 'todos'
  | 'borrador'
  | 'en_recepcion'
  | 'pendiente_validacion'
  | 'validado'
  | 'finalizado';
export type CarreraFilter = 'todas' | number;
export type GrupoFilter = 'todos' | string;
export type TurnoFilter = 'todos' | 'Matutino' | 'Vespertino';

export interface StatusCounts {
  todos: number;
  borrador: number;
  en_recepcion: number;
  pendiente_validacion: number;
  validado: number;
  finalizado: number;
}

export interface CarreraFilterOption {
  id: number;
  nombre: string;
  count: number;
}

export interface GrupoFilterOption {
  id: string;
  nrc: string;
  seccion: number;
  carreraId: number | null;
  label: string;
  count: number;
  matriculas: Set<string>;
}

export interface TurnoFilterOption {
  value: TurnoFilter;
  label: string;
  count: number;
}

const getTrabajoCarreraId = (t: TrabajoRecepcional): number | null => {
  const rawId = t.Id_Carrera ?? t.Carrera?.Id_Carrera;
  if (rawId !== undefined && rawId !== null && Number(rawId) > 0) {
    return Number(rawId);
  }
  const nombre = t.Carrera?.NombreCarrera?.toLowerCase().trim();
  if (nombre) {
    const found = CARRERAS_OPCIONES.find((c) => c.nombre.toLowerCase().trim() === nombre);
    if (found) return found.id;
  }
  return null;
};

const trabajoTieneTurno = (
  t: TrabajoRecepcional,
  turno: 'Matutino' | 'Vespertino'
): boolean => {
  const listaEst = t.estudiantes || t.EstudianteTrabajos || [];
  const target = turno.toLowerCase();
  return listaEst.some((e: any) => {
    const turnoEst = String(e.Estudiante?.Turno ?? e.Turno ?? '')
      .trim()
      .toLowerCase();
    return turnoEst === target;
  });
};

const trabajoPerteneceAGrupo = (
  t: TrabajoRecepcional,
  matriculasGrupo: Set<string>
): boolean => {
  const listaEst = t.estudiantes || t.EstudianteTrabajos || [];
  return listaEst.some((e: any) => {
    const mat = String(e.Matricula ?? e.Estudiante?.Matricula ?? '')
      .trim()
      .toUpperCase();
    return mat !== '' && matriculasGrupo.has(mat);
  });
};

interface UseTrabajosFilterProps {
  trabajos: TrabajoRecepcional[];
  isPersonalAdmin: boolean;
  isSecretariaUser: boolean;
  isSecretariaGrupoUser: boolean;
  isJefeCarreraUser: boolean;
  isCoordinadorUser?: boolean;
  isDocenteUser: boolean;
  tieneGruposERActivos: boolean;
  jefeCarreraId?: number;
  jefeCarreraNombre: string | null;
  coordinadorCarreraId?: number;
  userNumeroPersonal?: string | number;
  misMatriculasEstudiantes: Set<string>;
  gruposProfesor?: GrupoProfesor[];
  gruposCoordinador?: GrupoCoordinador[];
}

export const useTrabajosFilter = ({
  trabajos,
  isPersonalAdmin,
  isSecretariaUser,
  isSecretariaGrupoUser,
  isJefeCarreraUser,
  isCoordinadorUser = false,
  isDocenteUser,
  tieneGruposERActivos,
  jefeCarreraId,
  jefeCarreraNombre,
  coordinadorCarreraId,
  userNumeroPersonal,
  misMatriculasEstudiantes,
  gruposProfesor = [],
  gruposCoordinador = [],
}: UseTrabajosFilterProps) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [carreraFilter, setCarreraFilter] = useState<CarreraFilter>('todas');
  const [grupoFilter, setGrupoFilter] = useState<GrupoFilter>('todos');
  const [turnoFilter, setTurnoFilter] = useState<TurnoFilter>('todos');
  const [sortField, setSortField] = useState<SortField | null>('fecha');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // Referencia para saber cuándo el profesor cambió de carrera y preseleccionar la primera sección de esa carrera
  const lastProfesorCarreraRef = useRef<CarreraFilter | null>(null);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const normalizedGrupos = useMemo(() => {
    const source: Array<GrupoProfesor | GrupoCoordinador> = isCoordinadorUser
      ? gruposCoordinador
      : isDocenteUser
        ? gruposProfesor
        : [];

    const mapByNrc = new Map<
      string,
      {
        id: string;
        nrc: string;
        nombre: string;
        seccion: number;
        carreraId: number | null;
        matriculas: Set<string>;
      }
    >();

    // Contador auxiliar por carrera en caso de que algún registro antiguo no traiga Seccion explícita
    const seccionFallbackByCarrera = new Map<number, number>();

    source.forEach((g) => {
      const nrc = String(g.curso?.NRC ?? g.curso?.Id_Curso ?? g.idAsignacion ?? '').trim();
      if (!nrc) return;

      const nombreLimpio =
        (g.curso?.Nombre || 'Experiencia Recepcional')
          .replace(/\s*-\s*Grupo\s*\d+.*$/i, '')
          .trim() || 'Experiencia Recepcional';

      const rawCarreraId =
        g.curso?.Id_Carrera ??
        g.curso?.Carrera?.Id_Carrera ??
        (g as any).carrera?.Id_Carrera ??
        g.estudiantes?.[0]?.Carrera?.Id_Carrera ??
        (isCoordinadorUser ? coordinadorCarreraId : null);

      const carreraId =
        rawCarreraId !== undefined && rawCarreraId !== null && Number(rawCarreraId) > 0
          ? Number(rawCarreraId)
          : null;

      let existing = mapByNrc.get(nrc);
      if (!existing) {
        let seccionNum = Number(g.curso?.Seccion);
        if (!seccionNum || isNaN(seccionNum)) {
          const matchNombre = (g.curso?.Nombre || '').match(/(?:grupo|secci[oó]n)\s*(\d+)/i);
          if (matchNombre) {
            seccionNum = Number(matchNombre[1]);
          } else {
            const cKey = carreraId || 0;
            const nextSec = (seccionFallbackByCarrera.get(cKey) || 0) + 1;
            seccionFallbackByCarrera.set(cKey, nextSec);
            seccionNum = nextSec;
          }
        }

        existing = {
          id: nrc,
          nrc,
          nombre: nombreLimpio,
          seccion: seccionNum,
          carreraId,
          matriculas: new Set<string>(),
        };
        mapByNrc.set(nrc, existing);
      }

      (g.estudiantes || []).forEach((est) => {
        if (est?.Matricula) {
          existing!.matriculas.add(String(est.Matricula).trim().toUpperCase());
        }
      });
    });

    return Array.from(mapByNrc.values()).sort((a, b) => {
      if ((a.carreraId || 0) !== (b.carreraId || 0)) {
        return (a.carreraId || 0) - (b.carreraId || 0);
      }
      if (a.seccion !== b.seccion) {
        return a.seccion - b.seccion;
      }
      return a.nrc.localeCompare(b.nrc);
    });
  }, [isCoordinadorUser, isDocenteUser, gruposCoordinador, gruposProfesor, coordinadorCarreraId]);

  const roleFilteredTrabajos = useMemo(() => {
    let result = [...trabajos];

    // Regla de Visibilidad estricta para Directivos y Secretarías:
    // El estado "En borrador" solo es visible para el profesor o el coordinador.
    if (isPersonalAdmin) {
      result = result.filter((t) => {
        const estado = normalizeEstadoNombre(
          t.EstadoListum?.EstadoNombre || t.EstadoLista?.EstadoNombre
        );
        if (
          estado === 'En recepción' ||
          estado === 'Pendiente de validación' ||
          estado === 'Validado' ||
          estado === 'Finalizado'
        ) {
          return true;
        }
        if (
          !isSecretariaUser &&
          !isSecretariaGrupoUser &&
          tieneGruposERActivos &&
          estado === 'Borrador'
        ) {
          const userNum = String(userNumeroPersonal ?? '').trim();
          const esPropioBorrador = (t.academicos || t.ParticipantesTrabajos || []).some((p: any) => {
            const num = String(p.Academico?.Numero_Personal ?? p.Numero_Personal ?? '').trim();
            return num === userNum;
          });
          if (esPropioBorrador) return true;
        }
        return false;
      });
    }

    // Regla de Visibilidad estricta para Jefe de Carrera
    if (isJefeCarreraUser && jefeCarreraId) {
      result = result.filter((t) => {
        const carreraIdTrabajo = t.Id_Carrera || t.Carrera?.Id_Carrera;
        if (carreraIdTrabajo !== undefined && carreraIdTrabajo !== null) {
          return Number(carreraIdTrabajo) === Number(jefeCarreraId);
        }
        if (jefeCarreraNombre && t.Carrera?.NombreCarrera) {
          return t.Carrera.NombreCarrera.toLowerCase().trim() === jefeCarreraNombre.toLowerCase().trim();
        }
        return false;
      });
    }

    // Regla de Visibilidad para Coordinador Académico
    if (isCoordinadorUser) {
      const userNum = String(userNumeroPersonal ?? '').trim();
      result = result.filter((t) => {
        const tieneEstudianteDeCarrera = (t.estudiantes || t.EstudianteTrabajos || []).some((e: any) => {
          const mat = String(e.Matricula ?? e.Estudiante?.Matricula ?? '').trim().toUpperCase();
          return mat !== '' && misMatriculasEstudiantes.has(mat);
        });
        if (tieneEstudianteDeCarrera) return true;

        if (coordinadorCarreraId) {
          const cId = t.Id_Carrera || t.Carrera?.Id_Carrera;
          if (cId && Number(cId) === Number(coordinadorCarreraId)) {
            return true;
          }
        }

        const estado = normalizeEstadoNombre(
          t.EstadoListum?.EstadoNombre || t.EstadoLista?.EstadoNombre
        );
        if (estado === 'Borrador' && userNum) {
          const esPropioBorrador = (t.academicos || t.ParticipantesTrabajos || []).some((p: any) => {
            const num = String(p.Academico?.Numero_Personal ?? p.Numero_Personal ?? '').trim();
            return num === userNum;
          });
          if (esPropioBorrador) return true;
        }

        return false;
      });
    }

    // Regla de Visibilidad estricta para Profesor
    if (isDocenteUser && !isCoordinadorUser) {
      const userNum = String(userNumeroPersonal ?? '').trim();
      result = result.filter((t) => {
        const tieneEstudianteDeMiGrupo = (t.estudiantes || t.EstudianteTrabajos || []).some((e: any) => {
          const mat = String(e.Matricula ?? e.Estudiante?.Matricula ?? '').trim().toUpperCase();
          return mat !== '' && misMatriculasEstudiantes.has(mat);
        });

        if (tieneEstudianteDeMiGrupo) return true;

        const estado = normalizeEstadoNombre(
          t.EstadoListum?.EstadoNombre || t.EstadoLista?.EstadoNombre
        );
        if (estado === 'Borrador' && userNum) {
          const esPropioBorrador = (t.academicos || t.ParticipantesTrabajos || []).some((p: any) => {
            const num = String(p.Academico?.Numero_Personal ?? p.Numero_Personal ?? '').trim();
            return num === userNum;
          });
          if (esPropioBorrador) return true;
        }

        return false;
      });
    }

    return result;
  }, [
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
    userNumeroPersonal,
    misMatriculasEstudiantes,
  ]);

  // 2. Opciones de carrera con sus conteos:
  // - Para Profesor: SOLO las carreras en las que el profesor tiene grupos de Experiencia Recepcional.
  // - Para otros roles con selector de carrera: todas las carreras del catálogo.
  const carreraOptions = useMemo<CarreraFilterOption[]>(() => {
    const countsById = new Map<number, number>();
    roleFilteredTrabajos.forEach((t) => {
      const cId = getTrabajoCarreraId(t);
      if (cId !== null) {
        countsById.set(cId, (countsById.get(cId) || 0) + 1);
      }
    });

    if (isDocenteUser && !isCoordinadorUser) {
      const carrerasProfesorIds = new Set<number>();
      normalizedGrupos.forEach((g) => {
        if (g.carreraId) {
          carrerasProfesorIds.add(g.carreraId);
        }
      });

      const filtradas = CARRERAS_OPCIONES.filter((c) => carrerasProfesorIds.has(c.id));
      const baseList = filtradas.length > 0 ? filtradas : CARRERAS_OPCIONES;

      return baseList.map((c) => ({
        id: c.id,
        nombre: c.nombre,
        count: countsById.get(c.id) || 0,
      }));
    }

    return CARRERAS_OPCIONES.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      count: countsById.get(c.id) || 0,
    }));
  }, [roleFilteredTrabajos, isDocenteUser, isCoordinadorUser, normalizedGrupos]);

  // Selección por defecto para Profesor: primera carrera que encuentre
  useEffect(() => {
    if (isDocenteUser && !isCoordinadorUser && carreraOptions.length > 0) {
      const validSelection =
        carreraFilter !== 'todas' &&
        carreraOptions.some((c) => c.id === Number(carreraFilter));
      if (!validSelection) {
        setCarreraFilter(carreraOptions[0].id);
      }
    }
  }, [isDocenteUser, isCoordinadorUser, carreraOptions, carreraFilter]);

  const carreraFilteredTrabajos = useMemo(() => {
    if (carreraFilter === 'todas') return roleFilteredTrabajos;
    return roleFilteredTrabajos.filter((t) => getTrabajoCarreraId(t) === Number(carreraFilter));
  }, [roleFilteredTrabajos, carreraFilter]);

  const grupoOptions = useMemo<GrupoFilterOption[]>(() => {
    if (!isDocenteUser && !isCoordinadorUser) return [];

    const relevantes = normalizedGrupos.filter((g) => {
      if (isCoordinadorUser) {
        return !coordinadorCarreraId || !g.carreraId || g.carreraId === Number(coordinadorCarreraId);
      }
      if (carreraFilter !== 'todas' && g.carreraId) {
        return g.carreraId === Number(carreraFilter);
      }
      return true;
    });

    return relevantes.map((g) => {
      const count = carreraFilteredTrabajos.filter((t) =>
        trabajoPerteneceAGrupo(t, g.matriculas)
      ).length;

      return {
        id: g.id,
        nrc: g.nrc,
        seccion: g.seccion,
        carreraId: g.carreraId,
        label: `NRC ${g.nrc} - ${g.nombre} - Sección ${g.seccion}`,
        count,
        matriculas: g.matriculas,
      };
    });
  }, [
    isDocenteUser,
    isCoordinadorUser,
    normalizedGrupos,
    coordinadorCarreraId,
    carreraFilter,
    carreraFilteredTrabajos,
  ]);

  // Selección por defecto de Grupo para Profesor: primera sección (Sección - NRC) de la carrera seleccionada
  useEffect(() => {
    if (isDocenteUser && !isCoordinadorUser) {
      if (grupoOptions.length > 0) {
        const carreraChanged = lastProfesorCarreraRef.current !== carreraFilter;
        const currentExists =
          grupoFilter === 'todos' || grupoOptions.some((g) => g.id === grupoFilter);

        if (carreraChanged || !currentExists) {
          lastProfesorCarreraRef.current = carreraFilter;
          setGrupoFilter(grupoOptions[0].id);
        }
      } else {
        setGrupoFilter('todos');
      }
    }
  }, [isDocenteUser, isCoordinadorUser, carreraFilter, grupoOptions, grupoFilter]);

  const grupoFilteredTrabajos = useMemo(() => {
    if ((!isDocenteUser && !isCoordinadorUser) || grupoFilter === 'todos') {
      return carreraFilteredTrabajos;
    }
    const targetGrupo = grupoOptions.find((g) => g.id === grupoFilter);
    if (!targetGrupo) return carreraFilteredTrabajos;

    return carreraFilteredTrabajos.filter((t) =>
      trabajoPerteneceAGrupo(t, targetGrupo.matriculas)
    );
  }, [
    isDocenteUser,
    isCoordinadorUser,
    grupoFilter,
    grupoOptions,
    carreraFilteredTrabajos,
  ]);

  const turnoOptions = useMemo<TurnoFilterOption[]>(() => {
    let matutinoCount = 0;
    let vespertinoCount = 0;

    grupoFilteredTrabajos.forEach((t) => {
      if (trabajoTieneTurno(t, 'Matutino')) matutinoCount++;
      if (trabajoTieneTurno(t, 'Vespertino')) vespertinoCount++;
    });

    return [
      {
        value: 'todos',
        label: `Todos los turnos (${grupoFilteredTrabajos.length})`,
        count: grupoFilteredTrabajos.length,
      },
      {
        value: 'Matutino',
        label: `Turno Matutino (${matutinoCount})`,
        count: matutinoCount,
      },
      {
        value: 'Vespertino',
        label: `Turno Vespertino (${vespertinoCount})`,
        count: vespertinoCount,
      },
    ];
  }, [grupoFilteredTrabajos]);

  const turnoFilteredTrabajos = useMemo(() => {
    if (turnoFilter === 'todos') return grupoFilteredTrabajos;
    return grupoFilteredTrabajos.filter((t) => trabajoTieneTurno(t, turnoFilter));
  }, [grupoFilteredTrabajos, turnoFilter]);

  const statusCounts = useMemo<StatusCounts>(() => {
    const counts: StatusCounts = {
      todos: turnoFilteredTrabajos.length,
      borrador: 0,
      en_recepcion: 0,
      pendiente_validacion: 0,
      validado: 0,
      finalizado: 0,
    };

    turnoFilteredTrabajos.forEach((t) => {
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
  }, [turnoFilteredTrabajos]);

  const filteredAndSortedTrabajos = useMemo(() => {
    let result = [...turnoFilteredTrabajos];

    if (statusFilter !== 'todos') {
      result = result.filter((t) => {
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

    if (searchTerm.trim() !== '') {
      const term = searchTerm.toLowerCase();
      result = result.filter((t) => {
        const matchTitulo = t.Titulo?.toLowerCase().includes(term);
        const matchCarrera = t.Carrera?.NombreCarrera?.toLowerCase().includes(term);
        const matchModalidad = t.Modalidad?.toLowerCase().includes(term);
        const matchFolio =
          String(t.Folio ?? '').toLowerCase().includes(term) ||
          (t.Tomo !== undefined && t.Tomo !== null && `tomo ${t.Tomo}`.includes(term)) ||
          (t.Numero_Folio !== undefined && t.Numero_Folio !== null && `folio ${t.Numero_Folio}`.includes(term)) ||
          (t.Tomo !== undefined && t.Tomo !== null && String(t.Tomo) === term) ||
          (t.Numero_Folio !== undefined && t.Numero_Folio !== null && String(t.Numero_Folio) === term);
        const matchEstado = t.EstadoListum?.EstadoNombre?.toLowerCase().includes(term);

        const matchAlumno = (t.estudiantes || t.EstudianteTrabajos)?.some((e) =>
          e.Estudiante?.NombreCompleto?.toLowerCase().includes(term) ||
          e.Estudiante?.Matricula?.toLowerCase().includes(term)
        );

        const matchProfesor = (t.academicos || t.ParticipantesTrabajos)?.some((p) => {
          const nombre = p.Academico?.Nombre?.toLowerCase() || '';
          const apP = p.Academico?.ApellidoP?.toLowerCase() || '';
          const apM = p.Academico?.ApellidoM?.toLowerCase() || '';
          const numP = String(p.Academico?.Numero_Personal || p.Numero_Personal || '').toLowerCase();
          const rol = p.RolDeParticipacion?.NombreRol?.toLowerCase() || '';
          return (
            nombre.includes(term) ||
            apP.includes(term) ||
            apM.includes(term) ||
            `${nombre} ${apP} ${apM}`.includes(term) ||
            numP.includes(term) ||
            rol.includes(term)
          );
        });

        return (
          matchTitulo ||
          matchCarrera ||
          matchModalidad ||
          matchFolio ||
          matchEstado ||
          matchAlumno ||
          matchProfesor
        );
      });
    }

    if (sortField) {
      result.sort((a, b) => {
        let valA: any = '';
        let valB: any = '';

        if (sortField === 'folio') {
          valA = a.Folio || '';
          valB = b.Folio || '';
        } else if (sortField === 'modalidad') {
          valA = a.Modalidad || '';
          valB = b.Modalidad || '';
        } else if (sortField === 'fecha') {
          valA = a.Fecha_defensa || '';
          valB = b.Fecha_defensa || '';
        }

        if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
        if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [
    turnoFilteredTrabajos,
    statusFilter,
    searchTerm,
    sortField,
    sortOrder,
  ]);

  return {
    searchTerm,
    setSearchTerm,
    statusFilter,
    setStatusFilter,
    statusCounts,
    carreraFilter,
    setCarreraFilter,
    carreraOptions,
    grupoFilter,
    setGrupoFilter,
    grupoOptions,
    totalCarreraCount: carreraFilteredTrabajos.length,
    turnoFilter,
    setTurnoFilter,
    turnoOptions,
    totalRoleCount: roleFilteredTrabajos.length,
    sortField,
    sortOrder,
    handleSort,
    filteredAndSortedTrabajos,
  };
};
