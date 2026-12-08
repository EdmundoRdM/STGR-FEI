import React, { useState } from 'react';
import { Calendar, X } from 'lucide-react';
import {
  hasPeriodoValidationErrors,
  normalizarFechaInput,
  PERIODO_NOMENCLATURA_MAX,
  PERIODO_NOMENCLATURA_MIN,
  validarFormularioPeriodo,
  type PeriodoEscolarDTO,
  type PeriodoFormValues,
  type PeriodoValidationErrors,
  type PeriodoValidationField,
} from '@/domain/models/periodo.types';

interface PeriodoFormModalProps {
  periodoToEdit: PeriodoEscolarDTO | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: PeriodoFormValues) => Promise<unknown> | void;
}

const getInitialValues = (periodoToEdit: PeriodoEscolarDTO | null): PeriodoFormValues => {
  if (!periodoToEdit) {
    return {
      Nomenclatura: '',
      Fecha_inicio: '',
      Fecha_fin: '',
      Activo: true,
    };
  }
  return {
    Nomenclatura: periodoToEdit.Nomenclatura ?? '',
    Fecha_inicio: normalizarFechaInput(periodoToEdit.Fecha_inicio),
    Fecha_fin: normalizarFechaInput(periodoToEdit.Fecha_fin),
    Activo: Boolean(periodoToEdit.Activo),
  };
};

export const PeriodoFormModal: React.FC<PeriodoFormModalProps> = ({
  periodoToEdit,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [values, setValues] = useState<PeriodoFormValues>(() =>
    getInitialValues(periodoToEdit)
  );
  const [errors, setErrors] = useState<PeriodoValidationErrors>({});

  const clearFieldError = (field: PeriodoValidationField) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validarFormularioPeriodo(values);
    if (hasPeriodoValidationErrors(validationErrors)) {
      setErrors(validationErrors);
      return;
    }

    try {
      await onSubmit({
        ...values,
        Nomenclatura: values.Nomenclatura.trim(),
      });
    } catch {
      // El toast de error ya se muestra desde usePeriodosAdmin; el modal permanece abierto
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="periodo-modal-title"
    >
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 bg-[#003882] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5" />
            <h3 id="periodo-modal-title" className="text-base font-bold">
              {periodoToEdit ? 'Editar Periodo Escolar' : 'Nuevo Periodo Escolar'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Cerrar modal de periodo"
            className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4 text-left">
          <div>
            <label
              htmlFor="periodo-nomenclatura"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Nomenclatura del Periodo *
            </label>
            <input
              id="periodo-nomenclatura"
              type="text"
              value={values.Nomenclatura}
              maxLength={PERIODO_NOMENCLATURA_MAX}
              onChange={(e) => {
                clearFieldError('Nomenclatura');
                setValues((prev) => ({ ...prev, Nomenclatura: e.target.value }));
              }}
              placeholder="Ej. Agosto 2026 - Enero 2027"
              className={`w-full px-3 py-2 border rounded-xl text-sm focus:outline-none focus:ring-2 ${
                errors.Nomenclatura
                  ? 'border-red-400 focus:ring-red-200'
                  : 'border-slate-300 focus:ring-[#003882]'
              }`}
            />
            <div className="flex items-center justify-between mt-1">
              {errors.Nomenclatura ? (
                <p role="alert" className="text-xs font-semibold text-red-600">
                  {errors.Nomenclatura}
                </p>
              ) : (
                <span className="text-[11px] text-slate-400">
                  Entre {PERIODO_NOMENCLATURA_MIN} y {PERIODO_NOMENCLATURA_MAX} caracteres
                </span>
              )}
              <span className="text-[11px] text-slate-400">
                {values.Nomenclatura.trim().length}/{PERIODO_NOMENCLATURA_MAX}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="periodo-fecha-inicio"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Fecha de Inicio *
              </label>
              <input
                id="periodo-fecha-inicio"
                type="date"
                value={values.Fecha_inicio}
                onChange={(e) => {
                  clearFieldError('Fecha_inicio');
                  clearFieldError('Fecha_fin');
                  setValues((prev) => ({ ...prev, Fecha_inicio: e.target.value }));
                }}
                className={`w-full px-3 py-2 border rounded-xl text-sm focus:outline-none focus:ring-2 ${
                  errors.Fecha_inicio
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:ring-[#003882]'
                }`}
              />
              {errors.Fecha_inicio && (
                <p role="alert" className="text-xs font-semibold text-red-600 mt-1">
                  {errors.Fecha_inicio}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="periodo-fecha-fin"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Fecha de Fin *
              </label>
              <input
                id="periodo-fecha-fin"
                type="date"
                value={values.Fecha_fin}
                onChange={(e) => {
                  clearFieldError('Fecha_fin');
                  setValues((prev) => ({ ...prev, Fecha_fin: e.target.value }));
                }}
                className={`w-full px-3 py-2 border rounded-xl text-sm focus:outline-none focus:ring-2 ${
                  errors.Fecha_fin
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:ring-[#003882]'
                }`}
              />
              {errors.Fecha_fin && (
                <p role="alert" className="text-xs font-semibold text-red-600 mt-1">
                  {errors.Fecha_fin}
                </p>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <label
              htmlFor="periodo-activo"
              className="flex items-start gap-2.5 cursor-pointer"
            >
              <input
                id="periodo-activo"
                type="checkbox"
                checked={values.Activo}
                onChange={(e) => {
                  const activo = e.target.checked;
                  setValues((prev) => ({
                    ...prev,
                    Activo: activo,
                  }));
                }}
                className="mt-0.5 rounded border-slate-300 text-[#00873e] focus:ring-[#00873e]"
              />
              <div>
                <span className="block text-xs font-bold text-slate-800">
                  Periodo escolar activo
                </span>
                <span className="block text-[11px] text-slate-500">
                  Los periodos activos están disponibles para asignar nuevos grupos de clase. La vigencia se determina automáticamente según la fecha actual dentro del rango configurado.
                </span>
              </div>
            </label>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[#003882] hover:bg-blue-900 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {isSubmitting
                ? 'Guardando...'
                : periodoToEdit
                  ? 'Guardar Cambios'
                  : 'Crear Periodo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
