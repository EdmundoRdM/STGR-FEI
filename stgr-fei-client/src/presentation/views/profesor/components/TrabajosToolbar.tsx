import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, RefreshCw, GraduationCap, Users, Clock, History } from 'lucide-react';
import type {
  StatusFilter,
  StatusCounts,
  CarreraFilter,
  CarreraFilterOption,
  GrupoFilter,
  GrupoFilterOption,
  TurnoFilter,
  TurnoFilterOption,
} from '@/controllers/useMaestroLandingController';

interface TrabajosToolbarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (status: StatusFilter) => void;
  statusCounts: StatusCounts;
  carreraFilter?: CarreraFilter;
  onCarreraFilterChange?: (carrera: CarreraFilter) => void;
  carreraOptions?: CarreraFilterOption[];
  isDocenteUser?: boolean;
  grupoFilter?: GrupoFilter;
  onGrupoFilterChange?: (grupo: GrupoFilter) => void;
  grupoOptions?: GrupoFilterOption[];
  totalCarreraCount?: number;
  showGrupoFilter?: boolean;
  turnoFilter?: TurnoFilter;
  onTurnoFilterChange?: (turno: TurnoFilter) => void;
  turnoOptions?: TurnoFilterOption[];
  showTurnoFilter?: boolean;
  totalRoleCount?: number;
  hideCarreraFilter?: boolean;
  isPersonalAdmin?: boolean;
  canSeeBorradores?: boolean;
  onRefresh: () => void;
  userCanRegistrar: boolean;
  onRegistrar: () => void;
}

export const TrabajosToolbar: React.FC<TrabajosToolbarProps> = ({
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  statusCounts,
  carreraFilter = 'todas',
  onCarreraFilterChange,
  carreraOptions = [],
  isDocenteUser = false,
  grupoFilter = 'todos',
  onGrupoFilterChange,
  grupoOptions = [],
  totalCarreraCount = 0,
  showGrupoFilter = false,
  turnoFilter = 'todos',
  onTurnoFilterChange,
  turnoOptions = [],
  showTurnoFilter = false,
  totalRoleCount = 0,
  hideCarreraFilter = false,
  isPersonalAdmin = false,
  canSeeBorradores,
  onRefresh,
  userCanRegistrar,
  onRegistrar,
}) => {
  const navigate = useNavigate();
  const showBorradorTab =
    canSeeBorradores !== undefined
      ? canSeeBorradores
      : !isPersonalAdmin || statusCounts.borrador > 0 || statusFilter === 'borrador';

  const tabs: Array<{ id: StatusFilter; label: string; count: number; show: boolean }> = [
    { id: 'todos', label: 'Todos', count: statusCounts.todos, show: true },
    {
      id: 'borrador',
      label: 'En borrador',
      count: statusCounts.borrador,
      show: showBorradorTab,
    },
    {
      id: 'en_recepcion',
      label: 'En recepción',
      count: statusCounts.en_recepcion,
      show: true,
    },
    {
      id: 'pendiente_validacion',
      label: 'Pendiente de validación',
      count: statusCounts.pendiente_validacion,
      show: true,
    },
    { id: 'validado', label: 'Validado', count: statusCounts.validado, show: true },
    { id: 'finalizado', label: 'Finalizado', count: statusCounts.finalizado, show: true },
  ];

  const isCarreraFiltered = carreraFilter !== 'todas';
  const isGrupoFiltered = grupoFilter !== 'todos';
  const isTurnoFiltered = turnoFilter !== 'todos';

  return (
    <div className="w-full flex flex-col gap-3 mb-4">
      <div className="w-full flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80">
        <div
          className="flex flex-wrap items-center gap-1.5 sm:gap-2"
          role="tablist"
          aria-label="Filtrar trabajos por estado"
        >
          {tabs
            .filter((tab) => tab.show)
            .map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onStatusFilterChange(tab.id)}
                  className={`px-3.5 sm:px-4 py-1.5 rounded-full text-xs transition-all cursor-pointer select-none whitespace-nowrap ${
                    isActive
                      ? 'bg-[#22a353] text-white font-bold shadow-xs'
                      : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-medium'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
        </div>

        <button
          type="button"
          onClick={() => navigate('/historial')}
          className="ml-auto inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-lg bg-[#003882] hover:bg-[#002b66] active:scale-[0.99] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <History className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Historial</span>
        </button>
      </div>

      <div className="w-full flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap sm:flex-nowrap items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
          {!hideCarreraFilter && onCarreraFilterChange && (
            <div className="relative w-full sm:w-56 shrink-0">
            <div
              className={`pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 ${
                isCarreraFiltered ? 'text-[#003882]' : 'text-slate-400'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
            </div>
            <select
              value={carreraFilter}
              onChange={(e) => {
                const val = e.target.value;
                onCarreraFilterChange(val === 'todas' ? 'todas' : Number(val));
              }}
              aria-label="Filtrar trabajos por licenciatura"
              className={`w-full rounded-lg border py-2 pl-9 pr-3 text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all cursor-pointer ${
                isCarreraFiltered
                  ? 'bg-blue-50/70 border-[#003882]/40 text-[#003882] font-semibold focus:border-[#003882] focus:ring-[#003882]/15'
                  : 'bg-white border-slate-300 hover:border-slate-400 text-slate-700 font-medium focus:border-[#003882] focus:ring-[#003882]/15'
              }`}
            >
              {!isDocenteUser && (
                <option value="todas" className="text-slate-800 bg-white font-medium">
                  Todas las carreras ({totalRoleCount})
                </option>
              )}
              {carreraOptions.map((c) => (
                <option key={c.id} value={c.id} className="text-slate-800 bg-white font-medium">
                  {c.nombre} ({c.count})
                </option>
              ))}
            </select>
          </div>
        )}

        {showGrupoFilter && onGrupoFilterChange && (
          <div className="relative w-full sm:w-64 shrink-0">
            <div
              className={`pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 ${
                isGrupoFiltered ? 'text-[#00873e]' : 'text-slate-400'
              }`}
            >
              <Users className="w-4 h-4" />
            </div>
            <select
              value={grupoFilter}
              onChange={(e) => onGrupoFilterChange(e.target.value)}
              aria-label="Filtrar trabajos por grupo de Experiencia Recepcional"
              className={`w-full rounded-lg border py-2 pl-9 pr-3 text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all cursor-pointer ${
                isGrupoFiltered
                  ? 'bg-emerald-50/70 border-[#00873e]/40 text-[#00873e] font-semibold focus:border-[#00873e] focus:ring-[#00873e]/15'
                  : 'bg-white border-slate-300 hover:border-slate-400 text-slate-700 font-medium focus:border-[#00873e] focus:ring-[#00873e]/15'
              }`}
            >
              {grupoOptions.map((g) => (
                <option key={g.id} value={g.id} className="text-slate-800 bg-white font-medium">
                  {g.label} ({g.count})
                </option>
              ))}
              <option value="todos" className="text-slate-800 bg-white font-medium">
                Todos los grupos ({totalCarreraCount})
              </option>
            </select>
          </div>
        )}

        {showTurnoFilter && onTurnoFilterChange && (
          <div className="relative w-full sm:w-52 shrink-0">
            <div
              className={`pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 ${
                isTurnoFiltered ? 'text-[#003882]' : 'text-slate-400'
              }`}
            >
              <Clock className="w-4 h-4" />
            </div>
            <select
              value={turnoFilter}
              onChange={(e) => onTurnoFilterChange(e.target.value as TurnoFilter)}
              aria-label="Filtrar trabajos por turno de los estudiantes"
              className={`w-full rounded-lg border py-2 pl-9 pr-3 text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all cursor-pointer ${
                isTurnoFiltered
                  ? 'bg-blue-50/70 border-[#003882]/40 text-[#003882] font-semibold focus:border-[#003882] focus:ring-[#003882]/15'
                  : 'bg-white border-slate-300 hover:border-slate-400 text-slate-700 font-medium focus:border-[#003882] focus:ring-[#003882]/15'
              }`}
            >
              {turnoOptions.map((t) => (
                <option key={t.value} value={t.value} className="text-slate-800 bg-white font-medium">
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        )}

          <div className="relative w-full sm:flex-1 min-w-[220px] max-w-md">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar por alumno, título o folio..."
              className="w-full rounded-lg bg-white border border-slate-300 hover:border-slate-400 focus:border-[#003882] py-2 pl-9 pr-3.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#003882]/15 transition-all"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
            title="Recargar datos"
            aria-label="Recargar datos"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {userCanRegistrar && (
            <button
              type="button"
              onClick={onRegistrar}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#169b47] hover:bg-[#12833b] active:scale-[0.99] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-all shadow-xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Registrar Trabajo Recepcional</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
