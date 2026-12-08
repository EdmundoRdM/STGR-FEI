import React from 'react';
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import type {
  SortField,
  SortOrder,
  StatusFilter,
} from '@/controllers/useMaestroLandingController';

interface TrabajosTableHeaderProps {
  sortField: SortField | null;
  sortOrder: SortOrder;
  onSort: (field: SortField) => void;
  statusFilter?: StatusFilter;
}

export const TrabajosTableHeader: React.FC<TrabajosTableHeaderProps> = ({
  sortField,
  sortOrder,
  onSort,
  statusFilter = 'todos',
}) => {
  const showFolioColumn = statusFilter === 'todos' || statusFilter === 'finalizado';
  const showEstadoColumn = true;

  const getEstadoColumnTitle = () => {
    if (statusFilter === 'todos') return 'Estado / Resultado';
    if (statusFilter === 'borrador' || statusFilter === 'en_recepcion') return 'Fecha de registro';
    if (statusFilter === 'pendiente_validacion') return 'Fecha de envío';
    if (statusFilter === 'validado') return 'Fecha de validación';
    if (statusFilter === 'finalizado') return 'Fecha de finalización';
    return 'Fecha de estado';
  };

  const renderSortIndicator = (field: SortField) => {
    if (sortField !== field) {
      return (
        <ChevronsUpDown
          aria-hidden="true"
          className="w-3.5 h-3.5 text-slate-400 ml-1 inline-block shrink-0"
        />
      );
    }
    return sortOrder === 'asc' ? (
      <ChevronUp
        aria-hidden="true"
        className="w-3.5 h-3.5 text-[#003882] ml-1 inline-block shrink-0 stroke-[2.5]"
      />
    ) : (
      <ChevronDown
        aria-hidden="true"
        className="w-3.5 h-3.5 text-[#003882] ml-1 inline-block shrink-0 stroke-[2.5]"
      />
    );
  };

  const getAriaSort = (field: SortField): 'ascending' | 'descending' | undefined => {
    if (sortField !== field) return undefined;
    return sortOrder === 'asc' ? 'ascending' : 'descending';
  };

  return (
    <thead>
      <tr className="border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider select-none bg-white">
        {showFolioColumn && (
          <th
            scope="col"
            aria-sort={getAriaSort('folio')}
            className="text-left whitespace-nowrap w-36 p-0"
          >
            <button
              type="button"
              onClick={() => onSort('folio')}
              {...({ 'aria-description': 'Ordenable' } as React.ButtonHTMLAttributes<HTMLButtonElement>)}
              title="Ordenar por tomo y folio"
              className="w-full py-3.5 px-4 text-left inline-flex items-center uppercase tracking-wider font-bold text-[11px] text-slate-600 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#003882] focus-visible:-outline-offset-2"
            >
              <span>Folio</span>
              {renderSortIndicator('folio')}
            </button>
          </th>
        )}

        <th
          scope="col"
          aria-sort={getAriaSort('modalidad')}
          className="text-left min-w-[260px] p-0"
        >
          <button
            type="button"
            onClick={() => onSort('modalidad')}
            {...({ 'aria-description': 'Ordenable' } as React.ButtonHTMLAttributes<HTMLButtonElement>)}
            title="Ordenar por modalidad"
            className="w-full py-3.5 px-4 text-left inline-flex items-center uppercase tracking-wider font-bold text-[11px] text-slate-600 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#003882] focus-visible:-outline-offset-2"
          >
            <span>Trabajo y Alumno</span>
            {renderSortIndicator('modalidad')}
          </button>
        </th>

        <th scope="col" className="py-3.5 px-4 text-left min-w-[220px]">
          Comité Académico
        </th>

        <th
          scope="col"
          aria-sort={getAriaSort('fecha')}
          className="text-left whitespace-nowrap w-48 p-0"
        >
          <button
            type="button"
            onClick={() => onSort('fecha')}
            {...({ 'aria-description': 'Ordenable' } as React.ButtonHTMLAttributes<HTMLButtonElement>)}
            title="Ordenar por fecha de defensa"
            className="w-full py-3.5 px-4 text-left inline-flex items-center uppercase tracking-wider font-bold text-[11px] text-slate-600 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#003882] focus-visible:-outline-offset-2"
          >
            <span>Defensa</span>
            {renderSortIndicator('fecha')}
          </button>
        </th>

        {showEstadoColumn && (
          <th scope="col" className="py-3.5 px-4 text-left whitespace-nowrap w-52">
            {getEstadoColumnTitle()}
          </th>
        )}

        <th scope="col" className="py-3.5 px-4 text-left whitespace-nowrap w-32">
          Acciones
        </th>
      </tr>
    </thead>
  );
};
