import React from 'react';
import { Users, Mail, Hash, UserCheck, GraduationCap } from 'lucide-react';
import type { GrupoCoordinador } from '@/domain/models/curso.types';

interface GrupoCardProps {
  grupo: GrupoCoordinador;
  onVerEstudiantes: (grupo: GrupoCoordinador) => void;
}

export const GrupoCard: React.FC<GrupoCardProps> = ({ grupo, onVerEstudiantes }) => {
  const { curso, carrera, profesor, periodo, estudiantes, totalEstudiantes } = grupo;
  const count = totalEstudiantes || estudiantes?.length || 0;

  const profesorNombre = profesor
    ? `${profesor.Nombre} ${profesor.ApellidoP} ${profesor.ApellidoM || ''}`.trim()
    : 'Sin profesor asignado';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group">
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#00873e] border border-emerald-200 text-xs font-bold tracking-wide">
              NRC {curso.NRC}
            </span>
            {curso.Seccion && (
              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#003882] border border-blue-200 text-[11px] font-bold">
                Sección {curso.Seccion}
              </span>
            )}
            {carrera?.NombreCarrera && (
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-medium truncate max-w-[190px]">
                {carrera.NombreCarrera}
              </span>
            )}
          </div>
          <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
            {periodo?.Nomenclatura || 'Periodo'}
          </span>
        </div>

        <div>
          <h3 className="text-base font-bold text-slate-900 group-hover:text-[#00873e] transition-colors leading-snug">
            NRC {curso.NRC} - {curso.Nombre} - Sección {curso.Seccion || 1}
          </h3>
        </div>

        <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/80 space-y-1.5 text-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
            <UserCheck className="w-3.5 h-3.5 text-[#00873e]" />
            <span>Profesor(a) Titular:</span>
          </div>

          <div className="font-semibold text-slate-900 pl-5">
            {profesorNombre}
          </div>

          {profesor && (
            <div className="pl-5 space-y-0.5 text-[11px] text-slate-500">
              {profesor.CorreoInstitucional && (
                <div className="flex items-center gap-1 truncate">
                  <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{profesor.CorreoInstitucional}</span>
                </div>
              )}
              {profesor.Numero_Personal && (
                <div className="flex items-center gap-1">
                  <Hash className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>No. Personal: {profesor.Numero_Personal}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
          <GraduationCap className="w-4 h-4 text-[#003882]" />
          <span>
            {count} {count === 1 ? 'estudiante' : 'estudiantes'}
          </span>
        </div>

        <button
          onClick={() => onVerEstudiantes(grupo)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#00873e] hover:bg-[#007033] active:scale-95 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
        >
          <Users className="w-3.5 h-3.5" />
          <span>Ver Alumnos</span>
        </button>
      </div>
    </div>
  );
};
