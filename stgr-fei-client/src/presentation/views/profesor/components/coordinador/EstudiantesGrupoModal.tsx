import React, { useState, useMemo } from 'react';
import { X, Search, GraduationCap, Mail, Hash } from 'lucide-react';
import type { GrupoCoordinador } from '@/domain/models/curso.types';

interface EstudiantesGrupoModalProps {
  grupo: GrupoCoordinador | null;
  onClose: () => void;
}

export const EstudiantesGrupoModal: React.FC<EstudiantesGrupoModalProps> = ({
  grupo,
  onClose,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const estudiantes = grupo?.estudiantes || [];

  const filteredEstudiantes = useMemo(() => {
    if (!searchTerm.trim()) return estudiantes;
    const term = searchTerm.toLowerCase().trim();
    return estudiantes.filter(
      (e) =>
        e.Matricula?.toLowerCase().includes(term) ||
        e.NombreCompleto?.toLowerCase().includes(term) ||
        e.CorreoInstitucional?.toLowerCase().includes(term)
    );
  }, [estudiantes, searchTerm]);

  if (!grupo) return null;

  const profesorNombre = grupo.profesor
    ? `${grupo.profesor.Nombre} ${grupo.profesor.ApellidoP} ${grupo.profesor.ApellidoM || ''}`.trim()
    : 'Sin profesor asignado';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 sm:p-7 text-slate-800 relative transition-all my-auto max-h-[90vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Cerrar modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-4 text-left border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-[#00873e] border border-emerald-200 text-xs font-bold">
              NRC {grupo.curso.NRC}
            </span>
            <span className="text-xs text-slate-500 font-semibold">
              {grupo.periodo?.Nomenclatura}
            </span>
          </div>

          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            NRC {grupo.curso.NRC} - {grupo.curso.Nombre} - Sección {grupo.curso.Seccion || 1}
          </h2>

          <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-x-4 gap-y-1">
            <span>
              <strong className="text-slate-700">Profesor Titular:</strong> {profesorNombre}
            </span>
            {grupo.carrera?.NombreCarrera && (
              <span>
                <strong className="text-slate-700">Carrera:</strong> {grupo.carrera.NombreCarrera}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por matrícula o nombre del alumno..."
              className="w-full pl-8.5 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00873e]/20 focus:border-[#00873e]"
            />
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-[#003882] text-xs font-bold shrink-0">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>
              {filteredEstudiantes.length} de {estudiantes.length}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto border border-slate-200 rounded-xl max-h-[50vh]">
          {filteredEstudiantes.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs">
              {estudiantes.length === 0
                ? 'No hay estudiantes inscritos en este grupo.'
                : 'No se encontraron estudiantes que coincidan con la búsqueda.'}
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider sticky top-0">
                <tr>
                  <th className="px-3.5 py-2.5">Matrícula</th>
                  <th className="px-3.5 py-2.5">Nombre Completo</th>
                  <th className="px-3.5 py-2.5">Correo Institucional</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEstudiantes.map((est) => (
                  <tr key={est.Matricula} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-3.5 py-2 font-mono font-bold text-[#00873e] whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Hash className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{est.Matricula}</span>
                      </div>
                    </td>
                    <td className="px-3.5 py-2 font-semibold text-slate-900">
                      {est.NombreCompleto}
                    </td>
                    <td className="px-3.5 py-2 text-slate-600">
                      {est.CorreoInstitucional ? (
                        <div className="flex items-center gap-1">
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{est.CorreoInstitucional}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400">N/A</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-semibold text-xs transition-all cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
