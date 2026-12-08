import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Edit3,
  Plus,
  Power,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  describirOrigenVigencia,
  formatearRangoFechasPeriodo,
  type PeriodoEscolarDTO,
  type PeriodoVigenteOrigen,
} from '@/domain/models/periodo.types';

interface PeriodosEscolaresPanelProps {
  periodos: PeriodoEscolarDTO[];
  periodoVigente: PeriodoEscolarDTO | null;
  origenVigencia: PeriodoVigenteOrigen | null;
  isLoading: boolean;
  isMutating: boolean;
  onRefetch: () => void;
  onCreate: () => void;
  onEdit: (periodo: PeriodoEscolarDTO) => void;
  onRequestToggleEstado: (periodo: PeriodoEscolarDTO) => void;
  onRequestEliminar: (periodo: PeriodoEscolarDTO) => void;
}

type EstadoPeriodoFilter = 'todos' | 'activos' | 'inactivos';

export const PeriodosEscolaresPanel: React.FC<PeriodosEscolaresPanelProps> = ({
  periodos,
  periodoVigente,
  origenVigencia,
  isLoading,
  isMutating,
  onRefetch,
  onCreate,
  onEdit,
  onRequestToggleEstado,
  onRequestEliminar,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<EstadoPeriodoFilter>('todos');

  const filteredPeriodos = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return periodos.filter((p) => {
      if (estadoFilter === 'activos' && !p.Activo) return false;
      if (estadoFilter === 'inactivos' && p.Activo) return false;
      if (!term) return true;
      return p.Nomenclatura.toLowerCase().includes(term);
    });
  }, [periodos, searchTerm, estadoFilter]);

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-r from-[#003882] to-[#0a4ca3] text-white rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="text-left space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
            <span>{describirOrigenVigencia(origenVigencia)}</span>
          </div>
          <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">
            {periodoVigente
              ? `Periodo Vigente: ${periodoVigente.Nomenclatura}`
              : 'Sin periodo escolar vigente'}
          </h3>
          <p className="text-xs text-blue-100 font-medium">
            {periodoVigente
              ? `Vigencia del ${formatearRangoFechasPeriodo(
                  periodoVigente.Fecha_inicio,
                  periodoVigente.Fecha_fin
                )}`
              : 'Registre o active un periodo escolar cuyo rango de fechas incluya la fecha actual.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#00873e] hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Periodo</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar periodo escolar por nomenclatura..."
            aria-label="Buscar periodo escolar"
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003882]"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={estadoFilter}
            onChange={(e) => setEstadoFilter(e.target.value as EstadoPeriodoFilter)}
            aria-label="Filtrar periodos por estado"
            className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-700"
          >
            <option value="todos">Todos los estados</option>
            <option value="activos">Solo activos</option>
            <option value="inactivos">Solo inactivos</option>
          </select>

          <button
            type="button"
            onClick={onRefetch}
            title="Actualizar periodos"
            aria-label="Actualizar periodos"
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-10 text-center bg-white border border-slate-200 rounded-2xl text-slate-500 text-sm">
          Cargando catálogo de periodos escolares...
        </div>
      ) : filteredPeriodos.length === 0 ? (
        <div className="p-10 text-center bg-white border border-slate-200 rounded-2xl text-slate-400 italic text-sm">
          No se encontraron periodos escolares con los filtros seleccionados.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Periodo Escolar</th>
                  <th className="py-3 px-4">Rango de Fechas</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4">Grupos Vinculados</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-xs sm:text-sm">
                {filteredPeriodos.map((periodo) => {
                  const esVigenteEfectivo =
                    Boolean(periodo.esVigenteEfectivo) ||
                    periodoVigente?.Id_Periodo === periodo.Id_Periodo;
                  const totalCursos = periodo.totalCursos ?? 0;

                  return (
                    <tr
                      key={periodo.Id_Periodo}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        !periodo.Activo ? 'bg-slate-50/50' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-slate-900">
                            {periodo.Nomenclatura}
                          </span>
                          {esVigenteEfectivo && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#003882] border border-blue-200 text-[11px] font-bold">
                              <Calendar className="w-3 h-3" />
                              <span>Vigente</span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-600 font-medium whitespace-nowrap">
                        {formatearRangoFechasPeriodo(
                          periodo.Fecha_inicio,
                          periodo.Fecha_fin
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {periodo.Activo ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#00873e] border border-emerald-200 text-[11px] font-bold">
                            Activo
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-300 text-[11px] font-bold">
                            Inactivo
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-bold text-slate-700">
                        {totalCursos} {totalCursos === 1 ? 'grupo' : 'grupos'}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => onEdit(periodo)}
                            title="Editar periodo"
                            aria-label={`Editar periodo ${periodo.Nomenclatura}`}
                            className="p-1.5 rounded-lg bg-white hover:bg-blue-50 text-slate-600 hover:text-[#003882] border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => onRequestToggleEstado(periodo)}
                            title={periodo.Activo ? 'Desactivar periodo' : 'Activar periodo'}
                            aria-label={`${
                              periodo.Activo ? 'Desactivar' : 'Activar'
                            } periodo ${periodo.Nomenclatura}`}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                              periodo.Activo
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-[#00873e] border-emerald-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{periodo.Activo ? 'Desactivar' : 'Activar'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => onRequestEliminar(periodo)}
                            title="Eliminar periodo"
                            aria-label={`Eliminar periodo ${periodo.Nomenclatura}`}
                            className="p-1.5 rounded-lg bg-white hover:bg-red-50 text-slate-600 hover:text-red-700 border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
