import React from 'react';
import { BookOpen, GraduationCap, UserCheck, Calendar } from 'lucide-react';

interface CoordinadorGruposStatsProps {
  totalGrupos: number;
  totalEstudiantes: number;
  totalProfesores: number;
  carreraNombre: string;
  periodoNomenclatura: string;
}

export const CoordinadorGruposStats: React.FC<CoordinadorGruposStatsProps> = ({
  totalGrupos,
  totalEstudiantes,
  totalProfesores,
  carreraNombre,
  periodoNomenclatura,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white rounded-2xl p-4.5 border border-slate-200 shadow-xs flex items-center gap-4 transition-all hover:shadow-md">
        <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-[#00873e] flex items-center justify-center shrink-0">
          <BookOpen className="w-6 h-6" />
        </div>
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
            Grupos de ER
          </span>
          <span className="text-2xl font-extrabold text-slate-900 leading-tight">
            {totalGrupos}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4.5 border border-slate-200 shadow-xs flex items-center gap-4 transition-all hover:shadow-md">
        <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 text-[#003882] flex items-center justify-center shrink-0">
          <GraduationCap className="w-6 h-6" />
        </div>
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
            Estudiantes Inscritos
          </span>
          <span className="text-2xl font-extrabold text-slate-900 leading-tight">
            {totalEstudiantes}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4.5 border border-slate-200 shadow-xs flex items-center gap-4 transition-all hover:shadow-md">
        <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
          <UserCheck className="w-6 h-6" />
        </div>
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
            Profesores Titulares
          </span>
          <span className="text-2xl font-extrabold text-slate-900 leading-tight">
            {totalProfesores}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4.5 border border-slate-200 shadow-xs flex items-center gap-4 transition-all hover:shadow-md">
        <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center shrink-0">
          <Calendar className="w-6 h-6" />
        </div>
        <div className="min-w-0">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
            {periodoNomenclatura}
          </span>
          <span className="text-xs font-bold text-slate-900 truncate block mt-0.5" title={carreraNombre}>
            {carreraNombre}
          </span>
        </div>
      </div>
    </div>
  );
};
