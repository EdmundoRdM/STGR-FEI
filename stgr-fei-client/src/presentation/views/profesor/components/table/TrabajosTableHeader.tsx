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
      return <ChevronsUpDown className="w-3.5 h-3.5 text-slate-400 ml-1 inline-block shrink-0" />;
    }
    return sortOrder === 'asc' ? (
      <ChevronUp className="w-3.5 h-3.5 text-[#003882] ml-1 inline-block shrink-0 stroke-[2.5]" />
    ) : (
      <ChevronDown className="w-3.5 h-3.5 text-[#003882] ml-1 inline-block shrink-0 stroke-[2.5]" />
    );
  };

  return (
    <thead>
      <tr className="border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider select-none bg-white">
        {showFolioColumn && (
          <th
            onClick={() => onSort('folio')}
            className="py-3.5 px-4 text-left hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap w-36"
            title="Ordenar por tomo y folio"
          >
            <div className="inline-flex items-center">
              <span>Folio</span>
              {renderSortIndicator('folio')}
            </div>
          </th>
        )}

        <th
          onClick={() => onSort('modalidad')}
          className="py-3.5 px-4 text-left hover:text-slate-900 transition-colors cursor-pointer min-w-[260px]"
          title="Ordenar por modalidad"
        >
          <div className="inline-flex items-center">
            <span>Trabajo y Alumno</span>
            {renderSortIndicator('modalidad')}
          </div>
        </th>

        <th className="py-3.5 px-4 text-left min-w-[220px]">
          Comité Académico
        </th>

        <th
          onClick={() => onSort('fecha')}
          className="py-3.5 px-4 text-left hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap w-48"
          title="Ordenar por fecha de defensa"
        >
          <div className="inline-flex items-center">
            <span>Defensa</span>
            {renderSortIndicator('fecha')}
          </div>
        </th>

        {showEstadoColumn && (
          <th className="py-3.5 px-4 text-left whitespace-nowrap w-52">
            {getEstadoColumnTitle()}
          </th>
        )}

        <th className="py-3.5 px-4 text-left whitespace-nowrap w-32">
          Acciones
        </th>
      </tr>
    </thead>
  );
};
