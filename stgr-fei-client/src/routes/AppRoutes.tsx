import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { PublicRoute } from './PublicRoute';
import { ProtectedRoute } from './ProtectedRoute';
import { AuthLayout } from '@/presentation/layouts/AuthLayout';

const LoginView = lazy(() =>
  import('@/presentation/views/auth/LoginView').then((m) => ({ default: m.LoginView }))
);
const MaestroLandingView = lazy(() =>
  import('@/presentation/views/profesor/MaestroLandingView').then((m) => ({
    default: m.MaestroLandingView,
  }))
);
const AdminLandingView = lazy(() =>
  import('@/presentation/views/admin/AdminLandingView').then((m) => ({
    default: m.AdminLandingView,
  }))
);
const HistorialView = lazy(() =>
  import('@/presentation/views/historial/HistorialView').then((m) => ({
    default: m.HistorialView,
  }))
);

const RouteLoadingFallback: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-50">
    <div className="flex flex-col items-center gap-3">
      <Loader2 className="w-8 h-8 text-[#003882] animate-spin" />
      <span className="text-sm font-medium text-slate-600">Cargando vista...</span>
    </div>
  </div>
);

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route element={<PublicRoute />}>
          <Route
            path="/login"
            element={
              <AuthLayout>
                <LoginView />
              </AuthLayout>
            }
          />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<MaestroLandingView />} />
          <Route path="/historial" element={<HistorialView />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['Administrador']} />}>
          <Route path="/admin" element={<AdminLandingView />} />
        </Route>

        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  );
};
