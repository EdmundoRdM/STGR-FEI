import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { QUERY_STALE_TIME } from '@/config/queryConfig';
import { cursoService } from '@/services/cursos/cursoService';
import type { GrupoCoordinador } from '@/domain/models/curso.types';

export const useCoordinadorGruposController = () => {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [soloPeriodoActual, setSoloPeriodoActual] = useState(true);
  const [selectedGrupo, setSelectedGrupo] = useState<GrupoCoordinador | null>(null);

  const {
    data: grupos = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['grupos-coordinador', user?.numeroPersonal, soloPeriodoActual],
    queryFn: () =>
      cursoService.getGruposCoordinador({
        soloActual: soloPeriodoActual,
        numeroPersonal: user?.numeroPersonal,
      }),
    enabled: !!user,
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const filteredGrupos = useMemo(() => {
    if (!searchTerm.trim()) return grupos;
    const term = searchTerm.toLowerCase().trim();

    return grupos.filter((g) => {
      const matchNrc = g.curso?.NRC?.toLowerCase().includes(term);
      const matchNombre = g.curso?.Nombre?.toLowerCase().includes(term);
      const matchProfesor =
        g.profesor?.Nombre?.toLowerCase().includes(term) ||
        g.profesor?.ApellidoP?.toLowerCase().includes(term) ||
        g.profesor?.ApellidoM?.toLowerCase().includes(term) ||
        g.profesor?.CorreoInstitucional?.toLowerCase().includes(term) ||
        String(g.profesor?.Numero_Personal ?? '').includes(term);
      const matchPeriodo = g.periodo?.Nomenclatura?.toLowerCase().includes(term);
      const matchCarrera =
        g.carrera?.NombreCarrera?.toLowerCase().includes(term) ||
        g.curso?.Carrera?.NombreCarrera?.toLowerCase().includes(term);

      const matchEstudiante = (g.estudiantes || []).some(
        (e) =>
          e.Matricula?.toLowerCase().includes(term) ||
          e.NombreCompleto?.toLowerCase().includes(term) ||
          e.CorreoInstitucional?.toLowerCase().includes(term)
      );

      return (
        matchNrc ||
        matchNombre ||
        matchProfesor ||
        matchPeriodo ||
        matchCarrera ||
        matchEstudiante
      );
    });
  }, [grupos, searchTerm]);

  const stats = useMemo(() => {
    const totalGrupos = grupos.length;
    let totalEstudiantes = 0;
    const profesoresSet = new Set<string>();

    grupos.forEach((g) => {
      totalEstudiantes += g.totalEstudiantes || g.estudiantes?.length || 0;
      if (g.profesor?.Numero_Personal) {
        profesoresSet.add(String(g.profesor.Numero_Personal));
      }
    });

    const carreraNombre =
      grupos[0]?.carrera?.NombreCarrera ||
      grupos[0]?.curso?.Carrera?.NombreCarrera ||
      user?.Carrera?.NombreCarrera ||
      'Carrera Adscrita';

    const periodoNomenclatura = grupos[0]?.periodo?.Nomenclatura || 'Periodo Activo';

    return {
      totalGrupos,
      totalEstudiantes,
      totalProfesores: profesoresSet.size,
      carreraNombre,
      periodoNomenclatura,
    };
  }, [grupos, user]);

  return {
    grupos: filteredGrupos,
    rawGrupos: grupos,
    isLoading,
    isError,
    error,
    refetch,
    searchTerm,
    setSearchTerm,
    soloPeriodoActual,
    setSoloPeriodoActual,
    selectedGrupo,
    setSelectedGrupo,
    stats,
  };
};
