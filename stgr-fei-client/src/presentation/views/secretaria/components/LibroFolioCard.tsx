import React from 'react';
import { BookOpen, Plus, Minus } from 'lucide-react';

interface LibroFolioCardProps {
  tomo: string | number;
  numeroFolio: string | number;
  folio?: string;
  readOnly?: boolean;
  onTomoChange?: (val: string) => void;
  onNumeroFolioChange?: (val: string) => void;
  errorTomo?: string;
  errorNumeroFolio?: string;
  badgeText?: string;
}

export const LibroFolioCard: React.FC<LibroFolioCardProps> = ({
  tomo,
  numeroFolio,
  readOnly = false,
  onTomoChange,
  onNumeroFolioChange,
  errorTomo,
  errorNumeroFolio,
  badgeText = 'Registrado en Acta',
}) => {
  const tomoNum = typeof tomo === 'number' ? tomo : parseInt(String(tomo), 10) || 1;
  const folioNum =
    typeof numeroFolio === 'number'
      ? numeroFolio
      : numeroFolio === '' || numeroFolio === undefined || numeroFolio === null
      ? 0
      : isNaN(parseInt(String(numeroFolio), 10))
      ? 0
      : parseInt(String(numeroFolio), 10);

  const handleIncrementTomo = () => {
    if (readOnly || !onTomoChange) return;
    onTomoChange(String(tomoNum + 1));
  };

  const handleDecrementTomo = () => {
    if (readOnly || !onTomoChange) return;
    if (tomoNum > 1) {
      onTomoChange(String(tomoNum - 1));
    }
  };

  const handleIncrementFolio = () => {
    if (readOnly || !onNumeroFolioChange) return;
    if (folioNum < 100) {
      onNumeroFolioChange(String(folioNum + 1));
    }
  };

  const handleDecrementFolio = () => {
    if (readOnly || !onNumeroFolioChange) return;
    if (folioNum > 0) {
      onNumeroFolioChange(String(folioNum - 1));
    }
  };

  const textoEjemploLectura =
    folioNum === 0
      ? 'Sin asignar (Pendiente)'
      : `Tomo ${tomoNum} - Folio ${folioNum}`;

  return (
    <div className="bg-emerald-50/80 p-3.5 rounded-xl border border-emerald-300 ring-2 ring-emerald-500/20 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800">
          <BookOpen className="w-4 h-4 text-[#00873e]" />
          <span>Libro y Folio de Acta:</span>
        </div>
        <span className="text-[11px] text-slate-600 bg-slate-200/90 px-2.5 py-0.5 rounded-full border border-slate-300 font-semibold">
          {badgeText}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">
            Tomo (Libro):
          </label>
          <div className="relative flex items-center">
            <input
              type="text"
              value={tomo}
              readOnly={readOnly}
              disabled={readOnly}
              onChange={(e) => onTomoChange?.(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="1"
              className={`w-full rounded-lg border bg-white pl-3 pr-9 py-2 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 ${
                readOnly
                  ? 'bg-slate-100/90 border-slate-300 text-slate-700 cursor-not-allowed select-none'
                  : errorTomo
                  ? 'border-red-400 focus:ring-red-400/20'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-emerald-500/20'
              }`}
            />
            {!readOnly && (
              <div className="absolute right-1.5 flex flex-col rounded overflow-hidden border border-slate-600 bg-slate-600 text-white shadow-xs">
                <button
                  type="button"
                  onClick={handleIncrementTomo}
                  className="w-5 h-3.5 hover:bg-slate-700 active:bg-slate-800 flex items-center justify-center border-b border-slate-500/80 cursor-pointer"
                  title="Aumentar tomo"
                >
                  <Plus className="w-2.5 h-2.5 stroke-[3]" />
                </button>
                <button
                  type="button"
                  onClick={handleDecrementTomo}
                  disabled={tomoNum <= 1}
                  className="w-5 h-3.5 hover:bg-slate-700 active:bg-slate-800 flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Disminuir tomo"
                >
                  <Minus className="w-2.5 h-2.5 stroke-[3]" />
                </button>
              </div>
            )}
          </div>
          {!readOnly && errorTomo && (
            <p className="text-[10.5px] font-medium text-red-600 mt-1">{errorTomo}</p>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">
            Número de Folio (1-100):
          </label>
          <div className="relative flex items-center">
            <input
              type="text"
              value={String(numeroFolio ?? '')}
              readOnly={readOnly}
              disabled={readOnly}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/[^0-9]/g, '');
                onNumeroFolioChange?.(cleaned);
              }}
              placeholder="0 para pendiente"
              className={`w-full rounded-lg border bg-white pl-3 pr-9 py-2 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 ${
                readOnly
                  ? 'bg-slate-100/90 border-slate-300 text-slate-700 cursor-not-allowed select-none'
                  : errorNumeroFolio
                  ? 'border-red-400 focus:ring-red-400/20'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-emerald-500/20'
              }`}
            />
            {!readOnly && (
              <div className="absolute right-1.5 flex flex-col rounded overflow-hidden border border-slate-600 bg-slate-600 text-white shadow-xs">
                <button
                  type="button"
                  onClick={handleIncrementFolio}
                  disabled={folioNum >= 100}
                  className="w-5 h-3.5 hover:bg-slate-700 active:bg-slate-800 flex items-center justify-center border-b border-slate-500/80 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Aumentar folio"
                >
                  <Plus className="w-2.5 h-2.5 stroke-[3]" />
                </button>
                <button
                  type="button"
                  onClick={handleDecrementFolio}
                  disabled={folioNum <= 0}
                  className="w-5 h-3.5 hover:bg-slate-700 active:bg-slate-800 flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Disminuir folio (0 = Pendiente)"
                >
                  <Minus className="w-2.5 h-2.5 stroke-[3]" />
                </button>
              </div>
            )}
          </div>
          {!readOnly && errorNumeroFolio && (
            <p className="text-[10.5px] font-medium text-red-600 mt-1">{errorNumeroFolio}</p>
          )}
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-bold text-slate-700 mb-1">
          Ejemplo de lectura
        </label>
        <div className="w-full rounded-lg border border-slate-300 bg-slate-100/90 px-3 py-2 text-xs sm:text-sm font-bold text-slate-800">
          {textoEjemploLectura}
        </div>
        <p className="text-[10px] text-slate-500 mt-1">
          Ejemplo de lectura del Tomo y folio en libro.
        </p>
      </div>
    </div>
  );
};
