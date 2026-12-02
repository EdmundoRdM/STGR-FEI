import React, { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { authService } from '@/services/auth/authService';
import { isAdministrador } from '@/utils/roleUtils';

export const PublicRoute: React.FC = () => {
  const { isAuthenticated, isLoading, user, logout } = useAuth();
  const sessionValid = isAuthenticated && !!user && authService.isSessionValid();

  useEffect(() => {
    if (!isLoading && isAuthenticated && !sessionValid) {
      logout();
    }
  }, [isLoading, isAuthenticated, sessionValid, logout]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-[#003882] animate-spin" />
          <span className="text-sm font-medium text-slate-600">Cargando...</span>
        </div>
      </div>
    );
  }

  if (sessionValid) {
    return <Navigate to={isAdministrador(user) ? '/admin' : '/dashboard'} replace />;
  }

  return <Outlet />;
};
