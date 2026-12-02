import React from 'react';
import { BookOpen, Lock } from 'lucide-react';

interface LibroFolioFieldsProps {
  folio: string;
  setFolio: (val: string) => void;
  tomo?: number;
  numeroFolio?: number;
  handleTomoChange?: (val: number | undefined) => void;
  handleNumeroFolioChange?: (val: number | undefined) => void;
  isFolioResultadoLocked: boolean;
  errors: { [key: string]: string };
}

export const LibroFolioFields: React.FC<LibroFolioFieldsProps> = ({
  folio,
  setFolio,
  tomo,
  numeroFolio,
  handleTomoChange,
  handleNumeroFolioChange,
  isFolioResultadoLocked,
  errors,
}) => {
  return (
    <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-200 space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs sm:text-sm font-semibold text-slate-800 flex items-center gap-1.5">
          <BookOpen className="w-4 h-4 text-[#00873e]" />
          <span>Libro / Tomo y Folio:</span>
        </label>
        {isFolioResultadoLocked ? (
          <span className="text-[10px] text-slate-500 bg-slate-200/80 px-2 py-0.5 rounded-full border border-slate-300 flex items-center gap-1">
            <Lock className="w-2.5 h-2.5" /> Oficial
          </span>
        ) : (
          <span className="text-[10px] text-emerald-800 font-bold bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
            Editable en Finalizado
          </span>
        )}
      </div>

      {isFolioResultadoLocked ? (
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-slate-200/80 rounded-lg p-2 border border-slate-300">
            <span className="text-[10px] text-slate-500 font-semibold block">Tomo:</span>
            <span className="font-bold text-slate-700">
              {tomo ? `Tomo ${tomo}` : 'Pendiente'}
            </span>
          </div>
          <div className="bg-slate-200/80 rounded-lg p-2 border border-slate-300">
            <span className="text-[10px] text-slate-500 font-semibold block">Folio:</span>
            <span className="font-bold text-slate-700">
              {numeroFolio ? `Folio ${numeroFolio}` : folio && folio !== 'Pendiente' ? folio : 'Pendiente'}
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10.5px] font-bold text-slate-700 mb-0.5">
                Tomo (Libro):
              </label>
              <input
                type="number"
                min={1}
                value={tomo ?? ''}
                onChange={(e) =>
                  handleTomoChange
                    ? handleTomoChange(e.target.value ? parseInt(e.target.value, 10) : undefined)
                    : undefined
                }
                placeholder="Ej. 1"
                className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 ${
                  errors.tomo
                    ? 'border-red-400 focus:ring-red-400/20'
                    : 'border-emerald-400 focus:border-[#00873e] focus:ring-[#00873e]/20'
                }`}
              />
              {errors.tomo && (
                <p className="text-[10px] font-medium text-red-600 mt-0.5">{errors.tomo}</p>
              )}
            </div>

            <div>
              <label className="block text-[10.5px] font-bold text-slate-700 mb-0.5">
                Número de Folio (1-100):
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={numeroFolio ?? ''}
                onChange={(e) =>
                  handleNumeroFolioChange
                    ? handleNumeroFolioChange(e.target.value ? parseInt(e.target.value, 10) : undefined)
                    : undefined
                }
                placeholder="Ej. 15"
                className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 ${
                  errors.numeroFolio
                    ? 'border-red-400 focus:ring-red-400/20'
                    : 'border-emerald-400 focus:border-[#00873e] focus:ring-[#00873e]/20'
                }`}
              />
              {errors.numeroFolio && (
                <p className="text-[10px] font-medium text-red-600 mt-0.5">{errors.numeroFolio}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
              Folio Oficial Formateado:
            </label>
            <input
              type="text"
              value={folio}
              onChange={(e) => setFolio(e.target.value)}
              placeholder="Ej. Tomo 2 - Folio 98"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#00873e]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
