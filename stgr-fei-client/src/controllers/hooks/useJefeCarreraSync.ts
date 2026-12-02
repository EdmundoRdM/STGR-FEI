import { useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { User } from '@/domain/models/auth.types';
import { getUserCarreraId } from '@/utils/roleUtils';
import { academicoService } from '@/services/academicos/academicoService';
import { authService } from '@/services/auth/authService';
import { CARRERAS_OPCIONES } from '@/presentation/views/profesor/constants/trabajoCatalogos';
import { QUERY_STALE_TIME } from '@/config/queryConfig';

interface UseJefeCarreraSyncProps {
  user: User | null;
  isJefeCarreraUser: boolean;
}

export const useJefeCarreraSync = ({ user, isJefeCarreraUser }: UseJefeCarreraSyncProps) => {
  // Cargar lista de académicos registrados para resolver Id_Carrera del Jefe de Carrera si no está en sesión
  const { data: academicos = [] } = useQuery({
    queryKey: ['academicos'],
    queryFn: () => academicoService.getAcademicos(),
    enabled: isJefeCarreraUser,
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });

  // Determinar Id_Carrera para el usuario Jefe de Carrera
  const jefeCarreraId = useMemo(() => {
    if (!isJefeCarreraUser) return undefined;
    const directId = getUserCarreraId(user);
    if (directId) return directId;

    const currentNum =
      user?.numeroPersonal !== undefined && user?.numeroPersonal !== null
        ? String(user.numeroPersonal)
        : undefined;
    if (currentNum && academicos.length > 0) {
      const match = academicos.find(
        (a: any) => String(a.Numero_Personal ?? a.numeroPersonal) === currentNum
      );
      if (match?.Id_Carrera) {
        return Number(match.Id_Carrera);
      }
    }
    return undefined;
  }, [isJefeCarreraUser, user, academicos]);

  // Si se encontró el Id_Carrera pero no estaba almacenado en sesión, sincronizarlo
  useEffect(() => {
    if (jefeCarreraId && user && (!(user as any).Id_Carrera || !(user as any).idCarrera)) {
      const updatedUser = { ...user, Id_Carrera: jefeCarreraId, idCarrera: jefeCarreraId };
      authService.setStoredUser(updatedUser);
    }
  }, [jefeCarreraId, user]);

  const jefeCarreraNombre = useMemo(() => {
    if (!isJefeCarreraUser || !jefeCarreraId) return null;
    const match = CARRERAS_OPCIONES.find((c) => c.id === jefeCarreraId);
    return match?.nombre || null;
  }, [isJefeCarreraUser, jefeCarreraId]);

  return {
    jefeCarreraId,
    jefeCarreraNombre,
  };
};
