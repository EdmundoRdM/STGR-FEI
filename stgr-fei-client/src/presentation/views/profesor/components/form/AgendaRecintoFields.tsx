import React from 'react';
import { Calendar, Clock, MapPin, AlertCircle } from 'lucide-react';
import { LUGARES_DISPONIBLES } from '../../constants/trabajoCatalogos';

interface AgendaRecintoFieldsProps {
  fecha?: string;
  setFecha?: (val: string) => void;
  horaInicio?: string;
  setHoraInicio?: (val: string) => void;
  horaFin?: string;
  setHoraFin?: (val: string) => void;
  fechaHora?: string;
  setFechaHora?: (val: string) => void;
  lugarId: number;
  setLugarId: (val: number) => void;
  conflictoLugar?: any;
  lugarConflictivo?: any;
  errors: { [key: string]: string };
}

export const AgendaRecintoFields: React.FC<AgendaRecintoFieldsProps> = ({
  fecha,
  setFecha,
  horaInicio = '10:00',
  setHoraInicio,
  horaFin = '12:00',
  setHoraFin,
  fechaHora,
  setFechaHora,
  lugarId,
  setLugarId,
  conflictoLugar,
  lugarConflictivo,
  errors,
}) => {
  return (
    <div className="space-y-4">
      <div className="space-y-2 p-3 bg-slate-50/80 rounded-xl border border-slate-200">
        <div className="flex items-center justify-between">
          <label className="text-xs sm:text-sm font-semibold text-slate-800 flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[#003882]" />
            <span>Fecha y Horario de la defensa:</span>
          </label>
          <span className="text-[10.5px] text-slate-500 font-normal">Requerido</span>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Día del evento:</label>
          <input
            type="date"
            value={fecha || (fechaHora ? fechaHora.split('T')[0] : '')}
            onChange={(e) => {
              const val = e.target.value;
              setFecha?.(val);
              if (setFechaHora) {
                setFechaHora(val && horaInicio ? `${val}T${horaInicio}` : val);
              }
            }}
            className={`w-full rounded-lg border bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 ${
              errors.fecha
                ? 'border-red-400 focus:ring-red-400/20'
                : 'border-slate-300 focus:border-[#003882] focus:ring-[#003882]/15'
            }`}
          />
          {errors.fecha && (
            <p className="text-[11px] font-medium text-red-600 mt-0.5">{errors.fecha}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-0.5 flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#003882]" /> Hora de inicio:
            </label>
            <input
              type="time"
              value={horaInicio || (fechaHora ? (fechaHora.split('T')[1] || '').substring(0, 5) : '10:00')}
              onChange={(e) => {
                const val = e.target.value;
                setHoraInicio?.(val);
                if (setFechaHora && fecha) {
                  setFechaHora(`${fecha}T${val}`);
                }
              }}
              className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 ${
                errors.horaInicio
                  ? 'border-red-400 focus:ring-red-400/20'
                  : 'border-slate-300 focus:border-[#003882] focus:ring-[#003882]/15'
              }`}
            />
            {errors.horaInicio && (
              <p className="text-[10.5px] font-medium text-red-600 mt-0.5">{errors.horaInicio}</p>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-0.5 flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-500" /> Hora de fin:
            </label>
            <input
              type="time"
              value={horaFin || '12:00'}
              onChange={(e) => setHoraFin?.(e.target.value)}
              className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 ${
                errors.horaFin
                  ? 'border-red-400 focus:ring-red-400/20'
                  : 'border-slate-300 focus:border-[#003882] focus:ring-[#003882]/15'
              }`}
            />
            {errors.horaFin && (
              <p className="text-[10.5px] font-medium text-red-600 mt-0.5">{errors.horaFin}</p>
            )}
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs sm:text-sm font-semibold text-slate-800 mb-1 flex items-center justify-between">
          <span>Lugar de defensa:</span>
          <span className="text-[10.5px] text-[#00873e] font-semibold flex items-center gap-1">
            <MapPin className="w-3 h-3 text-[#00873e]" /> Solo recintos disponibles
          </span>
        </label>
        <select
          value={lugarId}
          onChange={(e) => setLugarId(Number(e.target.value))}
          className={`w-full rounded-lg sm:rounded-xl border bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 ${
            conflictoLugar || lugarConflictivo || errors.lugar
              ? 'border-red-400 focus:ring-red-400/20'
              : 'border-slate-300 focus:border-[#003882] focus:ring-[#003882]/15'
          }`}
        >
          {LUGARES_DISPONIBLES.map((lug) => (
            <option key={lug.id} value={lug.id}>
              {lug.nombre}
            </option>
          ))}
        </select>
        {conflictoLugar ? (
          <div className="mt-1 flex items-start gap-1.5 text-[11px] font-medium text-red-600 bg-red-50 p-2 rounded-lg border border-red-200">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              <strong>Conflicto de espacio:</strong> El recinto ya se encuentra ocupado de {conflictoLugar.horaInicio} a {conflictoLugar.horaFin} por &ldquo;{conflictoLugar.Titulo}&rdquo;. Seleccione otro horario o recinto.
            </span>
          </div>
        ) : lugarConflictivo ? (
          <div className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-red-600 bg-red-50 p-1.5 rounded-lg border border-red-200">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>
              Recinto ocupado por &ldquo;{lugarConflictivo.Titulo}&rdquo; a esta hora. Seleccione otro horario o lugar.
            </span>
          </div>
        ) : (
          errors.lugar && (
            <p className="text-[11px] font-medium text-red-600 mt-0.5">{errors.lugar}</p>
          )
        )}
      </div>
    </div>
  );
};
