import React from 'react';
import { Loader2, AlertCircle, BookOpen } from 'lucide-react';
import { useCoordinadorGruposController } from '../../hooks/useCoordinadorGruposController';
import { CoordinadorGruposStats } from './CoordinadorGruposStats';
import { CoordinadorGruposToolbar } from './CoordinadorGruposToolbar';
import { GrupoCard } from './GrupoCard';
import { EstudiantesGrupoModal } from './EstudiantesGrupoModal';

export const CoordinadorGruposView: React.FC = () => {
  const {
    grupos,
    rawGrupos,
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
  } = useCoordinadorGruposController();

  return (
    <div className="space-y-6">
      <CoordinadorGruposStats
        totalGrupos={stats.totalGrupos}
        totalEstudiantes={stats.totalEstudiantes}
        totalProfesores={stats.totalProfesores}
        carreraNombre={stats.carreraNombre}
        periodoNomenclatura={stats.periodoNomenclatura}
      />

      <CoordinadorGruposToolbar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        soloPeriodoActual={soloPeriodoActual}
        onToggleSoloActual={setSoloPeriodoActual}
        onRefresh={() => refetch()}
        isLoading={isLoading}
      />

      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="w-8 h-8 text-[#00873e] animate-spin mb-3" />
          <p className="text-sm font-semibold text-slate-700">
            Cargando grupos de Experiencia Recepcional de la carrera...
          </p>
        </div>
      ) : isError ? (
        <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-red-800 text-sm flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold">Error al consultar los grupos del coordinador</h4>
            <p className="text-xs text-red-600 mt-1">
              {(error as any)?.message || 'No fue posible conectar con el servidor. Intente nuevamente.'}
            </p>
            <button
              onClick={() => refetch()}
              className="mt-3 px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        </div>
      ) : grupos.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-slate-200 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
            <BookOpen className="w-6 h-6" />
          </div>
          <h4 className="text-base font-bold text-slate-800">
            {rawGrupos.length === 0
              ? 'No hay grupos de Experiencia Recepcional registrados para esta carrera'
              : 'No se encontraron grupos que coincidan con la búsqueda'}
          </h4>
          <p className="text-xs text-slate-500 max-w-md mt-1">
            {rawGrupos.length === 0
              ? 'Verifique con la secretaría académica o verifique si la carrera cuenta con cursos asignados en el periodo escolar.'
              : 'Intente buscar con otro NRC, nombre de grupo, profesor o matrícula de alumno.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {grupos.map((grupo) => (
            <GrupoCard
              key={grupo.idAsignacion || grupo.curso.Id_Curso}
              grupo={grupo}
              onVerEstudiantes={(g) => setSelectedGrupo(g)}
            />
          ))}
        </div>
      )}

      <EstudiantesGrupoModal
        grupo={selectedGrupo}
        onClose={() => setSelectedGrupo(null)}
      />
    </div>
  );
};
