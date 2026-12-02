import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { X, CheckCircle2 } from 'lucide-react';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';
import {
  extraerTomo,
  extraerNumeroFolio,
  tieneFolioAsignado,
} from '@/utils/folioUtils';
import { useFolioLibro } from '@/presentation/views/profesor/hooks/useFolioLibro';
import { ApiClientError } from '@/services/api/apiClient';
import { TrabajoModalSummary, LibroFolioCard, SugerenciaFolioBanner } from './components';

interface AsignarFolioModalProps {
  isOpen: boolean;
  onClose: () => void;
  trabajo: TrabajoRecepcional | null;
  onGuardarFolio: (payload: { tomo: number; numeroFolio: number }) => Promise<void>;
  isLoading?: boolean;
}

export const AsignarFolioModal: React.FC<AsignarFolioModalProps> = ({
  isOpen,
  onClose,
  trabajo,
  onGuardarFolio,
  isLoading = false,
}) => {
  const [tomo, setTomo] = useState<string>('1');
  const [numeroFolio, setNumeroFolio] = useState<string>('0');
  const [errorTomo, setErrorTomo] = useState<string>('');
  const [errorNumeroFolio, setErrorNumeroFolio] = useState<string>('');

  const idCarrera = trabajo?.Id_Carrera || trabajo?.Carrera?.Id_Carrera;
  const {
    sugerencia,
    loadingSugerencia,
    foliosOcupados,
    conflictoFolioBackend,
    isVerificandoFolio,
    handleTomoChange,
    handleNumeroFolioChange,
    resetFolio,
    refreshFolioQueries,
  } = useFolioLibro('Pendiente', {
    idCarrera,
    idTrabajoR: trabajo?.Id_TrabajoR,
    isOpen,
    enableRealtimeCheck: isOpen && !!trabajo,
  });

  useEffect(() => {
    if (isOpen && trabajo) {
      setErrorTomo('');
      setErrorNumeroFolio('');

      const tieneFolio = tieneFolioAsignado(trabajo);
      const tomoActual = extraerTomo(trabajo);
      const folioActual = extraerNumeroFolio(trabajo);

      setTomo(String(tomoActual));
      setNumeroFolio(tieneFolio ? String(folioActual) : '0');
      resetFolio(tomoActual, tieneFolio ? folioActual : 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, trabajo]);

  useEffect(() => {
    const fNum = parseInt(numeroFolio, 10);
    const tNum = parseInt(tomo, 10);

    if (!tomo.trim() || isNaN(tNum) || tNum < 1) {
      setErrorTomo('El Tomo debe ser un número entero mayor o igual a 1.');
    } else {
      setErrorTomo('');
    }

    if (isNaN(fNum) || fNum < 0 || fNum > 100) {
      setErrorNumeroFolio('El folio debe ser un número entre 0 y 100 (0 para pendiente).');
    } else if (fNum > 0 && foliosOcupados.includes(fNum)) {
      setErrorNumeroFolio(
        `El Folio ${fNum} del Tomo ${tNum} ya se encuentra ocupado en esta carrera por otro trabajo.`
      );
    } else if (fNum > 0 && conflictoFolioBackend) {
      setErrorNumeroFolio(conflictoFolioBackend);
    } else {
      setErrorNumeroFolio('');
    }
  }, [tomo, numeroFolio, foliosOcupados, conflictoFolioBackend]);

  if (!isOpen || !trabajo) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const tNum = parseInt(tomo, 10);
    const fNum = parseInt(numeroFolio, 10);

    if (isNaN(tNum) || tNum < 1) {
      setErrorTomo('El Tomo debe ser mayor o igual a 1.');
      toast.error('Verifique el Tomo ingresado.');
      return;
    }

    if (isNaN(fNum) || fNum < 0 || fNum > 100) {
      setErrorNumeroFolio('El folio debe ser de 0 a 100.');
      toast.error('Verifique el Folio ingresado.');
      return;
    }

    if (fNum > 0 && (foliosOcupados.includes(fNum) || conflictoFolioBackend)) {
      setErrorNumeroFolio(conflictoFolioBackend || `El Folio ${fNum} del Tomo ${tNum} ya está ocupado.`);
      toast.error('El folio seleccionado ya está ocupado en esta carrera.');
      return;
    }

    try {
      await onGuardarFolio({
        tomo: tNum,
        numeroFolio: fNum,
      });
      onClose();
    } catch (err: any) {
      const status = err instanceof ApiClientError ? err.status : err?.response?.status;
      if (status === 400 || status === 409) {
        setErrorNumeroFolio(
          err?.message || `El Folio ${fNum} del Tomo ${tNum} ya fue asignado concurrentemente.`
        );
        await refreshFolioQueries();
      }
    }
  };

  const carreraNombre = trabajo.Carrera?.NombreCarrera;
  const estadoNombre =
    trabajo.EstadoListum?.EstadoNombre || trabajo.EstadoLista?.EstadoNombre || 'En recepción';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div className="w-full max-w-lg bg-[#e2e5ea] border border-slate-300 rounded-2xl shadow-2xl p-6 sm:p-7 text-slate-800 relative transition-all my-auto max-h-[92vh] flex flex-col">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-300 transition-colors cursor-pointer"
          aria-label="Cerrar modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-4 text-left">
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-9 h-9 rounded-full bg-emerald-100 border border-emerald-400 flex items-center justify-center text-[#00873e] shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Registrar folio del trabajo
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[10.5px] font-semibold text-[#00873e] bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200 inline-block">
                  Estado: {estadoNombre}
                </span>
                {carreraNombre && (
                  <span className="text-[10.5px] font-semibold text-slate-700 bg-white/80 px-2.5 py-0.5 rounded-md border border-slate-300 inline-block truncate max-w-[200px]">
                    {carreraNombre}
                  </span>
                )}
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-600 mt-1.5">
            Asigne un tomo y un folio antes de enviar a su validación.
          </p>
        </div>

        <TrabajoModalSummary trabajo={trabajo} />

        <form onSubmit={handleSubmit} className="space-y-4 text-left flex-1 flex flex-col justify-between">
          <div className="space-y-3">
            <SugerenciaFolioBanner sugerencia={sugerencia} isLoading={loadingSugerencia} />
            <LibroFolioCard
              tomo={tomo}
              numeroFolio={numeroFolio}
              onTomoChange={(val) => {
                setTomo(val);
                const parsed = parseInt(val, 10);
                handleTomoChange(isNaN(parsed) ? undefined : parsed);
              }}
              onNumeroFolioChange={(val) => {
                setNumeroFolio(val);
                const parsed = parseInt(val, 10);
                handleNumeroFolioChange(isNaN(parsed) ? undefined : parsed);
              }}
              errorTomo={errorTomo}
              errorNumeroFolio={errorNumeroFolio}
              badgeText="Registrado en Acta"
            />
          </div>

          <div className="pt-3 flex items-center justify-center gap-3 border-t border-slate-300 shrink-0">
            <button
              type="submit"
              disabled={isLoading || isVerificandoFolio || !!errorTomo || !!errorNumeroFolio}
              className="px-6 py-2.5 rounded-xl bg-[#00873e] hover:bg-[#007033] active:scale-[0.98] text-white font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
              <span>{isLoading ? 'Guardando...' : 'Registrar folio'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-6 py-2.5 rounded-xl bg-[#8e939d] hover:bg-[#7b8089] active:scale-[0.98] text-white font-semibold text-xs sm:text-sm shadow-xs transition-all cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
