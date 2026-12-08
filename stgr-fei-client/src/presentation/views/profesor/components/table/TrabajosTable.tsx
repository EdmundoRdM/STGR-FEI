import React, { useState, useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';
import type {
  SortField,
  SortOrder,
  StatusFilter,
} from '@/controllers/useMaestroLandingController';
import { PaginationControls } from '@/presentation/components/PaginationControls';
import { TrabajosTableHeader } from './TrabajosTableHeader';
import { TrabajoTableRow } from './TrabajoTableRow';

interface TrabajosTableProps {
  trabajos: TrabajoRecepcional[];
  isLoading: boolean;
  isError: boolean;
  searchTerm: string;
  statusFilter?: StatusFilter;
  sortField: SortField | null;
  sortOrder: SortOrder;
  onSort: (field: SortField) => void;
  onRefetch: () => void;
  onAbrirDetalle: (trabajo: TrabajoRecepcional) => void;
  canVerMotivoRechazo?: (trabajo?: TrabajoRecepcional | null) => boolean;
  userCanRegistrar?: boolean;
  emptySubtitle?: string;
}

export const TrabajosTable: React.FC<TrabajosTableProps> = ({
  trabajos,
  isLoading,
  isError,
  searchTerm,
  statusFilter = 'todos',
  sortField,
  sortOrder,
  onSort,
  onRefetch,
  onAbrirDetalle,
  canVerMotivoRechazo,
  userCanRegistrar = true,
  emptySubtitle,
}) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [prevFilterKey, setPrevFilterKey] = useState(`${statusFilter}|${searchTerm}|${trabajos.length}`);

  const currentFilterKey = `${statusFilter}|${searchTerm}|${trabajos.length}`;
  if (currentFilterKey !== prevFilterKey) {
    setPrevFilterKey(currentFilterKey);
    if (page !== 1) setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(trabajos.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedTrabajos = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return trabajos.slice(start, start + pageSize);
  }, [trabajos, safePage, pageSize]);

  const showFolioColumn = statusFilter === 'todos' || statusFilter === 'finalizado';
  const showEstadoColumn = true;
  const visibleColCount = 4 + (showFolioColumn ? 1 : 0) + (showEstadoColumn ? 1 : 0);

  return (
    <div
      role="region"
      aria-label="Tabla de trabajos recepcionales"
      tabIndex={0}
      className="w-full overflow-x-auto bg-white rounded-xl border border-slate-200/80 shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#003882]/40"
    >
      <table className="w-full text-xs text-left border-collapse table-auto">
        <TrabajosTableHeader
          sortField={sortField}
          sortOrder={sortOrder}
          onSort={onSort}
          statusFilter={statusFilter}
        />

        <tbody className="text-slate-800 divide-y divide-slate-200/80">
          {isLoading ? (
            <tr>
              <td
                colSpan={visibleColCount}
                className="py-12 text-center text-slate-500 bg-slate-50/50"
              >
                <div className="flex flex-col items-center justify-center gap-2">
                  <Loader2 className="w-6 h-6 text-[#003882] animate-spin" />
                  <span className="font-medium text-xs">Cargando trabajos recepcionales...</span>
                </div>
              </td>
            </tr>
          ) : isError ? (
            <tr>
              <td
                colSpan={visibleColCount}
                className="py-8 text-center text-red-600 bg-red-50"
              >
                <p className="font-semibold text-xs">Ocurrió un error al cargar los registros.</p>
                <button
                  type="button"
                  onClick={onRefetch}
                  className="mt-1.5 text-xs font-semibold text-[#003882] underline cursor-pointer"
                >
                  Reintentar conexión
                </button>
              </td>
            </tr>
          ) : trabajos.length === 0 ? (
            <tr>
              <td
                colSpan={visibleColCount}
                className="py-12 text-center text-slate-500 bg-slate-50/40"
              >
                <p className="font-medium text-xs">No se encontraron trabajos recepcionales registrados.</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {emptySubtitle
                    ? emptySubtitle
                    : searchTerm
                      ? 'Pruebe con otro término de búsqueda o filtro de estado'
                      : userCanRegistrar
                        ? 'Utilice el botón "Registrar Trabajo Recepcional" para dar de alta uno'
                        : 'No cuenta con permisos o grupos activos para registrar trabajos recepcionales.'}
                </p>
              </td>
            </tr>
          ) : (
            paginatedTrabajos.map((trabajo: TrabajoRecepcional, index: number) => (
              <TrabajoTableRow
                key={trabajo.Id_TrabajoR || index}
                trabajo={trabajo}
                statusFilter={statusFilter}
                onAbrirDetalle={onAbrirDetalle}
                canVerMotivoRechazo={canVerMotivoRechazo}
              />
            ))
          )}
        </tbody>
      </table>

      {!isLoading && !isError && trabajos.length > 0 && (
        <PaginationControls
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={trabajos.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setPage(1);
          }}
          itemLabel="trabajos"
        />
      )}
    </div>
  );
};
