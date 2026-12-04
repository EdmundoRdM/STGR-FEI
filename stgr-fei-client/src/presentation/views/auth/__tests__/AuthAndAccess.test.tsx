import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';

import { AuthProvider } from '@/context/AuthContext';
import { LoginView } from '@/presentation/views/auth/LoginView';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { authService } from '@/services/auth/authService';
import { ApiClientError } from '@/services/api/apiClient';
import { createTestQueryClient } from '@/test/testUtils';

describe('ENT-02 Bloque Web: Autenticación y Rutas Protegidas (CP02–CP03)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    vi.spyOn(authService, 'getCurrentSession').mockResolvedValue({
      usuario: null,
      token: null,
    });
  });

  it('CP02 [RF-01 FA]: muestra error claro ante credenciales inválidas sin iniciar sesión ni redirigir', async () => {
    vi.spyOn(authService, 'login').mockRejectedValue(
      new ApiClientError('Credenciales inválidas', 401)
    );
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');

    const queryClient = createTestQueryClient();
    await act(async () => {
      render(
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <MemoryRouter initialEntries={['/login']}>
              <Routes>
                <Route path="/login" element={<LoginView />} />
                <Route path="/dashboard" element={<div>Panel principal</div>} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>
      );
    });

    fireEvent.change(screen.getByLabelText(/^correo institucional:$/i), {
      target: { value: 'docente.random@uv.mx' },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña:$/i), {
      target: { value: 'ClaveIncorrecta1!' },
    });

    fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith(
        'Error al iniciar sesión',
        expect.objectContaining({ description: 'Credenciales inválidas' })
      );
    });

    expect(screen.queryByText('Panel principal')).not.toBeInTheDocument();
  });

  it('CP03 [RNF-01]: redirige a /login cuando se intenta acceder a una ruta protegida sin sesión activa', async () => {
    vi.spyOn(authService, 'isSessionValid').mockReturnValue(false);

    const queryClient = createTestQueryClient();
    await act(async () => {
      render(
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <MemoryRouter initialEntries={['/trabajos']}>
              <Routes>
                <Route path="/login" element={<div>Pantalla Login</div>} />
                <Route element={<ProtectedRoute />}>
                  <Route path="/trabajos" element={<div>Trabajos Protegidos</div>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Pantalla Login')).toBeInTheDocument();
    });
    expect(screen.queryByText('Trabajos Protegidos')).not.toBeInTheDocument();
  });
});
