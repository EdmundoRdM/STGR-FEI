import React from 'react';
import { Sparkles, Loader2, AlertCircle } from 'lucide-react';
import type { SugerenciaFolioResponse } from '@/domain/models/trabajo.types';

interface SugerenciaFolioBannerProps {
  sugerencia: SugerenciaFolioResponse | null;
  isLoading?: boolean;
}

export const SugerenciaFolioBanner: React.FC<SugerenciaFolioBannerProps> = ({
  sugerencia,
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="flex items-center gap-2 p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs">
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        <span>Consultando el siguiente folio disponible para esta carrera...</span>
      </div>
    );
  }

  if (!sugerencia) return null;

  return (
    <div className="p-3 rounded-xl bg-emerald-50/90 border border-emerald-300 text-slate-800 text-xs space-y-1">
      <div className="flex items-center gap-1.5 font-bold text-[#00873e]">
        <Sparkles className="w-3.5 h-3.5" />
        <span>Sugerencia del Sistema (Libro de Actas)</span>
      </div>
      <div className="flex items-center justify-between text-[11px] text-slate-600">
        <span>
          Tomo {sugerencia.Tomo}: {sugerencia.foliosOcupadosEnTomo} de 100 folios ocupados
        </span>
        <span className="font-semibold text-emerald-800">
          {sugerencia.foliosDisponiblesEnTomo} disponibles
        </span>
      </div>
      {sugerencia.mensaje && (
        <p className="text-[11px] text-amber-700 font-medium pt-1 border-t border-emerald-200 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {sugerencia.mensaje}
        </p>
      )}
    </div>
  );
};
