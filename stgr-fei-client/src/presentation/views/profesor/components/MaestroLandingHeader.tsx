import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import type { User } from '@/domain/models/auth.types';
import { canAccederModuloAdmin, resolveRoleName } from '@/utils/roleUtils';
import { LogoUV } from '@/presentation/components/LogoUV';

interface MaestroLandingHeaderProps {
  user: User | null;
  logout: () => void;
  isJefeCarreraUser: boolean;
  jefeCarreraNombre?: string | null;
  isCoordinadorUser?: boolean;
  coordinadorCarreraNombre?: string | null;
}

export const MaestroLandingHeader: React.FC<MaestroLandingHeaderProps> = ({
  user,
  logout,
  isJefeCarreraUser,
  jefeCarreraNombre,
  isCoordinadorUser = false,
  coordinadorCarreraNombre,
}) => {
  const navigate = useNavigate();

  const getRoleLabel = () => {
    if (isJefeCarreraUser && jefeCarreraNombre) {
      return `Jefe de Carrera • ${jefeCarreraNombre}`;
    }
    if (isCoordinadorUser && coordinadorCarreraNombre) {
      return `Coordinador Académico • ${coordinadorCarreraNombre}`;
    }
    return resolveRoleName(user);
  };

  return (
    <header className="w-full bg-[#22a353] px-4 sm:px-8 py-2 sticky top-0 z-30 shadow-md">
      <div className="max-w-[1600px] mx-auto flex items-center justify-between">
        <div className="bg-white px-3 py-1 rounded-xl shadow-xs flex items-center">
          <LogoUV size="sm" />
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          {canAccederModuloAdmin(user) && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#003882] hover:bg-blue-900 active:scale-95 text-white text-xs sm:text-sm font-bold border border-white/25 transition-all cursor-pointer shadow-xs"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Módulo Administrador</span>
            </button>
          )}

          <div className="hidden sm:flex flex-col text-right text-white">
            <span className="text-sm font-bold leading-tight">{user?.nombre || 'Docente'}</span>
            <span className="text-xs text-emerald-100 font-semibold">
              {getRoleLabel()}
            </span>
          </div>

          <button
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 text-white text-xs sm:text-sm font-semibold border border-white/30 transition-all cursor-pointer shadow-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </div>
    </header>
  );
};
