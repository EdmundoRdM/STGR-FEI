import React, { useRef } from 'react';
import {
  Filter,
  Calendar,
  BookOpen,
  GraduationCap,
  UserCheck,
  FileText,
  RotateCcw,
  Lock,
} from 'lucide-react';
import { SearchableSelect } from '@/presentation/components/SearchableSelect';
import type {
  GrupoHistorialOpcion,
  HistorialOpcionesResponse,
  RangoFechaModo,
} from '@/domain/models/historial.types';

interface HistorialFiltersSidebarProps {
  opcionesFiltros?: HistorialOpcionesResponse;
  gruposDisponibles: GrupoHistorialOpcion[];
  carreraRestringidaId: number | null;
  carreraRestringidaNombre: string | null;
  rangoFechaModo: RangoFechaModo;
  onRangoFechaModoChange: (modo: RangoFechaModo) => void;
  anioInicioInput: string;
  anioFinInput: string;
  anioError: string | null;
  onAnioInicioChange: (val: string) => void;
  onAnioFinChange: (val: string) => void;
  onValidarAniosBlur: () => void;
  selectedPeriodos: number[];
  onTogglePeriodo: (idPeriodo: number) => void;
  soloOtrosPeriodos: boolean;
  onToggleSoloOtrosPeriodos: (checked: boolean) => void;
  selectedGrupoId: number | 'todos';
  onGrupoChange: (idCurso: number | 'todos') => void;
  selectedProfesor: string;
  onProfesorChange: (numeroPersonal?: string | number) => void;
  selectedRolParticipacion: number | 'todos';
  onRolParticipacionChange: (idRol: number | 'todos') => void;
  selectedCarreras: number[];
  onToggleCarrera: (idCarrera: number) => void;
  selectedModalidades: string[];
  onToggleModalidad: (modalidad: string) => void;
  activeFiltersCount: number;
  onAplicarBusqueda: () => boolean;
  onLimpiarFiltros: () => void;
}

const OPCIONES_FECHAS: Array<{ value: RangoFechaModo; label: string }> = [
  { value: 'todos', label: 'Todas las fechas' },
  { value: '6', label: 'Últimos 6 meses' },
  { value: '12', label: 'Últimos 12 meses' },
  { value: '24', label: 'Últimos 24 meses' },
  { value: 'anios', label: 'Periodo específico' },
];

export const HistorialFiltersSidebar: React.FC<HistorialFiltersSidebarProps> = ({
  opcionesFiltros,
  gruposDisponibles,
  carreraRestringidaId,
  carreraRestringidaNombre,
  rangoFechaModo,
  onRangoFechaModoChange,
  anioInicioInput,
  anioFinInput,
  anioError,
  onAnioInicioChange,
  onAnioFinChange,
  onValidarAniosBlur,
  selectedPeriodos,
  onTogglePeriodo,
  soloOtrosPeriodos,
  onToggleSoloOtrosPeriodos,
  selectedGrupoId,
  onGrupoChange,
  selectedProfesor,
  onProfesorChange,
  selectedRolParticipacion,
  onRolParticipacionChange,
  selectedCarreras,
  onToggleCarrera,
  selectedModalidades,
  onToggleModalidad,
  activeFiltersCount,
  onAplicarBusqueda,
  onLimpiarFiltros,
}) => {
  const anioInicioRef = useRef<HTMLInputElement>(null);

  const profesorSelectOptions = (opcionesFiltros?.profesores || []).map((prof) => ({
    value: prof.Numero_Personal,
    label: prof.NombreCompleto,
    sublabel: `No. personal: ${prof.Numero_Personal}`,
  }));

  const getDefaultGrupoLabel = () => {
    if (opcionesFiltros?.alcanceRol.soloGruposPropios) {
      return `Todos mis grupos (${gruposDisponibles.length})`;
    }
    if (carreraRestringidaId) {
      return `Todos los grupos de la carrera (${gruposDisponibles.length})`;
    }
    return `Todos los grupos (${gruposDisponibles.length})`;
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const ok = onAplicarBusqueda();
    if (!ok && anioInicioRef.current) {
      anioInicioRef.current.focus();
    }
  };

  const periodos = opcionesFiltros?.periodos || [];
  const carreras = opcionesFiltros?.carreras || [];
  const modalidades = opcionesFiltros?.modalidades || [];
  const rolesParticipacion = opcionesFiltros?.rolesParticipacion || [];
  const mostrarFiltroProfesor = Boolean(
    opcionesFiltros && opcionesFiltros.alcanceRol.alcanceTipo !== 'PROFESOR'
  );

  return (
    <aside
      aria-label="Filtros laterales del historial"
      className="w-full bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden"
    >
      <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-[#003882] shrink-0" aria-hidden="true" />
          <h2
            id="historial-filtros-heading"
            className="text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wider"
          >
            Filtros de consulta
          </h2>
          {activeFiltersCount > 0 && (
            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-100 text-[#003882]">
              {activeFiltersCount}
            </span>
          )}
        </div>

        {activeFiltersCount > 0 && (
          <button
            type="button"
            onClick={onLimpiarFiltros}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#003882] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Limpiar</span>
          </button>
        )}
      </div>

      <div role="search" aria-labelledby="historial-filtros-heading">
        <form
          action="/historial"
          method="GET"
          onSubmit={handleSubmit}
          noValidate
          className="p-4 space-y-5 divide-y divide-slate-200/75"
        >
          <fieldset className="space-y-2.5">
            <legend className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 uppercase tracking-wide mb-2">
              <Calendar className="w-3.5 h-3.5 text-[#003882]" aria-hidden="true" />
              <span>Fechas</span>
            </legend>

            <div className="space-y-1.5">
              {OPCIONES_FECHAS.map((op) => {
                const inputId = `historial-fecha-${op.value}`;
                return (
                  <div key={op.value} className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      id={inputId}
                      name="rangoFechaModo"
                      value={op.value}
                      checked={rangoFechaModo === op.value}
                      onChange={() => onRangoFechaModoChange(op.value)}
                      className="w-4 h-4 accent-[#003882] cursor-pointer"
                    />
                    <label
                      htmlFor={inputId}
                      className="text-xs sm:text-sm text-slate-700 font-medium cursor-pointer select-none"
                    >
                      {op.label}
                    </label>
                  </div>
                );
              })}
            </div>

            {rangoFechaModo === 'anios' && (
              <div className="pt-2 space-y-2">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="historial-anio-inicio"
                      className="text-[11px] font-bold text-slate-600"
                    >
                      Año de inicio (AAAA)
                    </label>
                    <input
                      ref={anioInicioRef}
                      type="text"
                      id="historial-anio-inicio"
                      name="anioInicio"
                      inputMode="numeric"
                      pattern="\d{4}"
                      maxLength={4}
                      placeholder="2024"
                      autoComplete="off"
                      spellCheck={false}
                      value={anioInicioInput}
                      onChange={(e) => onAnioInicioChange(e.target.value)}
                      onBlur={onValidarAniosBlur}
                      aria-invalid={Boolean(anioError)}
                      aria-describedby={anioError ? 'historial-anio-error' : undefined}
                      className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                        anioError
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-400/20'
                          : 'border-slate-300 focus:border-[#003882] focus:ring-[#003882]/15'
                      }`}
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="historial-anio-fin"
                      className="text-[11px] font-bold text-slate-600"
                    >
                      Año de fin (AAAA)
                    </label>
                    <input
                      type="text"
                      id="historial-anio-fin"
                      name="anioFin"
                      inputMode="numeric"
                      pattern="\d{4}"
                      maxLength={4}
                      placeholder="2026"
                      autoComplete="off"
                      spellCheck={false}
                      value={anioFinInput}
                      onChange={(e) => onAnioFinChange(e.target.value)}
                      onBlur={onValidarAniosBlur}
                      aria-invalid={Boolean(anioError)}
                      aria-describedby={anioError ? 'historial-anio-error' : undefined}
                      className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                        anioError
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-400/20'
                          : 'border-slate-300 focus:border-[#003882] focus:ring-[#003882]/15'
                      }`}
                    />
                  </div>
                </div>

                {anioError && (
                  <p
                    id="historial-anio-error"
                    role="alert"
                    className="text-[11px] font-semibold text-red-600"
                  >
                    {anioError}
                  </p>
                )}
              </div>
            )}
          </fieldset>

          <fieldset className="pt-4 space-y-2.5">
            <legend className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 uppercase tracking-wide mb-2">
              <Calendar className="w-3.5 h-3.5 text-[#00873e]" aria-hidden="true" />
              <span>Periodos escolares</span>
            </legend>

            <div className="flex items-center gap-2.5 pb-1.5 border-b border-slate-100">
              <input
                type="checkbox"
                id="historial-solo-otros-periodos"
                name="soloOtrosPeriodos"
                checked={soloOtrosPeriodos}
                onChange={(e) => onToggleSoloOtrosPeriodos(e.target.checked)}
                className="w-4 h-4 rounded accent-[#00873e] cursor-pointer"
              />
              <label
                htmlFor="historial-solo-otros-periodos"
                className="text-xs font-semibold text-slate-700 cursor-pointer select-none"
              >
                Solo otros periodos escolares
              </label>
            </div>

            {periodos.length > 0 ? (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {periodos.map((periodo) => {
                  const inputId = `historial-periodo-${periodo.Id_Periodo}`;
                  const isChecked = selectedPeriodos.includes(periodo.Id_Periodo);
                  return (
                    <div key={periodo.Id_Periodo} className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        id={inputId}
                        name="periodos"
                        value={periodo.Id_Periodo}
                        checked={isChecked}
                        onChange={() => onTogglePeriodo(periodo.Id_Periodo)}
                        className="w-4 h-4 rounded accent-[#003882] cursor-pointer shrink-0"
                      />
                      <label
                        htmlFor={inputId}
                        className="text-xs sm:text-sm text-slate-700 font-medium cursor-pointer select-none flex items-center gap-1.5 flex-wrap"
                      >
                        <span>{periodo.Nomenclatura}</span>
                        {periodo.esActual && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-[#00873e] text-[10px] font-bold">
                            Actual
                          </span>
                        )}
                      </label>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">Sin periodos registrados</p>
            )}
          </fieldset>

          <div className="pt-4 space-y-2">
            <label
              htmlFor="historial-grupo-select"
              className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 uppercase tracking-wide"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#00873e]" aria-hidden="true" />
              <span>Grupo / Curso ER</span>
            </label>
            <select
              id="historial-grupo-select"
              name="grupo"
              value={selectedGrupoId}
              onChange={(e) =>
                onGrupoChange(e.target.value === 'todos' ? 'todos' : Number(e.target.value))
              }
              className="w-full rounded-lg border border-slate-300 hover:border-slate-400 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:border-[#003882] focus:ring-[#003882]/15 cursor-pointer"
            >
              <option value="todos">{getDefaultGrupoLabel()}</option>
              {gruposDisponibles.map((grupo) => (
                <option key={grupo.Id_Curso} value={grupo.Id_Curso}>
                  {`NRC ${grupo.NRC} - Sec. ${grupo.Seccion}${
                    grupo.PeriodoNomenclatura ? ` (${grupo.PeriodoNomenclatura})` : ''
                  }`}
                </option>
              ))}
            </select>
          </div>

          {mostrarFiltroProfesor && (
            <div className="pt-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                <UserCheck className="w-3.5 h-3.5 text-[#003882]" aria-hidden="true" />
                <span>Profesor</span>
              </div>

              <SearchableSelect
                options={profesorSelectOptions}
                value={selectedProfesor || undefined}
                onChange={onProfesorChange}
                placeholder="Todos los profesores"
              />

              {selectedProfesor !== '' && rolesParticipacion.length > 0 && (
                <div className="space-y-1 pt-1">
                  <label
                    htmlFor="historial-rol-participacion"
                    className="block text-[11px] font-bold text-slate-600"
                  >
                    Rol de participación
                  </label>
                  <select
                    id="historial-rol-participacion"
                    name="rolParticipacion"
                    value={selectedRolParticipacion}
                    onChange={(e) =>
                      onRolParticipacionChange(
                        e.target.value === 'todos' ? 'todos' : Number(e.target.value)
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:border-[#003882] focus:ring-[#003882]/15 cursor-pointer"
                  >
                    <option value="todos">Cualquier rol de participación</option>
                    {rolesParticipacion.map((rol) => (
                      <option key={rol.Id_rol} value={rol.Id_rol}>
                        {rol.NombreRol}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <fieldset className="pt-4 space-y-2.5">
            <legend className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 uppercase tracking-wide mb-2">
              <GraduationCap className="w-3.5 h-3.5 text-[#003882]" aria-hidden="true" />
              <span>Programa educativo</span>
            </legend>

            {carreraRestringidaId ? (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">
                <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span>{carreraRestringidaNombre || 'Licenciatura asignada'}</span>
              </div>
            ) : carreras.length > 0 ? (
              <div className="space-y-1.5">
                {carreras.map((carrera) => {
                  const inputId = `historial-carrera-${carrera.Id_Carrera}`;
                  const isChecked = selectedCarreras.includes(carrera.Id_Carrera);
                  return (
                    <div key={carrera.Id_Carrera} className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        id={inputId}
                        name="carreras"
                        value={carrera.Id_Carrera}
                        checked={isChecked}
                        onChange={() => onToggleCarrera(carrera.Id_Carrera)}
                        className="w-4 h-4 mt-0.5 rounded accent-[#003882] cursor-pointer shrink-0"
                      />
                      <label
                        htmlFor={inputId}
                        className="text-xs sm:text-sm text-slate-700 font-medium cursor-pointer select-none leading-snug"
                      >
                        {carrera.NombreCarrera}
                      </label>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">Sin programas disponibles</p>
            )}
          </fieldset>

          <fieldset className="pt-4 space-y-2.5">
            <legend className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 uppercase tracking-wide mb-2">
              <FileText className="w-3.5 h-3.5 text-[#00873e]" aria-hidden="true" />
              <span>Modalidad</span>
            </legend>

            <div className="space-y-1.5">
              {modalidades.map((modalidad) => {
                const slug = modalidad.toLowerCase().replace(/\s+/g, '-');
                const inputId = `historial-modalidad-${slug}`;
                const isChecked = selectedModalidades.includes(modalidad);
                return (
                  <div key={modalidad} className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      id={inputId}
                      name="modalidades"
                      value={modalidad}
                      checked={isChecked}
                      onChange={() => onToggleModalidad(modalidad)}
                      className="w-4 h-4 rounded accent-[#003882] cursor-pointer shrink-0"
                    />
                    <label
                      htmlFor={inputId}
                      className="text-xs sm:text-sm text-slate-700 font-medium cursor-pointer select-none"
                    >
                      {modalidad}
                    </label>
                  </div>
                );
              })}
            </div>
          </fieldset>

          <div className="pt-4 flex flex-col gap-2">
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-[#003882] hover:bg-[#002b66] active:scale-[0.99] text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
            >
              Actualizar búsqueda
            </button>

            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={onLimpiarFiltros}
                className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                Restablecer filtros
              </button>
            )}
          </div>
        </form>
      </div>
    </aside>
  );
};
