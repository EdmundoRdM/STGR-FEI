import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Users,
  Plus,
  Search,
  Edit3,
  Trash2,
  Mail,
  Sun,
  Moon,
  RefreshCw,
  X,
  GraduationCap,
} from 'lucide-react';
import {
  estudianteService,
  type GuardarEstudiantePayload,
} from '@/services/estudiantes/estudianteService';
import type { EstudianteData } from '@/domain/models/trabajo.types';
import { CARRERAS_OPCIONES } from '@/presentation/views/profesor/constants/trabajoCatalogos';
import { ConfirmDialog } from '@/presentation/components/ConfirmDialog';
import {
  SortableColumnHeader,
  type TableSortOrder,
} from '@/presentation/components/SortableColumnHeader';
import { useAuth } from '@/context/AuthContext';
import { canAccederModuloAdmin } from '@/utils/roleUtils';
import { compararMatriculasDescendente } from '@/utils/matriculaUtils';
import { QUERY_STALE_TIME } from '@/config/queryConfig';

type EstudianteSortField = 'matricula' | 'nombre' | 'licenciatura';

const estudianteTextCollator = new Intl.Collator('es-MX', {
  numeric: true,
  sensitivity: 'base',
});

const resolverCarreraNombreEstudiante = (est: EstudianteData) => {
  if (est.Carrera?.NombreCarrera) return est.Carrera.NombreCarrera;
  const found = CARRERAS_OPCIONES.find((c) => c.id === Number(est.Id_Carrera));
  return found ? found.nombre : 'Sin carrera asignada';
};

export const EstudiantesSubmodule: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [matriculaFilter, setMatriculaFilter] = useState('');
  const [nombreFilter, setNombreFilter] = useState('');
  const [carreraFilter, setCarreraFilter] = useState<number | 'todas'>('todas');
  const [turnoFilter, setTurnoFilter] = useState<'todos' | 'Matutino' | 'Vespertino'>('todos');
  const [sortField, setSortField] = useState<EstudianteSortField>('matricula');
  const [sortOrder, setSortOrder] = useState<TableSortOrder>('desc');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [estudianteToEdit, setEstudianteToEdit] = useState<EstudianteData | null>(null);
  const [form, setForm] = useState<GuardarEstudiantePayload>({
    Matricula: '',
    NombreCompleto: '',
    CorreoInstitucional: '',
    CorreoAlterno: '',
    Turno: 'Matutino',
    Id_Carrera: 1,
  });

  const [confirmDelete, setConfirmDelete] = useState<{
    isOpen: boolean;
    estudiante: EstudianteData | null;
  }>({
    isOpen: false,
    estudiante: null,
  });

  const {
    data: estudiantes = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['estudiantes'],
    queryFn: () => estudianteService.getEstudiantes(),
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: GuardarEstudiantePayload) => {
      if (estudianteToEdit) {
        return estudianteService.actualizarEstudiante(estudianteToEdit.Matricula, payload);
      }
      return estudianteService.crearEstudiante(payload);
    },
    onSuccess: () => {
      toast.success(
        estudianteToEdit
          ? 'Estudiante actualizado correctamente'
          : 'Estudiante registrado correctamente'
      );
      queryClient.invalidateQueries({ queryKey: ['estudiantes'] });
      setIsModalOpen(false);
      setEstudianteToEdit(null);
    },
    onError: (err: any) => {
      toast.error('Error al guardar estudiante', {
        description: err.response?.data?.detalle || err.message,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (matricula: string) => estudianteService.eliminarEstudiante(matricula),
    onSuccess: () => {
      toast.success('Estudiante eliminado del sistema');
      queryClient.invalidateQueries({ queryKey: ['estudiantes'] });
      setConfirmDelete({ isOpen: false, estudiante: null });
    },
    onError: (err: any) => {
      toast.error('Error al eliminar estudiante', {
        description: err.response?.data?.detalle || err.message,
      });
      setConfirmDelete({ isOpen: false, estudiante: null });
    },
  });

  const handleSort = (field: EstudianteSortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder(field === 'matricula' ? 'desc' : 'asc');
    }
  };

  const filteredEstudiantes = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    const matTerm = matriculaFilter.toLowerCase().trim();
    const nomTerm = nombreFilter.toLowerCase().trim();

    const filtrados = estudiantes.filter((est) => {
      const cId = est.Id_Carrera ?? est.Carrera?.Id_Carrera;
      if (carreraFilter !== 'todas' && Number(cId) !== Number(carreraFilter)) {
        return false;
      }
      if (turnoFilter !== 'todos' && (est.Turno || 'Matutino') !== turnoFilter) {
        return false;
      }
      if (matTerm && !String(est.Matricula || '').toLowerCase().includes(matTerm)) {
        return false;
      }
      if (nomTerm && !String(est.NombreCompleto || '').toLowerCase().includes(nomTerm)) {
        return false;
      }
      if (!term) return true;
      return (
        String(est.Matricula || '').toLowerCase().includes(term) ||
        String(est.NombreCompleto || '').toLowerCase().includes(term) ||
        String(est.CorreoInstitucional || '').toLowerCase().includes(term) ||
        String(est.CorreoAlterno || '').toLowerCase().includes(term)
      );
    });

    return [...filtrados].sort((a, b) => {
      if (sortField === 'matricula') {
        const cmpDesc = compararMatriculasDescendente(a.Matricula, b.Matricula);
        return sortOrder === 'desc' ? cmpDesc : -cmpDesc;
      }
      const factor = sortOrder === 'asc' ? 1 : -1;
      if (sortField === 'licenciatura') {
        return (
          factor *
          estudianteTextCollator.compare(
            resolverCarreraNombreEstudiante(a),
            resolverCarreraNombreEstudiante(b)
          )
        );
      }
      return factor * estudianteTextCollator.compare(a.NombreCompleto || '', b.NombreCompleto || '');
    });
  }, [
    estudiantes,
    searchTerm,
    matriculaFilter,
    nombreFilter,
    carreraFilter,
    turnoFilter,
    sortField,
    sortOrder,
  ]);

  const stats = useMemo(() => {
    const matutino = estudiantes.filter((e) => (e.Turno || 'Matutino') === 'Matutino').length;
    const vespertino = estudiantes.filter((e) => e.Turno === 'Vespertino').length;
    return {
      total: estudiantes.length,
      matutino,
      vespertino,
    };
  }, [estudiantes]);

  const handleOpenCrear = () => {
    setEstudianteToEdit(null);
    setForm({
      Matricula: '',
      NombreCompleto: '',
      CorreoInstitucional: '',
      CorreoAlterno: '',
      Turno: 'Matutino',
      Id_Carrera: 1,
    });
    setIsModalOpen(true);
  };

  const handleOpenEditar = (est: EstudianteData) => {
    setEstudianteToEdit(est);
    setForm({
      Matricula: est.Matricula,
      NombreCompleto: est.NombreCompleto || '',
      CorreoInstitucional: est.CorreoInstitucional || '',
      CorreoAlterno: est.CorreoAlterno || '',
      Turno: est.Turno || 'Matutino',
      Id_Carrera: Number(est.Id_Carrera ?? est.Carrera?.Id_Carrera ?? 1),
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !form.Matricula.trim() ||
      !form.NombreCompleto.trim() ||
      !form.CorreoInstitucional.trim()
    ) {
      toast.error('La matrícula, nombre completo y correo institucional son obligatorios');
      return;
    }
    saveMutation.mutate({
      Matricula: form.Matricula.trim(),
      NombreCompleto: form.NombreCompleto.trim(),
      CorreoInstitucional: form.CorreoInstitucional.trim(),
      CorreoAlterno: form.CorreoAlterno?.trim() || null,
      Turno: form.Turno,
      Id_Carrera: Number(form.Id_Carrera),
    });
  };

  const getCarreraNombre = (est: EstudianteData) => resolverCarreraNombreEstudiante(est);

  if (!canAccederModuloAdmin(user)) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Estudiantes
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-0.5">{stats.total}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#003882] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Turno Matutino
            </p>
            <p className="text-2xl font-extrabold text-amber-700 mt-0.5">{stats.matutino}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Sun className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Turno Vespertino
            </p>
            <p className="text-2xl font-extrabold text-indigo-800 mt-0.5">{stats.vespertino}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
            <Moon className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar alumno por matrícula (ej. zs21010001), nombre o correo..."
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003882]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={carreraFilter}
            onChange={(e) =>
              setCarreraFilter(e.target.value === 'todas' ? 'todas' : Number(e.target.value))
            }
            className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-700"
          >
            <option value="todas">Todas las licenciaturas</option>
            {CARRERAS_OPCIONES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>

          <select
            value={turnoFilter}
            onChange={(e) => setTurnoFilter(e.target.value as any)}
            className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-700"
          >
            <option value="todos">Todos los turnos</option>
            <option value="Matutino">Matutino</option>
            <option value="Vespertino">Vespertino</option>
          </select>

          <button
            type="button"
            onClick={() => refetch()}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            title="Actualizar lista"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleOpenCrear}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00873e] hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Estudiante</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100/90 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
                <SortableColumnHeader
                  label="Matrícula"
                  isActive={sortField === 'matricula'}
                  sortOrder={sortOrder}
                  onSort={() => handleSort('matricula')}
                  title="Ordenar por matrícula"
                />
                <SortableColumnHeader
                  label="Nombre Completo"
                  isActive={sortField === 'nombre'}
                  sortOrder={sortOrder}
                  onSort={() => handleSort('nombre')}
                  title="Ordenar por nombre completo"
                />
                <SortableColumnHeader
                  label="Licenciatura"
                  isActive={sortField === 'licenciatura'}
                  sortOrder={sortOrder}
                  onSort={() => handleSort('licenciatura')}
                  title="Ordenar por licenciatura"
                />
                <th scope="col" className="py-3 px-4">Correos de Contacto</th>
                <th scope="col" className="py-3 px-4">Turno</th>
                <th scope="col" className="py-3 px-4 text-right">Acciones</th>
              </tr>
              <tr className="bg-slate-50/90 border-b border-slate-200">
                <th className="py-2 px-3 font-normal">
                  <input
                    type="text"
                    value={matriculaFilter}
                    onChange={(e) => setMatriculaFilter(e.target.value)}
                    placeholder="Filtrar matrícula..."
                    aria-label="Filtrar columna matrícula"
                    className="w-full min-w-[115px] px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 font-mono placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[#003882]"
                  />
                </th>
                <th className="py-2 px-3 font-normal">
                  <input
                    type="text"
                    value={nombreFilter}
                    onChange={(e) => setNombreFilter(e.target.value)}
                    placeholder="Filtrar nombre..."
                    aria-label="Filtrar columna nombre completo"
                    className="w-full min-w-[140px] px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003882]"
                  />
                </th>
                <th className="py-2 px-3 font-normal">
                  <select
                    value={carreraFilter}
                    onChange={(e) =>
                      setCarreraFilter(
                        e.target.value === 'todas' ? 'todas' : Number(e.target.value)
                      )
                    }
                    aria-label="Filtrar columna licenciatura"
                    className="w-full min-w-[145px] px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#003882]"
                  >
                    <option value="todas">Todas</option>
                    {CARRERAS_OPCIONES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </th>
                <th colSpan={3} />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 text-xs sm:text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Cargando padrón de estudiantes...
                  </td>
                </tr>
              ) : filteredEstudiantes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400 italic">
                    No se encontraron estudiantes con los criterios seleccionados.
                  </td>
                </tr>
              ) : (
                filteredEstudiantes.map((est) => {
                  const esVespertino = est.Turno === 'Vespertino';
                  return (
                    <tr key={est.Matricula} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#003882]">
                        {est.Matricula}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {est.NombreCompleto}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 font-medium">
                        {getCarreraNombre(est)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          <p className="text-xs text-slate-700 flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{est.CorreoInstitucional}</span>
                          </p>
                          {est.CorreoAlterno && (
                            <p className="text-[11px] text-slate-500 pl-5">
                              Alt: {est.CorreoAlterno}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                            esVespertino
                              ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {esVespertino ? (
                            <Moon className="w-3 h-3" />
                          ) : (
                            <Sun className="w-3 h-3" />
                          )}
                          {est.Turno || 'Matutino'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditar(est)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#003882] font-semibold text-xs transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({ isOpen: true, estudiante: est })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-xs transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-[#00873e] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="w-5 h-5" />
                <h3 className="text-base font-bold">
                  {estudianteToEdit ? 'Editar Estudiante' : 'Registrar Nuevo Estudiante'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-left">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="estudiante-matricula-input"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Matrícula *
                  </label>
                  <input
                    id="estudiante-matricula-input"
                    type="text"
                    value={form.Matricula}
                    onChange={(e) => {
                      const mat = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        Matricula: mat,
                        CorreoInstitucional:
                          !estudianteToEdit &&
                          (!prev.CorreoInstitucional ||
                            prev.CorreoInstitucional.endsWith('@estudiantes.uv.mx'))
                            ? `${mat.trim()}@estudiantes.uv.mx`
                            : prev.CorreoInstitucional,
                      }));
                    }}
                    placeholder="Ej. zs21010099"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Turno Escolar *
                  </label>
                  <select
                    value={form.Turno}
                    onChange={(e) => setForm((prev) => ({ ...prev, Turno: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="Matutino">Matutino</option>
                    <option value="Vespertino">Vespertino</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  value={form.NombreCompleto}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, NombreCompleto: e.target.value }))
                  }
                  placeholder="Nombre(s) y Apellidos del estudiante"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Licenciatura *
                </label>
                <select
                  value={form.Id_Carrera}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, Id_Carrera: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  {CARRERAS_OPCIONES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Correo Institucional *
                  </label>
                  <input
                    type="email"
                    value={form.CorreoInstitucional}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, CorreoInstitucional: e.target.value }))
                    }
                    placeholder="zs21000000@estudiantes.uv.mx"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Correo Alterno (opcional)
                  </label>
                  <input
                    type="email"
                    value={form.CorreoAlterno || ''}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, CorreoAlterno: e.target.value }))
                    }
                    placeholder="correo.personal@gmail.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-[#00873e] hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {saveMutation.isPending
                    ? 'Guardando...'
                    : estudianteToEdit
                    ? 'Guardar Cambios'
                    : 'Registrar Estudiante'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        title="Eliminar Estudiante"
        message={`¿Está seguro de que desea eliminar al estudiante "${confirmDelete.estudiante?.NombreCompleto}" (${confirmDelete.estudiante?.Matricula})?`}
        confirmText="Sí, eliminar"
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => {
          if (confirmDelete.estudiante) {
            deleteMutation.mutate(confirmDelete.estudiante.Matricula);
          }
        }}
        onCancel={() => setConfirmDelete({ isOpen: false, estudiante: null })}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
