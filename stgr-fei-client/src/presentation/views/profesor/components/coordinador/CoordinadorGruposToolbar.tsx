import React from 'react';
import { Search, RotateCw, Filter } from 'lucide-react';

interface CoordinadorGruposToolbarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  soloPeriodoActual: boolean;
  onToggleSoloActual: (value: boolean) => void;
  onRefresh: () => void;
  isLoading: boolean;
}

export const CoordinadorGruposToolbar: React.FC<CoordinadorGruposToolbarProps> = ({
  searchTerm,
  onSearchChange,
  soloPeriodoActual,
  onToggleSoloActual,
  onRefresh,
  isLoading,
}) => {
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
      <div className="relative flex-1">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Buscar por NRC, nombre de grupo, profesor o matrícula de alumno..."
          className="w-full pl-9.5 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00873e]/20 focus:border-[#00873e] transition-all"
        />
      </div>

      <div className="flex items-center gap-2 self-end sm:self-auto">
        <button
          onClick={() => onToggleSoloActual(!soloPeriodoActual)}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
            soloPeriodoActual
              ? 'bg-emerald-50 text-[#00873e] border-emerald-300 shadow-xs'
              : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
          }`}
          title="Alternar entre periodo actual y todos los periodos"
        >
          <Filter className="w-3.5 h-3.5" />
          <span>{soloPeriodoActual ? 'Periodo Actual' : 'Todos los Periodos'}</span>
        </button>

        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 border border-slate-300 transition-all cursor-pointer disabled:opacity-50"
          title="Actualizar listado de grupos"
          aria-label="Actualizar"
        >
          <RotateCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#00873e]' : ''}`} />
        </button>
      </div>
    </div>
  );
};
