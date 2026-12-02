import React, { useState, useEffect, useRef } from 'react';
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
import {
  TrabajoModalSummary,
  LibroFolioCard,
  SugerenciaFolioBanner,
} from './components';

const RESULTADOS_OPCIONES = [
  'APROBADA POR UNANIMIDAD',
  'APROBADA POR UNANIMIDAD CON MENCIÓN DE HONOR',
  'APROBADA POR MAYORÍA',
  'NO APROBADA',
];

interface FinalizarTrabajoModalProps {
  isOpen: boolean;
  onClose: () => void;
  trabajo: TrabajoRecepcional | null;
  onFinalizar: (payload: {
    tomo?: string | number | null;
    numeroFolio?: string | number | null;
    folio: string;
    resultado: string;
  }) => Promise<void>;
  isLoading?: boolean;
}

export const FinalizarTrabajoModal: React.FC<FinalizarTrabajoModalProps> = ({
  isOpen,
  onClose,
  trabajo,
  onFinalizar,
  isLoading = false,
}) => {
  const [tomo, setTomo] = useState<string>('1');
  const [numeroFolio, setNumeroFolio] = useState<string>('1');
  const [resultado, setResultado] = useState('APROBADA POR UNANIMIDAD');

  const [errorTomo, setErrorTomo] = useState('');
  const [errorNumeroFolio, setErrorNumeroFolio] = useState('');
  const [errorResultado, setErrorResultado] = useState('');
  const sugerenciaAplicadaRef = useRef(false);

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
      setErrorResultado('');
      sugerenciaAplicadaRef.current = false;

      setResultado(
        trabajo.Resultado && trabajo.Resultado !== 'Pendiente'
          ? trabajo.Resultado
          : 'APROBADA POR UNANIMIDAD'
      );

      const tieneFolioPreasig = tieneFolioAsignado(trabajo);
      const tomoExistente = extraerTomo(trabajo);
      const folioExistente = extraerNumeroFolio(trabajo);

      if (tieneFolioPreasig) {
        setTomo(String(tomoExistente));
        setNumeroFolio(String(folioExistente));
        resetFolio(tomoExistente, folioExistente);
      } else {
        setTomo('1');
        setNumeroFolio('1');
        resetFolio(1, 1);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, trabajo]);

  useEffect(() => {
    if (!isOpen || !trabajo || !sugerencia || sugerenciaAplicadaRef.current) return;
    if (!tieneFolioAsignado(trabajo)) {
      const sugTomo = sugerencia.Tomo ?? 1;
      const sugFolio = sugerencia.Numero_Folio ?? 1;
      setTomo(String(sugTomo));
      setNumeroFolio(String(sugFolio));
      resetFolio(sugTomo, sugFolio);
    }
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
      setErrorNumeroFolio('El folio oficial de acta debe ser un número entre 1 y 100.');
    } else if (foliosOcupados.includes(fNum)) {
      setErrorNumeroFolio(
        `El Folio ${fNum} del Tomo ${tNum} ya se encuentra ocupado en esta carrera por otro trabajo recepcional.`
      );
    } else if (conflictoFolioBackend) {
      setErrorNumeroFolio(conflictoFolioBackend);
    } else {
      setErrorNumeroFolio('');
    }
  }, [tomo, numeroFolio, foliosOcupados, conflictoFolioBackend]);

  if (!isOpen || !trabajo) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!resultado || resultado.trim() === '' || resultado.trim() === 'Pendiente') {
      setErrorResultado('Debe seleccionar el resultado oficial obtenido en la defensa');
      toast.error('Debe seleccionar el resultado oficial obtenido en la defensa');
      return;
    }

    const tNum = parseInt(tomo, 10);
    const fNum = parseInt(numeroFolio, 10);

    if (isNaN(tNum) || tNum < 1) {
      setErrorTomo('El Tomo debe ser mayor o igual a 1.');
      toast.error('Verifique el Tomo ingresado.');
      return;
    }

    if (isNaN(fNum) || fNum < 1 || fNum > 100) {
      setErrorNumeroFolio('El folio debe ser de 1 a 100.');
      toast.error('Verifique el Folio oficial ingresado.');
      return;
    }

    if (foliosOcupados.includes(fNum) || conflictoFolioBackend) {
      setErrorNumeroFolio(conflictoFolioBackend || `El Folio ${fNum} del Tomo ${tNum} ya está ocupado.`);
      toast.error('El folio seleccionado ya se encuentra ocupado en esta carrera.');
      return;
    }

    const finalFolio = `Tomo ${tNum} - Folio ${fNum}`;

    try {
      await onFinalizar({
        tomo: tNum,
        numeroFolio: fNum,
        folio: finalFolio,
        resultado: resultado.trim(),
      });
      onClose();
    } catch (err: any) {
      // Ante concurrencia sobre el mismo Tomo/Folio (400/409), refrescar sugerencia y mantener modal abierto
      const status = err instanceof ApiClientError ? err.status : err?.response?.status;
      if (status === 400 || status === 409) {
        setErrorNumeroFolio(
          err?.message || `El Folio ${fNum} del Tomo ${tNum} ya fue ocupado por otra operación.`
        );
        await refreshFolioQueries();
      }
    }
  };

  const carreraNombre = trabajo.Carrera?.NombreCarrera;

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
            <div className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-[#00873e] shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Finalizar Trabajo Recepcional
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[10.5px] font-semibold text-[#00873e] bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 inline-block">
                  Estado: Validado → Finalizado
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
            Asigne el tomo y folio de acta oficial (1 al 100) y el resultado obtenido en la defensa.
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
              readOnly={false}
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
              badgeText="Asignación en Acta"
            />

            <div className="bg-emerald-50/80 p-3.5 rounded-xl border border-emerald-300 ring-2 ring-emerald-500/20">
              <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5 flex items-center justify-between">
                <span>Resultado Obtenido:</span>
                <span className="text-[10px] text-[#00873e] bg-white px-2 py-0.5 rounded-full border border-emerald-300 font-bold">
                  Requerido
                </span>
              </label>
              <select
                value={resultado}
                onChange={(e) => {
                  setResultado(e.target.value);
                  setErrorResultado('');
                }}
                className={`w-full rounded-lg border bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 ${
                  errorResultado
                    ? 'border-red-400 focus:ring-red-400/20'
                    : 'border-emerald-400 focus:border-[#00873e] focus:ring-[#00873e]/20'
                }`}
              >
                {RESULTADOS_OPCIONES.map((res) => (
                  <option key={res} value={res}>
                    {res}
                  </option>
                ))}
              </select>
              {errorResultado && (
                <p className="text-[11px] font-medium text-red-600 mt-1">{errorResultado}</p>
              )}
            </div>
          </div>

          <div className="pt-3 flex items-center justify-center gap-3 border-t border-slate-300">
            <button
              type="submit"
              disabled={isLoading || loadingSugerencia || isVerificandoFolio || !!errorTomo || !!errorNumeroFolio}
              className="px-6 py-2.5 rounded-xl bg-[#00873e] hover:bg-[#007033] active:scale-[0.98] text-white font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isLoading ? 'Finalizando...' : 'Finalizar Trabajo'}</span>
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
