import React from 'react';
import { Lock, AlertTriangle } from 'lucide-react';
import {
  CARRERAS_OPCIONES,
  MODALIDADES_OPCIONES,
} from '../../constants/trabajoCatalogos';

interface DatosBasicosFieldsProps {
  carreraId: number;
  setCarreraId: (val: number) => void;
  carrerasOptions?: Array<{ id: number; nombre: string }>;
  isJefeCarrera?: boolean;
  conflictoCarrera?: any;
  modalidad: string;
  setModalidad: (val: string) => void;
  titulo: string;
  setTitulo: (val: string) => void;
  errors: { [key: string]: string };
}

export const DatosBasicosFields: React.FC<DatosBasicosFieldsProps> = ({
  carreraId,
  setCarreraId,
  carrerasOptions = CARRERAS_OPCIONES,
  isJefeCarrera = false,
  conflictoCarrera,
  modalidad,
  setModalidad,
  titulo,
  setTitulo,
  errors,
}) => {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs sm:text-sm font-semibold text-slate-800 mb-1 flex items-center justify-between">
          <span>Licenciatura:</span>
          {isJefeCarrera && (
            <span className="text-[10px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200 flex items-center gap-1 font-normal">
              <Lock className="w-2.5 h-2.5 text-slate-500" /> Asignada a tu jefatura
            </span>
          )}
        </label>
        <select
          value={carreraId}
          disabled={isJefeCarrera || carrerasOptions.length === 0}
          onChange={(e) => setCarreraId(Number(e.target.value))}
          className={`w-full rounded-lg sm:rounded-xl border px-3 py-2 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 ${
            isJefeCarrera || carrerasOptions.length === 0
              ? 'bg-slate-200/80 border-slate-300 text-slate-600 cursor-not-allowed'
              : errors.carreraId
              ? 'border-red-400 bg-white focus:ring-red-400/20'
              : 'bg-white border-slate-300 focus:border-[#003882] focus:ring-[#003882]/15'
          }`}
        >
          {carrerasOptions.length === 0 ? (
            <option value="">Sin licenciaturas con grupos de ER asignados</option>
          ) : (
            carrerasOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))
          )}
        </select>
        {conflictoCarrera ? (
          <div className="mt-1 flex items-start gap-1.5 text-[11px] font-medium text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-300">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 mt-0.5" />
            <span>
              <strong>Conflicto de carrera simultánea:</strong> Ya existe una defensa de {conflictoCarrera.carreraNombre} el mismo día de {conflictoCarrera.horaInicio} a {conflictoCarrera.horaFin} (&ldquo;{conflictoCarrera.Titulo}&rdquo;). Por regla institucional no puede haber más de una defensa de la misma carrera a la misma hora.
            </span>
          </div>
        ) : errors.carreraId ? (
          <p className="text-[11px] font-medium text-red-600 mt-0.5">{errors.carreraId}</p>
        ) : null}
        {isJefeCarrera && (
          <p className="text-[10px] text-slate-500 mt-1 italic">
            El trabajo quedará adscrito automáticamente a la licenciatura que diriges.
          </p>
        )}
      </div>

      <div>
        <label className="block text-xs sm:text-sm font-semibold text-slate-800 mb-1">
          Modalidad:
        </label>
        <select
          value={modalidad}
          onChange={(e) => setModalidad(e.target.value)}
          className={`w-full rounded-lg sm:rounded-xl border bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 ${
            errors.modalidad
              ? 'border-red-400 focus:ring-red-400/20'
              : 'border-slate-300 focus:border-[#003882] focus:ring-[#003882]/15'
          }`}
        >
          {MODALIDADES_OPCIONES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        {errors.modalidad && (
          <p className="text-[11px] font-medium text-red-600 mt-0.5">{errors.modalidad}</p>
        )}
      </div>

      <div>
        <label className="block text-xs sm:text-sm font-semibold text-slate-800 mb-1">
          Título del trabajo:
        </label>
        <textarea
          rows={3}
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="Ingrese el título oficial del trabajo recepcional..."
          className={`w-full rounded-lg sm:rounded-xl border bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 resize-none ${
            errors.titulo
              ? 'border-red-400 focus:ring-red-400/20'
              : 'border-slate-300 focus:border-[#003882] focus:ring-[#003882]/15'
          }`}
        />
        {errors.titulo && (
          <p className="text-[11px] font-medium text-red-600 mt-0.5">{errors.titulo}</p>
        )}
      </div>
    </div>
  );
};
