import React, { useState, Suspense, lazy } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  GraduationCap,
  BookOpen,
  FolderGit2,
  ArrowLeft,
  LogOut,
  Loader2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { canAccederModuloAdmin, resolveRoleName } from '@/utils/roleUtils';
import { LogoUV } from '@/presentation/components/LogoUV';

const UsuariosSubmodule = lazy(() =>
  import('./submodules/UsuariosSubmodule').then((m) => ({ default: m.UsuariosSubmodule }))
);
const EstudiantesSubmodule = lazy(() =>
  import('./submodules/EstudiantesSubmodule').then((m) => ({ default: m.EstudiantesSubmodule }))
);
const GruposClaseSubmodule = lazy(() =>
  import('./submodules/GruposClaseSubmodule').then((m) => ({ default: m.GruposClaseSubmodule }))
);
const HistorialTrabajosSubmodule = lazy(() =>
  import('./submodules/HistorialTrabajosSubmodule').then((m) => ({
    default: m.HistorialTrabajosSubmodule,
  }))
);

const SubmoduleFallback: React.FC = () => (
  <div className="bg-white rounded-2xl border border-slate-200 p-12 flex flex-col items-center justify-center gap-3">
    <Loader2 className="w-7 h-7 text-[#003882] animate-spin" />
    <span className="text-xs sm:text-sm font-medium text-slate-600">Cargando submódulo...</span>
  </div>
);

export type AdminSubmoduleKey = 'usuarios' | 'estudiantes' | 'grupos' | 'historial';

export const AdminLandingView: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeSubmodule, setActiveSubmodule] = useState<AdminSubmoduleKey>('usuarios');

  if (!canAccederModuloAdmin(user)) {
    return <Navigate to="/dashboard" replace />;
  }

  const navItems: Array<{
    key: AdminSubmoduleKey;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'usuarios',
      label: '1. Usuarios',
      subtitle: 'Secretarias, Profesores y Externos',
      icon: <Users className="w-4 h-4" />,
    },
    {
      key: 'estudiantes',
      label: '2. Estudiantes',
      subtitle: 'Registro y Gestión de Alumnos',
      icon: <GraduationCap className="w-4 h-4" />,
    },
    {
      key: 'grupos',
      label: '3. Grupos de Clase',
      subtitle: 'Grupos ER y Vinculación de Alumnos',
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      key: 'historial',
      label: '4. Historial de Trabajos',
      subtitle: 'Consulta por Curso, Periodo y Profesor',
      icon: <FolderGit2 className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-between selection:bg-[#003882] selection:text-white">
      <header className="w-full bg-[#003882] px-4 sm:px-8 py-2.5 sticky top-0 z-30 shadow-md">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-white px-3 py-1 rounded-xl shadow-xs flex items-center">
              <LogoUV size="sm" />
            </div>

            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-xl bg-white/10 border border-white/20 text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <span className="text-xs font-extrabold tracking-wide uppercase">
                Módulo Administrador
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#22a353] hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold border border-emerald-400/40 transition-all cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Vista Operativa</span>
            </button>

            <div className="hidden sm:flex flex-col text-right text-white">
              <span className="text-sm font-bold leading-tight">
                {user?.nombre || 'Administrador'}
              </span>
              <span className="text-xs text-blue-200 font-semibold">
                {resolveRoleName(user)}
              </span>
            </div>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 text-white text-xs sm:text-sm font-semibold border border-white/30 transition-all cursor-pointer shadow-xs"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 flex flex-col space-y-6">
        <div className="text-left space-y-1">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-100 text-[#003882] text-xs font-extrabold mb-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Panel Central de Administración SGTR-FEI</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold text-slate-900 tracking-tight">
            Administración General del Sistema
          </h1>
          <p className="text-xs sm:text-sm font-medium text-slate-500">
            Gestión integral (crear, editar y eliminar) de usuarios, estudiantes, grupos de clase e
            historial de trabajos recepcionales.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {navItems.map((item) => {
            const isActive = activeSubmodule === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveSubmodule(item.key)}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3.5 ${
                  isActive
                    ? 'bg-[#003882] text-white border-[#003882] shadow-md scale-[1.01]'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:bg-slate-50 shadow-2xs'
                }`}
              >
                <div
                  className={`p-2.5 rounded-xl shrink-0 ${
                    isActive
                      ? 'bg-white/15 text-white'
                      : 'bg-blue-50 text-[#003882]'
                  }`}
                >
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-extrabold leading-tight ${
                      isActive ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {item.label}
                  </p>
                  <p
                    className={`text-[11px] mt-1 leading-snug ${
                      isActive ? 'text-blue-100 font-medium' : 'text-slate-500'
                    }`}
                  >
                    {item.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="animate-fadeIn">
          <Suspense fallback={<SubmoduleFallback />}>
            {activeSubmodule === 'usuarios' && <UsuariosSubmodule />}
            {activeSubmodule === 'estudiantes' && <EstudiantesSubmodule />}
            {activeSubmodule === 'grupos' && <GruposClaseSubmodule />}
            {activeSubmodule === 'historial' && <HistorialTrabajosSubmodule />}
          </Suspense>
        </div>
      </main>

      <div className="w-full relative mt-6 select-none shrink-0">
        <div className="w-full h-4 sm:h-5 bg-[#003882]" />
        <div className="w-full h-1 sm:h-1.5 bg-white" />
        <div className="w-full h-10 sm:h-14 bg-[#22a353]" />
      </div>
    </div>
  );
};
