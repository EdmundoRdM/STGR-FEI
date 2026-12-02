import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { User } from '@/domain/models/auth.types';
import {
  authService,
  SESSION_INVALIDATED_EVENT,
  PERMISSION_DENIED_EVENT,
  type SessionInvalidatedDetail,
  type PermissionDeniedDetail,
} from '@/services/auth/authService';
import { ApiClientError } from '@/services/api/apiClient';
import { resolveRoleName } from '@/utils/roleUtils';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (usuario: User, token?: string | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const normalizeUser = (usuario: User): User => ({
  ...usuario,
  rol: resolveRoleName(usuario),
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const lastInvalidationAtRef = useRef<number>(0);
  const lastForbiddenAtRef = useRef<number>(0);

  const clearClientSession = useCallback(() => {
    authService.clearLocalSession();
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const logout = useCallback(async () => {
    try {
      await authService.logoutServer();
    } catch {
      // Incluso si falla la llamada al servidor, garantizar cierre de sesión local
    } finally {
      clearClientSession();
    }
  }, [clearClientSession]);

  // Al montar/recargar la SPA, verificar e hidratar sesión vigente vía GET /api/auth/me
  useEffect(() => {
    let active = true;

    const bootstrapSession = async () => {
      try {
        const { usuario, token } = await authService.getCurrentSession();
        if (!active) return;

        if (usuario) {
          if (token) {
            authService.setToken(token);
          }
          const normalized = normalizeUser(usuario);
          authService.setStoredUser(normalized);
          setUser(normalized);
        } else {
          authService.clearLocalSession();
          setUser(null);
        }
      } catch (err) {
        if (!active) return;
        const isAuthRejected =
          err instanceof ApiClientError && (err.status === 401 || err.status === 403);

        if (isAuthRejected) {
          authService.clearLocalSession();
          setUser(null);
        } else if (authService.isSessionValid()) {
          // Respaldo únicamente ante error de red transitorio si existe sesión local vigente
          const stored = authService.getStoredUser();
          setUser(stored ? normalizeUser(stored) : null);
        } else {
          authService.clearLocalSession();
          setUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void bootstrapSession();
    return () => {
      active = false;
    };
  }, []);

  // Escuchar 401 Unauthorized (limpiar sesión y redirigir vía ProtectedRoute) y 403 Forbidden (solo alertar)
  useEffect(() => {
    const handleSessionInvalidated = (event: Event) => {
      const customEvent = event as CustomEvent<SessionInvalidatedDetail>;
      const message =
        customEvent.detail?.message ||
        'Su sesión ya no es válida o ha expirado. Por favor inicie sesión nuevamente.';

      clearClientSession();

      const now = Date.now();
      if (now - lastInvalidationAtRef.current > 2000) {
        lastInvalidationAtRef.current = now;
        toast.error('Sesión finalizada', {
          description: message,
        });
      }
    };

    const handlePermissionDenied = (event: Event) => {
      const customEvent = event as CustomEvent<PermissionDeniedDetail>;
      const message =
        customEvent.detail?.message ||
        'No cuenta con los permisos necesarios para realizar esta operación.';

      const now = Date.now();
      if (now - lastForbiddenAtRef.current > 1500) {
        lastForbiddenAtRef.current = now;
        toast.error('Permisos insuficientes', {
          description: message,
        });
      }
    };

    window.addEventListener(SESSION_INVALIDATED_EVENT, handleSessionInvalidated);
    window.addEventListener(PERMISSION_DENIED_EVENT, handlePermissionDenied);
    return () => {
      window.removeEventListener(SESSION_INVALIDATED_EVENT, handleSessionInvalidated);
      window.removeEventListener(PERMISSION_DENIED_EVENT, handlePermissionDenied);
    };
  }, [clearClientSession]);

  // Revalidar vigencia local de JWT al regresar a la pestaña
  useEffect(() => {
    if (!user) return;

    const validateOnResume = () => {
      if (document.visibilityState === 'visible' && !authService.isSessionValid()) {
        clearClientSession();
        const now = Date.now();
        if (now - lastInvalidationAtRef.current > 2000) {
          lastInvalidationAtRef.current = now;
          toast.error('Sesión expirada', {
            description: 'Su sesión ha expirado. Por favor inicie sesión nuevamente.',
          });
        }
      }
    };

    window.addEventListener('focus', validateOnResume);
    document.addEventListener('visibilitychange', validateOnResume);
    return () => {
      window.removeEventListener('focus', validateOnResume);
      document.removeEventListener('visibilitychange', validateOnResume);
    };
  }, [user, clearClientSession]);

  const login = useCallback(
    (usuario: User, token?: string | null) => {
      const normalizedUser = normalizeUser(usuario);
      if (token !== undefined) {
        authService.setToken(token);
      }
      authService.setStoredUser(normalizedUser);
      queryClient.clear();
      setUser(normalizedUser);
    },
    [queryClient]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser utilizado dentro de un AuthProvider');
  }
  return context;
};
