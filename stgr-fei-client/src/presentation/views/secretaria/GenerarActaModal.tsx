import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { X, CheckCircle2 } from 'lucide-react';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';
import { useFolioLibro } from '@/presentation/views/profesor/hooks/useFolioLibro';
import { ApiClientError } from '@/services/api/apiClient';
import {
  TrabajoModalSummary,
  SugerenciaFolioBanner,
  LibroFolioCard,
} from './components';

interface GenerarActaModalProps {
  isOpen: boolean;
  onClose: () => void;
  trabajo: TrabajoRecepcional | null;
  onGenerar: (payload: {
    tomo: string;
    numeroFolio: string;
    folio: string;
  }) => Promise<void>;
  isLoading?: boolean;
}

const formatFolio = (t: string, f: string): string => {
  const cleanT = t.trim();
  const cleanF = f.trim();
  if (!cleanT && !cleanF) return '';
  if (cleanT && !cleanF) return `Tomo ${cleanT}`;
  if (!cleanT && cleanF) return `Folio ${cleanF}`;
  return `Tomo ${cleanT} - Folio ${cleanF}`;
};

export const GenerarActaModal: React.FC<GenerarActaModalProps> = ({
  isOpen,
  onClose,
  trabajo,
  onGenerar,
  isLoading = false,
}) => {
  const [tomo, setTomo] = useState<string>('1');
  const [numeroFolio, setNumeroFolio] = useState<string>('1');
  const [folio, setFolio] = useState('');
  const [errorTomo, setErrorTomo] = useState('');
  const [errorNumeroFolio, setErrorNumeroFolio] = useState('');
  const sugerenciaAplicadaRef = useRef(false);

  const idCarrera = trabajo?.Id_Carrera || trabajo?.Carrera?.Id_Carrera;
  const {
    sugerencia,
    loadingSugerencia,
    foliosOcupados,
    conflictoFolioBackend,
    isVerificandoFolio,
    handleTomoChange: syncTomoHook,
    handleNumeroFolioChange: syncFolioHook,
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
      sugerenciaAplicadaRef.current = false;

      const fallbackTomo = trabajo.Tomo ? String(trabajo.Tomo) : '1';
      const fallbackNumeroFolio = trabajo.Numero_Folio ? String(trabajo.Numero_Folio) : '1';
      setTomo(fallbackTomo);
      setNumeroFolio(fallbackNumeroFolio);
      setFolio(
        trabajo.Folio && trabajo.Folio !== 'Pendiente'
          ? String(trabajo.Folio)
          : formatFolio(fallbackTomo, fallbackNumeroFolio)
      );
      resetFolio(Number(fallbackTomo) || 1, Number(fallbackNumeroFolio) || 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, trabajo]);

  useEffect(() => {
    if (!isOpen || !trabajo || !sugerencia || sugerenciaAplicadaRef.current) return;
    const initTomo = sugerencia.Tomo !== undefined && sugerencia.Tomo !== null ? String(sugerencia.Tomo) : '1';
    const initNumeroFolio =
      sugerencia.Numero_Folio !== undefined && sugerencia.Numero_Folio !== null
        ? String(sugerencia.Numero_Folio)
        : '1';
    setTomo(initTomo);
    setNumeroFolio(initNumeroFolio);
    setFolio(sugerencia.FolioSugerido || formatFolio(initTomo, initNumeroFolio));
    resetFolio(Number(initTomo) || 1, Number(initNumeroFolio) || 1);
    sugerenciaAplicadaRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, trabajo, sugerencia]);

  useEffect(() => {
    const tNum = parseInt(tomo, 10);
    const fNum = parseInt(numeroFolio, 10);

    if (!tomo.trim() || isNaN(tNum) || tNum < 1) {
      setErrorTomo('El Tomo debe ser un número entero mayor o igual a 1.');
    } else {
      setErrorTomo('');
    }

    if (!numeroFolio.trim() || isNaN(fNum) || fNum < 1 || fNum > 100) {
      setErrorNumeroFolio('El Número de Folio debe estar entre 1 y 100.');
    } else if (foliosOcupados.includes(fNum)) {
      setErrorNumeroFolio(`El Folio ${fNum} del Tomo ${tNum} ya se encuentra ocupado en esta carrera.`);
    } else if (conflictoFolioBackend) {
      setErrorNumeroFolio(conflictoFolioBackend);
    } else {
      setErrorNumeroFolio('');
    }
  }, [tomo, numeroFolio, foliosOcupados, conflictoFolioBackend]);

  if (!isOpen || !trabajo) return null;

  const handleTomoChange = (val: string) => {
    setTomo(val);
    setFolio(formatFolio(val, numeroFolio));
    const parsed = parseInt(val, 10);
    syncTomoHook(isNaN(parsed) ? undefined : parsed);
  };

  const handleNumeroFolioChange = (val: string) => {
    setNumeroFolio(val);
    setFolio(formatFolio(tomo, val));
    const parsed = parseInt(val, 10);
    syncFolioHook(isNaN(parsed) ? undefined : parsed);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const tNum = parseInt(tomo, 10);
    const fNum = parseInt(numeroFolio, 10);

    if (!tomo.trim() || isNaN(tNum) || tNum < 1) {
      setErrorTomo('El Tomo es requerido y debe ser mayor o igual a 1.');
      toast.error('Verifique los campos de Tomo y Folio');
      return;
    }

    if (!numeroFolio.trim() || isNaN(fNum) || fNum < 1 || fNum > 100) {
      setErrorNumeroFolio('El Número de Folio debe estar entre 1 y 100.');
      toast.error('Verifique los campos de Tomo y Folio');
      return;
    }

    if (foliosOcupados.includes(fNum) || conflictoFolioBackend) {
      setErrorNumeroFolio(conflictoFolioBackend || `El Folio ${fNum} del Tomo ${tNum} ya está ocupado.`);
      toast.error('El folio seleccionado ya se encuentra ocupado en esta carrera.');
      return;
    }

    try {
      await onGenerar({
        tomo: tomo.trim(),
        numeroFolio: numeroFolio.trim(),
        folio: folio.trim() || formatFolio(tomo, numeroFolio),
      });
      onClose();
    } catch (err: any) {
      const status = err instanceof ApiClientError ? err.status : err?.response?.status;
      if (status === 400 || status === 409) {
        setErrorNumeroFolio(
          err?.message || `El Folio ${fNum} del Tomo ${tNum} ya fue asignado concurrentemente.`
        );
        await refreshFolioQueries();
      } else {
        toast.error('Error al generar el acta', {
          description: err.message || 'Intente nuevamente.',
        });
      }
    }
  };

  const carreraNombre = trabajo.Carrera?.NombreCarrera;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div className="w-full max-w-lg bg-[#e2e5ea] border border-slate-300 rounded-2xl shadow-2xl p-6 sm:p-7 text-slate-800 relative transition-all my-auto max-h-[92vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-300 transition-colors cursor-pointer"
          aria-label="Cerrar modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-4 text-left">
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-[#00873e] shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Acta de trabajo generada
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[10.5px] font-semibold text-[#00873e] bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 inline-block">
                  Estado: Aprobado → Generado
                </span>
                {carreraNombre && (
                  <span className="text-[10.5px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-300 inline-block truncate max-w-[200px]">
                    {carreraNombre}
                  </span>
                )}
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Asigne el libro/tomo, folio de acta oficial (1 al 100) y el resultado obtenido en la defensa.
          </p>
        </div>

        <TrabajoModalSummary trabajo={trabajo} />

        <form onSubmit={handleSubmit} className="space-y-4 text-left flex-1 flex flex-col justify-between">
          <div className="space-y-3.5">
            <SugerenciaFolioBanner
              sugerencia={sugerencia}
              isLoading={loadingSugerencia}
            />

            <LibroFolioCard
              tomo={tomo}
              numeroFolio={numeroFolio}
              folio={folio}
              onTomoChange={handleTomoChange}
              onNumeroFolioChange={handleNumeroFolioChange}
              errorTomo={errorTomo}
              errorNumeroFolio={errorNumeroFolio}
            />
          </div>

          <div className="pt-3 flex items-center justify-center gap-3 border-t border-slate-300">
            <button
              type="submit"
              disabled={isLoading || loadingSugerencia || isVerificandoFolio || !!errorTomo || !!errorNumeroFolio}
              className="px-6 py-2.5 rounded-xl bg-[#00873e] hover:bg-[#007033] active:scale-[0.98] text-white font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isLoading ? 'Generando Acta...' : 'Generar Acta'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-5 py-2.5 rounded-xl bg-[#8e939d] hover:bg-[#7b8089] active:scale-[0.98] text-white font-semibold text-xs sm:text-sm shadow-xs transition-all cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
