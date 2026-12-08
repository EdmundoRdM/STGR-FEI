import React from 'react';
import { Search, RefreshCw, X } from 'lucide-react';
import type { StatusFilter, StatusCounts } from '@/controllers/hooks/useTrabajosFilter';

interface HistorialToolbarProps {
  searchTerm: string;
  onSearchChange: (val: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (status: StatusFilter) => void;
  statusCounts: StatusCounts;
  canSeeBorradores: boolean;
  totalMostrados: number;
  onRefresh: () => void;
  ocultarBusquedaProfesor?: boolean;
}

export const HistorialToolbar: React.FC<HistorialToolbarProps> = ({
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  statusCounts,
  canSeeBorradores,
  totalMostrados,
  onRefresh,
  ocultarBusquedaProfesor = false,
}) => {
  const tabs: Array<{ id: StatusFilter; label: string; count: number; show: boolean }> = [
    { id: 'todos', label: 'Todos', count: statusCounts.todos, show: true },
    {
      id: 'borrador',
      label: 'En borrador',
      count: statusCounts.borrador,
      show: canSeeBorradores,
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

  return (
    <div className="w-full flex flex-col gap-3">
      <div
        className="w-full flex flex-wrap items-center gap-1.5 sm:gap-2 pb-2.5 border-b border-slate-200/80"
        role="tablist"
        aria-label="Filtrar historial por estado del trabajo"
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

      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div role="search" className="w-full sm:flex-1 max-w-xl" aria-label="Buscar en la tabla de historial">
          <label htmlFor="historial-busqueda-tabla" className="sr-only">
            Buscar en el historial de trabajos recepcionales
          </label>
          <div className="relative w-full">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="w-4 h-4" aria-hidden="true" />
            </div>
            <input
              id="historial-busqueda-tabla"
              name="q"
              type="search"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="search"
              placeholder={
                ocultarBusquedaProfesor
                  ? 'Buscar por alumno, matrícula, título, modalidad o folio...'
                  : 'Buscar por alumno, matrícula, título, profesor, modalidad o folio...'
              }
              className="w-full rounded-lg bg-white border border-slate-300 hover:border-slate-400 focus:border-[#003882] py-2 pl-9 pr-9 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#003882]/15 transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Limpiar texto de búsqueda"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <span role="status" className="text-xs font-semibold text-slate-600">
            {totalMostrados} {totalMostrados === 1 ? 'trabajo encontrado' : 'trabajos encontrados'}
          </span>

          <button
            type="button"
            onClick={onRefresh}
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
            title="Recargar historial"
            aria-label="Recargar historial"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
