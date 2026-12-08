import React from 'react';
import { ChevronDown, ChevronUp, ChevronsUpDown } from 'lucide-react';

export type TableSortOrder = 'asc' | 'desc';

interface SortableColumnHeaderProps {
  label: string;
  isActive: boolean;
  sortOrder: TableSortOrder;
  onSort: () => void;
  title?: string;
  accentColorClass?: string;
  className?: string;
}

export const SortableColumnHeader: React.FC<SortableColumnHeaderProps> = ({
  label,
  isActive,
  sortOrder,
  onSort,
  title,
  accentColorClass = 'text-[#003882]',
  className = '',
}) => {
  const ariaSort: 'ascending' | 'descending' | undefined = isActive
    ? sortOrder === 'asc'
      ? 'ascending'
      : 'descending'
    : undefined;

  return (
    <th scope="col" aria-sort={ariaSort} className={`p-0 text-left ${className}`}>
      <button
        type="button"
        onClick={onSort}
        title={title || `Ordenar por ${label.toLowerCase()}`}
        className="w-full py-3 px-4 text-left inline-flex items-center gap-1 uppercase tracking-wider font-extrabold text-[11px] text-slate-600 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#003882] focus-visible:-outline-offset-2"
      >
        <span>{label}</span>
        {!isActive ? (
          <ChevronsUpDown aria-hidden="true" className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        ) : sortOrder === 'asc' ? (
          <ChevronUp
            aria-hidden="true"
            className={`w-3.5 h-3.5 shrink-0 stroke-[2.5] ${accentColorClass}`}
          />
        ) : (
          <ChevronDown
            aria-hidden="true"
            className={`w-3.5 h-3.5 shrink-0 stroke-[2.5] ${accentColorClass}`}
          />
        )}
      </button>
    </th>
  );
};
