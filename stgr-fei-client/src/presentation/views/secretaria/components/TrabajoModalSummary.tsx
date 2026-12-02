import React from 'react';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';

interface TrabajoModalSummaryProps {
  trabajo: TrabajoRecepcional;
}

export const TrabajoModalSummary: React.FC<TrabajoModalSummaryProps> = ({ trabajo }) => {
  const estudiantesList = trabajo.estudiantes || trabajo.EstudianteTrabajos || [];
  const sustentantes = estudiantesList
    .map((e: any) => e.NombreCompleto || e.Estudiante?.NombreCompleto || e.Matricula)
    .filter(Boolean)
    .join(', ');

  const formatDefensaInfo = () => {
    if (!trabajo.Fecha_defensa) return 'Por definir';
    const datePart = trabajo.Fecha_defensa.split('T')[0];
    const timeIni = trabajo.Fecha_defensa.includes('T')
      ? trabajo.Fecha_defensa.split('T')[1].substring(0, 5)
      : '';
    const timeFin = trabajo.Fecha_fin_defensa && trabajo.Fecha_fin_defensa.includes('T')
      ? trabajo.Fecha_fin_defensa.split('T')[1].substring(0, 5)
      : '';
    const horario = timeIni && timeFin ? `${timeIni} - ${timeFin} hrs` : timeIni ? `${timeIni} hrs` : '';
    return `${datePart}${horario ? `, ${horario}` : ''}`;
  };

  return (
    <div className="bg-white/70 rounded-xl p-3 border border-slate-300/80 mb-4 text-xs space-y-1.5 text-left">
      <div className="font-bold text-slate-900 line-clamp-2">
        &ldquo;{trabajo.Titulo}&rdquo;
      </div>
      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 pt-1 border-t border-slate-200">
        <div>
          <span className="font-semibold text-slate-700">Modalidad:</span> {trabajo.Modalidad || 'N/A'}
        </div>
        <div>
          <span className="font-semibold text-slate-700">Lugar:</span> {trabajo.Lugar?.Nombre || 'Por definir'}
        </div>
        <div className="col-span-2">
          <span className="font-semibold text-slate-700">Defensa:</span> {formatDefensaInfo()}
        </div>
      </div>
      {sustentantes && (
        <div className="text-[11px] text-slate-600">
          <span className="font-semibold text-slate-700">Estudiante(s):</span> {sustentantes}
        </div>
      )}
    </div>
  );
};
