import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  UserCheck,
  GraduationCap,
  Globe,
  Plus,
  Search,
  Edit3,
  Trash2,
  Mail,
  Building2,
  BadgeCheck,
  RefreshCw,
  X,
  Shield,
} from 'lucide-react';
import {
  secretariaService,
  type SecretariaData,
  type GuardarSecretariaPayload,
} from '@/services/secretarias/secretariaService';
import {
  academicoService,
  ROLES_DIRECTIVOS_CATALOGO,
  type GuardarAcademicoPayload,
} from '@/services/academicos/academicoService';
import {
  participanteExternoService,
  type CrearParticipanteExternoPayload,
} from '@/services/participantesExternos/participanteExternoService';
import type { AcademicoData, ParticipanteExterno } from '@/domain/models/trabajo.types';
import { CARRERAS_OPCIONES } from '@/presentation/views/profesor/constants/trabajoCatalogos';
import { ConfirmDialog } from '@/presentation/components/ConfirmDialog';
import {
  SortableColumnHeader,
  type TableSortOrder,
} from '@/presentation/components/SortableColumnHeader';
import { useAuth } from '@/context/AuthContext';
import { canAccederModuloAdmin, resolveRoleName } from '@/utils/roleUtils';
import { QUERY_STALE_TIME } from '@/config/queryConfig';

type UsuariosTab = 'secretarias' | 'profesores' | 'externos';
type ProfesorSortField = 'numeroPersonal' | 'nombre' | 'rol';

const academicoCollator = new Intl.Collator('es-MX', {
  numeric: true,
  sensitivity: 'base',
});

const resolverNombreRolAcademico = (ac: AcademicoData) => {
  const rolNombre = ac.RolDirectivo?.Nombre_Rol || ac.Rol_Directivo?.Nombre_Rol;
  if (rolNombre) return rolNombre;
  return resolveRoleName({
    numeroPersonal: ac.Numero_Personal || '',
    nombre: ac.Nombre,
    correo: ac.CorreoInstitucional || '',
    rol: 'Profesor',
    Id_Rol: ac.Id_Rol ?? ac.RolDirectivo?.Id_Rol ?? ac.Rol_Directivo?.Id_Rol ?? null,
  });
};

export const UsuariosSubmodule: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<UsuariosTab>('secretarias');
  const [searchTerm, setSearchTerm] = useState('');
  const [noPersonalFilter, setNoPersonalFilter] = useState('');
  const [nombreProfFilter, setNombreProfFilter] = useState('');
  const [carreraFilter, setCarreraFilter] = useState<number | 'todas'>('todas');
  const [rolFilter, setRolFilter] = useState<string>('todos');
  const [profSortField, setProfSortField] = useState<ProfesorSortField | null>(null);
  const [profSortOrder, setProfSortOrder] = useState<TableSortOrder>('asc');

  const [isSecretariaModalOpen, setIsSecretariaModalOpen] = useState(false);
  const [secretariaToEdit, setSecretariaToEdit] = useState<SecretariaData | null>(null);
  const [secForm, setSecForm] = useState<GuardarSecretariaPayload>({
    Numero_Personal: '',
    Nombre: '',
    ApellidoP: '',
    ApellidoM: '',
    CorreoInstitucional: '',
    Contrasenia: '',
    Rol: 'Secretaria de Grupo',
  });

  const [isProfesorModalOpen, setIsProfesorModalOpen] = useState(false);
  const [profesorToEdit, setProfesorToEdit] = useState<AcademicoData | null>(null);
  const [profForm, setProfForm] = useState<GuardarAcademicoPayload>({
    Numero_Personal: '',
    Nombre: '',
    ApellidoP: '',
    ApellidoM: '',
    CorreoInstitucional: '',
    Contrasenia: '',
    Id_Carrera: 1,
    Id_Rol: null,
    Id_Titulo: 2,
  });

  const [isExternoModalOpen, setIsExternoModalOpen] = useState(false);
  const [externoToEdit, setExternoToEdit] = useState<ParticipanteExterno | null>(null);
  const [extForm, setExtForm] = useState<CrearParticipanteExternoPayload>({
    Nombre: '',
    ApellidoP: '',
    ApellidoM: '',
    CorreoElectronico: '',
    Institucion: '',
  });

  const [confirmDelete, setConfirmDelete] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const {
    data: secretarias = [],
    isLoading: isLoadingSecretarias,
    refetch: refetchSecretarias,
  } = useQuery({
    queryKey: ['admin-secretarias'],
    queryFn: () => secretariaService.getSecretarias(),
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const {
    data: academicos = [],
    isLoading: isLoadingAcademicos,
    refetch: refetchAcademicos,
  } = useQuery({
    queryKey: ['academicos'],
    queryFn: () => academicoService.getAcademicos(),
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const { data: titulos = [] } = useQuery({
    queryKey: ['academicos-titulos'],
    queryFn: () => academicoService.getTitulos(),
    staleTime: QUERY_STALE_TIME.STATIC_CATALOG,
  });

  const {
    data: externos = [],
    isLoading: isLoadingExternos,
    refetch: refetchExternos,
  } = useQuery({
    queryKey: ['participantes-externos'],
    queryFn: () => participanteExternoService.getParticipantesExternos(),
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  const saveSecretariaMutation = useMutation({
    mutationFn: async (payload: GuardarSecretariaPayload) => {
      if (secretariaToEdit) {
        return secretariaService.actualizarSecretaria(secretariaToEdit.Numero_Personal, payload);
      }
      return secretariaService.crearSecretaria(payload);
    },
    onSuccess: () => {
      toast.success(
        secretariaToEdit
          ? 'Secretaria actualizada correctamente'
          : 'Secretaria registrada correctamente'
      );
      queryClient.invalidateQueries({ queryKey: ['admin-secretarias'] });
      setIsSecretariaModalOpen(false);
      setSecretariaToEdit(null);
    },
    onError: (err: any) => {
      toast.error('Error al guardar secretaria', {
        description: err.response?.data?.detalle || err.message,
      });
    },
  });

  const deleteSecretariaMutation = useMutation({
    mutationFn: (id: string) => secretariaService.eliminarSecretaria(id),
    onSuccess: () => {
      toast.success('Secretaria eliminada del sistema');
      queryClient.invalidateQueries({ queryKey: ['admin-secretarias'] });
      setConfirmDelete((prev) => ({ ...prev, isOpen: false }));
    },
    onError: (err: any) => {
      toast.error('No se pudo eliminar la secretaria', {
        description: err.response?.data?.detalle || err.message,
      });
      setConfirmDelete((prev) => ({ ...prev, isOpen: false }));
    },
  });

  const saveProfesorMutation = useMutation({
    mutationFn: async (payload: GuardarAcademicoPayload) => {
      if (profesorToEdit && profesorToEdit.Numero_Personal !== undefined) {
        return academicoService.actualizarAcademico(profesorToEdit.Numero_Personal, payload);
      }
      return academicoService.crearAcademico(payload);
    },
    onSuccess: () => {
      toast.success(
        profesorToEdit
          ? 'Profesor actualizado correctamente'
          : 'Profesor registrado correctamente'
      );
      queryClient.invalidateQueries({ queryKey: ['academicos'] });
      setIsProfesorModalOpen(false);
      setProfesorToEdit(null);
    },
    onError: (err: any) => {
      toast.error('Error al guardar profesor', {
        description: err.response?.data?.detalle || err.message,
      });
    },
  });

  const deleteProfesorMutation = useMutation({
    mutationFn: (numeroPersonal: string | number) =>
      academicoService.eliminarAcademico(numeroPersonal),
    onSuccess: () => {
      toast.success('Profesor eliminado correctamente');
      queryClient.invalidateQueries({ queryKey: ['academicos'] });
      setConfirmDelete((prev) => ({ ...prev, isOpen: false }));
    },
    onError: (err: any) => {
      toast.error('Error al eliminar profesor', {
        description: err.response?.data?.detalle || err.message,
      });
      setConfirmDelete((prev) => ({ ...prev, isOpen: false }));
    },
  });

  const saveExternoMutation = useMutation({
    mutationFn: async (payload: CrearParticipanteExternoPayload) => {
      if (externoToEdit) {
        return participanteExternoService.actualizarParticipanteExterno(
          externoToEdit.Id_ParticipanteExt,
          payload
        );
      }
      return participanteExternoService.crearParticipanteExterno(payload);
    },
    onSuccess: () => {
      toast.success(
        externoToEdit
          ? 'Profesor externo actualizado correctamente'
          : 'Profesor externo registrado correctamente'
      );
      queryClient.invalidateQueries({ queryKey: ['participantes-externos'] });
      setIsExternoModalOpen(false);
      setExternoToEdit(null);
    },
    onError: (err: any) => {
      toast.error('Error al guardar profesor externo', {
        description: err.response?.data?.detalle || err.message,
      });
    },
  });

  const deleteExternoMutation = useMutation({
    mutationFn: (id: number) => participanteExternoService.eliminarParticipanteExterno(id),
    onSuccess: () => {
      toast.success('Profesor externo eliminado correctamente');
      queryClient.invalidateQueries({ queryKey: ['participantes-externos'] });
      setConfirmDelete((prev) => ({ ...prev, isOpen: false }));
    },
    onError: (err: any) => {
      toast.error('No fue posible eliminar al profesor externo', {
        description:
          err.response?.data?.detalle ||
          err.message ||
          'Verifique que no tenga trabajos recepcionales vinculados.',
      });
      setConfirmDelete((prev) => ({ ...prev, isOpen: false }));
    },
  });

  const filteredSecretarias = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return secretarias.filter((s) => {
      if (!term) return true;
      const full = `${s.Nombre} ${s.ApellidoP} ${s.ApellidoM}`.toLowerCase();
      return (
        full.includes(term) ||
        String(s.Numero_Personal || '').toLowerCase().includes(term) ||
        String(s.CorreoInstitucional || '').toLowerCase().includes(term) ||
        String(s.Rol || '').toLowerCase().includes(term)
      );
    });
  }, [secretarias, searchTerm]);

  const handleSortProfesor = (field: ProfesorSortField) => {
    if (profSortField === field) {
      setProfSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setProfSortField(field);
      setProfSortOrder('asc');
    }
  };

  const filteredAcademicos = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    const numTerm = noPersonalFilter.toLowerCase().trim();
    const nomTerm = nombreProfFilter.toLowerCase().trim();

    const filtrados = academicos.filter((ac) => {
      const cId = ac.Id_Carrera ?? ac.Carrera?.Id_Carrera;
      if (carreraFilter !== 'todas' && Number(cId) !== Number(carreraFilter)) {
        return false;
      }
      const rId = ac.Id_Rol ?? ac.RolDirectivo?.Id_Rol ?? ac.Rol_Directivo?.Id_Rol ?? 0;
      if (rolFilter !== 'todos') {
        if (rolFilter === 'profesor' && Number(rId) > 0) return false;
        if (rolFilter !== 'profesor' && Number(rId) !== Number(rolFilter)) return false;
      }

      const full = `${ac.Nombre} ${ac.ApellidoP} ${ac.ApellidoM || ''}`.toLowerCase();
      if (numTerm && !String(ac.Numero_Personal || '').toLowerCase().includes(numTerm)) {
        return false;
      }
      if (nomTerm && !full.includes(nomTerm)) {
        return false;
      }

      if (!term) return true;
      return (
        full.includes(term) ||
        String(ac.Numero_Personal || '').toLowerCase().includes(term) ||
        String(ac.CorreoInstitucional || '').toLowerCase().includes(term) ||
        String(ac.Carrera?.NombreCarrera || '').toLowerCase().includes(term)
      );
    });

    if (!profSortField) {
      return filtrados;
    }

    const factor = profSortOrder === 'asc' ? 1 : -1;
    return [...filtrados].sort((a, b) => {
      if (profSortField === 'numeroPersonal') {
        return (
          factor *
          academicoCollator.compare(
            String(a.Numero_Personal || ''),
            String(b.Numero_Personal || '')
          )
        );
      }
      if (profSortField === 'rol') {
        return (
          factor *
          academicoCollator.compare(
            resolverNombreRolAcademico(a),
            resolverNombreRolAcademico(b)
          )
        );
      }
      const nomA = `${a.Nombre} ${a.ApellidoP} ${a.ApellidoM || ''}`.trim();
      const nomB = `${b.Nombre} ${b.ApellidoP} ${b.ApellidoM || ''}`.trim();
      return factor * academicoCollator.compare(nomA, nomB);
    });
  }, [
    academicos,
    searchTerm,
    noPersonalFilter,
    nombreProfFilter,
    carreraFilter,
    rolFilter,
    profSortField,
    profSortOrder,
  ]);

  const filteredExternos = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return externos.filter((ext) => {
      if (!term) return true;
      const full = `${ext.Nombre} ${ext.ApellidoP} ${ext.ApellidoM || ''}`.toLowerCase();
      return (
        full.includes(term) ||
        String(ext.Institucion || '').toLowerCase().includes(term) ||
        String(ext.CorreoElectronico || '').toLowerCase().includes(term)
      );
    });
  }, [externos, searchTerm]);

  const handleOpenCrearSecretaria = () => {
    setSecretariaToEdit(null);
    setSecForm({
      Numero_Personal: '',
      Nombre: '',
      ApellidoP: '',
      ApellidoM: '',
      CorreoInstitucional: '',
      Contrasenia: '',
      Rol: 'Secretaria de Grupo',
    });
    setIsSecretariaModalOpen(true);
  };

  const handleOpenEditarSecretaria = (sec: SecretariaData) => {
    setSecretariaToEdit(sec);
    setSecForm({
      Numero_Personal: sec.Numero_Personal,
      Nombre: sec.Nombre,
      ApellidoP: sec.ApellidoP,
      ApellidoM: sec.ApellidoM || '',
      CorreoInstitucional: sec.CorreoInstitucional,
      Contrasenia: '',
      Rol: sec.Rol || 'Secretaria de Grupo',
    });
    setIsSecretariaModalOpen(true);
  };

  const handleOpenCrearProfesor = () => {
    setProfesorToEdit(null);
    setProfForm({
      Numero_Personal: '',
      Nombre: '',
      ApellidoP: '',
      ApellidoM: '',
      CorreoInstitucional: '',
      Contrasenia: '',
      Id_Carrera: 1,
      Id_Rol: null,
      Id_Titulo: 2,
    });
    setIsProfesorModalOpen(true);
  };

  const handleOpenEditarProfesor = (ac: AcademicoData) => {
    setProfesorToEdit(ac);
    setProfForm({
      Numero_Personal: String(ac.Numero_Personal || ''),
      Nombre: ac.Nombre || '',
      ApellidoP: ac.ApellidoP || '',
      ApellidoM: ac.ApellidoM || '',
      CorreoInstitucional: ac.CorreoInstitucional || '',
      Contrasenia: '',
      Id_Carrera: ac.Id_Carrera ?? ac.Carrera?.Id_Carrera ?? null,
      Id_Rol: ac.Id_Rol ?? ac.RolDirectivo?.Id_Rol ?? ac.Rol_Directivo?.Id_Rol ?? null,
      Id_Titulo: ac.Id_Titulo ?? ac.TituloEstudio?.Id_Titulo ?? ac.Titulo_Estudio?.Id_Titulo ?? 2,
    });
    setIsProfesorModalOpen(true);
  };

  const handleOpenCrearExterno = () => {
    setExternoToEdit(null);
    setExtForm({
      Nombre: '',
      ApellidoP: '',
      ApellidoM: '',
      CorreoElectronico: '',
      Institucion: '',
    });
    setIsExternoModalOpen(true);
  };

  const handleOpenEditarExterno = (ext: ParticipanteExterno) => {
    setExternoToEdit(ext);
    setExtForm({
      Nombre: ext.Nombre || '',
      ApellidoP: ext.ApellidoP || '',
      ApellidoM: ext.ApellidoM || '',
      CorreoElectronico: ext.CorreoElectronico || '',
      Institucion: ext.Institucion || '',
    });
    setIsExternoModalOpen(true);
  };

  const handleSubmitSecretaria = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !secForm.Numero_Personal.trim() ||
      !secForm.Nombre.trim() ||
      !secForm.ApellidoP.trim() ||
      !secForm.CorreoInstitucional.trim()
    ) {
      toast.error('Complete todos los campos obligatorios de la secretaria');
      return;
    }
    if (!secretariaToEdit && (!secForm.Contrasenia || secForm.Contrasenia.trim().length < 4)) {
      toast.error('Ingrese una contraseña de al menos 4 caracteres para la nueva secretaria');
      return;
    }
    saveSecretariaMutation.mutate(secForm);
  };

  const handleSubmitProfesor = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !profForm.Numero_Personal.trim() ||
      !profForm.Nombre.trim() ||
      !profForm.ApellidoP.trim() ||
      !profForm.ApellidoM.trim() ||
      !profForm.CorreoInstitucional.trim()
    ) {
      toast.error('Complete el Número de Personal, Nombre, Apellidos y Correo Institucional');
      return;
    }
    if (!profesorToEdit && (!profForm.Contrasenia || profForm.Contrasenia.trim().length < 4)) {
      toast.error('Debe asignar una contraseña inicial al nuevo profesor');
      return;
    }
    saveProfesorMutation.mutate(profForm);
  };

  const handleSubmitExterno = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extForm.Nombre.trim() || !extForm.ApellidoP.trim()) {
      toast.error('El nombre y el apellido paterno del profesor externo son obligatorios');
      return;
    }
    saveExternoMutation.mutate({
      Nombre: extForm.Nombre.trim(),
      ApellidoP: extForm.ApellidoP.trim(),
      ApellidoM: extForm.ApellidoM?.trim() || null,
      CorreoElectronico: extForm.CorreoElectronico?.trim() || null,
      Institucion: extForm.Institucion?.trim() || null,
    });
  };

  const getCarreraNombre = (ac: AcademicoData) => {
    if (ac.Carrera?.NombreCarrera) return ac.Carrera.NombreCarrera;
    const found = CARRERAS_OPCIONES.find((c) => c.id === Number(ac.Id_Carrera));
    return found ? found.nombre : 'Adscripción General FEI';
  };

  const getRolNombre = (ac: AcademicoData) => resolverNombreRolAcademico(ac);

  if (!canAccederModuloAdmin(user)) {
    return null;
  }

  const getTituloAbrev = (ac: AcademicoData) => {
    const abrev = ac.TituloEstudio?.Abreviatura || ac.Titulo_Estudio?.Abreviatura;
    if (abrev) return abrev;
    const found = titulos.find((t) => t.Id_Titulo === Number(ac.Id_Titulo));
    return found ? found.Abreviatura : '';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 p-3 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('secretarias');
              setSearchTerm('');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'secretarias'
                ? 'bg-[#003882] text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Secretarias</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                activeTab === 'secretarias'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {secretarias.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('profesores');
              setSearchTerm('');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'profesores'
                ? 'bg-[#00873e] text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Profesores FEI</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                activeTab === 'profesores'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {academicos.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('externos');
              setSearchTerm('');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'externos'
                ? 'bg-sky-700 text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>Profesores Externos</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                activeTab === 'externos'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {externos.length}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'secretarias') refetchSecretarias();
              if (activeTab === 'profesores') refetchAcademicos();
              if (activeTab === 'externos') refetchExternos();
            }}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            title="Actualizar lista"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {activeTab === 'secretarias' && (
            <button
              type="button"
              onClick={handleOpenCrearSecretaria}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#003882] hover:bg-blue-900 text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Secretaria</span>
            </button>
          )}

          {activeTab === 'profesores' && (
            <button
              type="button"
              onClick={handleOpenCrearProfesor}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00873e] hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Profesor</span>
            </button>
          )}

          {activeTab === 'externos' && (
            <button
              type="button"
              onClick={handleOpenCrearExterno}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Profesor Externo</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              activeTab === 'secretarias'
                ? 'Buscar secretaria por número de personal, nombre o correo...'
                : activeTab === 'profesores'
                ? 'Buscar profesor por número de personal, nombre, correo o licenciatura...'
                : 'Buscar profesor externo por nombre, institución o correo...'
            }
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003882]"
          />
        </div>

        {activeTab === 'profesores' && (
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={carreraFilter}
              onChange={(e) =>
                setCarreraFilter(e.target.value === 'todas' ? 'todas' : Number(e.target.value))
              }
              className="px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00873e]"
            >
              <option value="todas">Todas las licenciaturas</option>
              {CARRERAS_OPCIONES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>

            <select
              value={rolFilter}
              onChange={(e) => setRolFilter(e.target.value)}
              className="px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00873e]"
            >
              <option value="todos">Todos los cargos</option>
              <option value="profesor">Solo Profesores</option>
              <option value="1">Director de la Facultad</option>
              <option value="2">Secretario Académico</option>
              <option value="3">Jefe de Carrera</option>
              <option value="4">Coordinador Académico</option>
              <option value="5">Administrador</option>
            </select>
          </div>
        )}
      </div>

      {activeTab === 'secretarias' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/90 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">No. Personal</th>
                  <th className="py-3.5 px-4">Nombre Completo</th>
                  <th className="py-3.5 px-4">Correo Institucional</th>
                  <th className="py-3.5 px-4">Rol / Área</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 text-xs sm:text-sm">
                {isLoadingSecretarias ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Cargando secretarias registradas...
                    </td>
                  </tr>
                ) : filteredSecretarias.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400 italic">
                      No se encontraron secretarias registradas.
                    </td>
                  </tr>
                ) : (
                  filteredSecretarias.map((sec) => (
                    <tr
                      key={sec.Numero_Personal}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-[#003882]">
                        {sec.Numero_Personal}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {`${sec.Nombre} ${sec.ApellidoP} ${sec.ApellidoM || ''}`.trim()}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          {sec.CorreoInstitucional}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#003882] border border-blue-200">
                          <Shield className="w-3 h-3" />
                          {sec.Rol || 'Secretaria de Grupo'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditarSecretaria(sec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#003882] font-semibold text-xs transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                isOpen: true,
                                title: 'Eliminar Secretaria',
                                message: `¿Está seguro de que desea eliminar a la secretaria "${sec.Nombre} ${sec.ApellidoP}" (${sec.Numero_Personal})?`,
                                onConfirm: () =>
                                  deleteSecretariaMutation.mutate(sec.Numero_Personal),
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-xs transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'profesores' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/90 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
                  <SortableColumnHeader
                    label="No. Personal"
                    isActive={profSortField === 'numeroPersonal'}
                    sortOrder={profSortOrder}
                    onSort={() => handleSortProfesor('numeroPersonal')}
                    accentColorClass="text-[#00873e]"
                    title="Ordenar por número de personal"
                  />
                  <SortableColumnHeader
                    label="Grado y Nombre"
                    isActive={profSortField === 'nombre'}
                    sortOrder={profSortOrder}
                    onSort={() => handleSortProfesor('nombre')}
                    accentColorClass="text-[#00873e]"
                    title="Ordenar por nombre del profesor"
                  />
                  <th scope="col" className="py-3 px-4">Correo Institucional</th>
                  <th scope="col" className="py-3 px-4">Licenciatura Adscrita</th>
                  <SortableColumnHeader
                    label="Cargo / Rol"
                    isActive={profSortField === 'rol'}
                    sortOrder={profSortOrder}
                    onSort={() => handleSortProfesor('rol')}
                    accentColorClass="text-[#00873e]"
                    title="Ordenar por cargo o rol"
                  />
                  <th scope="col" className="py-3 px-4 text-right">Acciones</th>
                </tr>
                <tr className="bg-slate-50/90 border-b border-slate-200">
                  <th className="py-2 px-3 font-normal">
                    <input
                      type="text"
                      value={noPersonalFilter}
                      onChange={(e) => setNoPersonalFilter(e.target.value)}
                      placeholder="Filtrar no. personal..."
                      aria-label="Filtrar columna número de personal"
                      className="w-full min-w-[115px] px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 font-mono placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[#00873e]"
                    />
                  </th>
                  <th className="py-2 px-3 font-normal">
                    <input
                      type="text"
                      value={nombreProfFilter}
                      onChange={(e) => setNombreProfFilter(e.target.value)}
                      placeholder="Filtrar nombre..."
                      aria-label="Filtrar columna grado y nombre"
                      className="w-full min-w-[140px] px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00873e]"
                    />
                  </th>
                  <th colSpan={2} />
                  <th className="py-2 px-3 font-normal">
                    <select
                      value={rolFilter}
                      onChange={(e) => setRolFilter(e.target.value)}
                      aria-label="Filtrar columna cargo o rol"
                      className="w-full min-w-[145px] px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00873e]"
                    >
                      <option value="todos">Todos los cargos</option>
                      <option value="profesor">Solo Profesores</option>
                      <option value="1">Director de la Facultad</option>
                      <option value="2">Secretario Académico</option>
                      <option value="3">Jefe de Carrera</option>
                      <option value="4">Coordinador Académico</option>
                      <option value="5">Administrador</option>
                    </select>
                  </th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 text-xs sm:text-sm">
                {isLoadingAcademicos ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Cargando profesores registrados...
                    </td>
                  </tr>
                ) : filteredAcademicos.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400 italic">
                      No se encontraron profesores con los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  filteredAcademicos.map((ac) => {
                    const abrev = getTituloAbrev(ac);
                    const rolNom = getRolNombre(ac);
                    const esDirectivo =
                      Number(
                        ac.Id_Rol ?? ac.RolDirectivo?.Id_Rol ?? ac.Rol_Directivo?.Id_Rol ?? 0
                      ) > 0;

                    return (
                      <tr
                        key={String(ac.Numero_Personal)}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3.5 px-4 font-mono font-bold text-[#00873e]">
                          {ac.Numero_Personal}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          {abrev && (
                            <span className="text-slate-500 font-semibold mr-1">{abrev}</span>
                          )}
                          {`${ac.Nombre} ${ac.ApellidoP} ${ac.ApellidoM || ''}`.trim()}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-slate-400" />
                            {ac.CorreoInstitucional}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-medium">
                          {getCarreraNombre(ac)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                              esDirectivo
                                ? 'bg-amber-50 text-amber-900 border-amber-300'
                                : 'bg-emerald-50 text-[#00873e] border-emerald-200'
                            }`}
                          >
                            <BadgeCheck className="w-3.5 h-3.5" />
                            {rolNom}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditarProfesor(ac)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-[#00873e] font-semibold text-xs transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  isOpen: true,
                                  title: 'Eliminar Profesor',
                                  message: `¿Está seguro de que desea eliminar al profesor "${ac.Nombre} ${ac.ApellidoP}" (${ac.Numero_Personal})?`,
                                  onConfirm: () =>
                                    deleteProfesorMutation.mutate(String(ac.Numero_Personal)),
                                })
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
      )}

      {activeTab === 'externos' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/90 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">ID</th>
                  <th className="py-3.5 px-4">Nombre Completo</th>
                  <th className="py-3.5 px-4">Institución de Procedencia</th>
                  <th className="py-3.5 px-4">Correo Electrónico</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 text-xs sm:text-sm">
                {isLoadingExternos ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Cargando catálogo de profesores externos...
                    </td>
                  </tr>
                ) : filteredExternos.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400 italic">
                      No hay profesores externos registrados que coincidan con la búsqueda.
                    </td>
                  </tr>
                ) : (
                  filteredExternos.map((ext) => (
                    <tr
                      key={ext.Id_ParticipanteExt}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-sky-800">
                        EXT-{ext.Id_ParticipanteExt}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {`${ext.Nombre} ${ext.ApellidoP} ${ext.ApellidoM || ''}`.trim()}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-sky-700" />
                          {ext.Institucion || 'Sin institución especificada'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {ext.CorreoElectronico ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-slate-400" />
                            {ext.CorreoElectronico}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">No registrado</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditarExterno(ext)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-800 font-semibold text-xs transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                isOpen: true,
                                title: 'Eliminar Profesor Externo',
                                message: `¿Desea eliminar al profesor externo "${ext.Nombre} ${ext.ApellidoP}" de ${ext.Institucion || 'catálogo externo'}?`,
                                onConfirm: () =>
                                  deleteExternoMutation.mutate(ext.Id_ParticipanteExt),
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-xs transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isSecretariaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-[#003882] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UserCheck className="w-5 h-5" />
                <h3 className="text-base font-bold">
                  {secretariaToEdit ? 'Editar Secretaria' : 'Registrar Nueva Secretaria'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSecretariaModalOpen(false)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitSecretaria} className="p-6 space-y-4 text-left">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="secretaria-numero-personal-input"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Número de Personal *
                  </label>
                  <input
                    id="secretaria-numero-personal-input"
                    type="text"
                    value={secForm.Numero_Personal}
                    onChange={(e) =>
                      setSecForm((prev) => ({ ...prev, Numero_Personal: e.target.value }))
                    }
                    placeholder="Ej. SEC_0002"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Rol Administrativo *
                  </label>
                  <select
                    value={secForm.Rol}
                    onChange={(e) => setSecForm((prev) => ({ ...prev, Rol: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="Secretaria de Grupo">Secretaria de Grupo</option>
                    <option value="Secretaria Académica">
                      Secretaria Académica (Facultad)
                    </option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nombre(s) *</label>
                  <input
                    type="text"
                    value={secForm.Nombre}
                    onChange={(e) => setSecForm((prev) => ({ ...prev, Nombre: e.target.value }))}
                    placeholder="Nombre"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Apellido Paterno *
                  </label>
                  <input
                    type="text"
                    value={secForm.ApellidoP}
                    onChange={(e) =>
                      setSecForm((prev) => ({ ...prev, ApellidoP: e.target.value }))
                    }
                    placeholder="Apellido Paterno"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Apellido Materno *
                  </label>
                  <input
                    type="text"
                    value={secForm.ApellidoM}
                    onChange={(e) =>
                      setSecForm((prev) => ({ ...prev, ApellidoM: e.target.value }))
                    }
                    placeholder="Apellido Materno"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Correo Institucional *
                  </label>
                  <input
                    type="email"
                    value={secForm.CorreoInstitucional}
                    onChange={(e) =>
                      setSecForm((prev) => ({ ...prev, CorreoInstitucional: e.target.value }))
                    }
                    placeholder="usuario@uv.mx"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {secretariaToEdit ? 'Nueva Contraseña (opcional)' : 'Contraseña *'}
                  </label>
                  <input
                    type="password"
                    value={secForm.Contrasenia || ''}
                    onChange={(e) =>
                      setSecForm((prev) => ({ ...prev, Contrasenia: e.target.value }))
                    }
                    placeholder={secretariaToEdit ? 'Dejar vacío para mantener' : 'Contraseña'}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsSecretariaModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saveSecretariaMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-[#003882] hover:bg-blue-900 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {saveSecretariaMutation.isPending
                    ? 'Guardando...'
                    : secretariaToEdit
                    ? 'Guardar Cambios'
                    : 'Registrar Secretaria'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isProfesorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-[#00873e] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="w-5 h-5" />
                <h3 className="text-base font-bold">
                  {profesorToEdit ? 'Editar Profesor FEI' : 'Registrar Nuevo Profesor FEI'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsProfesorModalOpen(false)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitProfesor} className="p-6 space-y-4 text-left">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="profesor-numero-personal-input"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Número de Personal *
                  </label>
                  <input
                    id="profesor-numero-personal-input"
                    type="text"
                    value={profForm.Numero_Personal}
                    onChange={(e) =>
                      setProfForm((prev) => ({ ...prev, Numero_Personal: e.target.value }))
                    }
                    placeholder="Ej. 0017 o 24589"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Grado Académico / Título *
                  </label>
                  <select
                    value={profForm.Id_Titulo ?? 2}
                    onChange={(e) =>
                      setProfForm((prev) => ({ ...prev, Id_Titulo: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    {titulos.map((t) => (
                      <option key={t.Id_Titulo} value={t.Id_Titulo}>
                        {t.Abreviatura} - {t.NombreTitulo}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nombre(s) *</label>
                  <input
                    type="text"
                    value={profForm.Nombre}
                    onChange={(e) => setProfForm((prev) => ({ ...prev, Nombre: e.target.value }))}
                    placeholder="Nombre"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Apellido Paterno *
                  </label>
                  <input
                    type="text"
                    value={profForm.ApellidoP}
                    onChange={(e) =>
                      setProfForm((prev) => ({ ...prev, ApellidoP: e.target.value }))
                    }
                    placeholder="Apellido Paterno"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Apellido Materno *
                  </label>
                  <input
                    type="text"
                    value={profForm.ApellidoM}
                    onChange={(e) =>
                      setProfForm((prev) => ({ ...prev, ApellidoM: e.target.value }))
                    }
                    placeholder="Apellido Materno"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Correo Institucional *
                  </label>
                  <input
                    type="email"
                    value={profForm.CorreoInstitucional}
                    onChange={(e) =>
                      setProfForm((prev) => ({ ...prev, CorreoInstitucional: e.target.value }))
                    }
                    placeholder="profesor@uv.mx"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {profesorToEdit ? 'Nueva Contraseña (opcional)' : 'Contraseña *'}
                  </label>
                  <input
                    type="password"
                    value={profForm.Contrasenia || ''}
                    onChange={(e) =>
                      setProfForm((prev) => ({ ...prev, Contrasenia: e.target.value }))
                    }
                    placeholder={profesorToEdit ? 'Dejar vacío para mantener' : 'Contraseña'}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Licenciatura de Adscripción
                  </label>
                  <select
                    value={profForm.Id_Carrera ?? ''}
                    onChange={(e) =>
                      setProfForm((prev) => ({
                        ...prev,
                        Id_Carrera: e.target.value ? Number(e.target.value) : null,
                      }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="">General / Sin carrera específica</option>
                    {CARRERAS_OPCIONES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Cargo / Rol en el Sistema
                  </label>
                  <select
                    value={profForm.Id_Rol ?? 0}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setProfForm((prev) => ({ ...prev, Id_Rol: val > 0 ? val : null }));
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    {ROLES_DIRECTIVOS_CATALOGO.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsProfesorModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saveProfesorMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-[#00873e] hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {saveProfesorMutation.isPending
                    ? 'Guardando...'
                    : profesorToEdit
                    ? 'Guardar Cambios'
                    : 'Registrar Profesor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isExternoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-sky-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Globe className="w-5 h-5" />
                <h3 className="text-base font-bold">
                  {externoToEdit ? 'Editar Profesor Externo' : 'Registrar Nuevo Profesor Externo'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsExternoModalOpen(false)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitExterno} className="p-6 space-y-4 text-left">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nombre(s) *</label>
                  <input
                    type="text"
                    value={extForm.Nombre}
                    onChange={(e) => setExtForm((prev) => ({ ...prev, Nombre: e.target.value }))}
                    placeholder="Ej. Arturo"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Apellido Paterno *
                  </label>
                  <input
                    type="text"
                    value={extForm.ApellidoP}
                    onChange={(e) =>
                      setExtForm((prev) => ({ ...prev, ApellidoP: e.target.value }))
                    }
                    placeholder="Ej. Mendoza"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Apellido Materno
                  </label>
                  <input
                    type="text"
                    value={extForm.ApellidoM || ''}
                    onChange={(e) =>
                      setExtForm((prev) => ({ ...prev, ApellidoM: e.target.value }))
                    }
                    placeholder="Opcional"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Institución / Organización de Procedencia
                </label>
                <input
                  type="text"
                  value={extForm.Institucion || ''}
                  onChange={(e) =>
                    setExtForm((prev) => ({ ...prev, Institucion: e.target.value }))
                  }
                  placeholder="Ej. CINVESTAV, UNAM, Oracle México..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Correo Electrónico de Contacto
                </label>
                <input
                  type="email"
                  value={extForm.CorreoElectronico || ''}
                  onChange={(e) =>
                    setExtForm((prev) => ({ ...prev, CorreoElectronico: e.target.value }))
                  }
                  placeholder="asesor.externo@institucion.mx"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsExternoModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saveExternoMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {saveExternoMutation.isPending
                    ? 'Guardando...'
                    : externoToEdit
                    ? 'Guardar Cambios'
                    : 'Registrar Profesor Externo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        title={confirmDelete.title}
        message={confirmDelete.message}
        confirmText="Sí, eliminar"
        cancelText="Cancelar"
        variant="danger"
        onConfirm={confirmDelete.onConfirm}
        onCancel={() => setConfirmDelete((prev) => ({ ...prev, isOpen: false }))}
        isLoading={
          deleteSecretariaMutation.isPending ||
          deleteProfesorMutation.isPending ||
          deleteExternoMutation.isPending
        }
      />
    </div>
  );
};
