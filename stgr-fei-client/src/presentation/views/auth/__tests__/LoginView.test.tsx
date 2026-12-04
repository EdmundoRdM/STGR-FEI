import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { AuthProvider } from '@/context/AuthContext';
import { LoginView } from '@/presentation/views/auth/LoginView';
import { authService } from '@/services/auth/authService';

const renderLoginView = async () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  await act(async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <LoginView />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );
  });
};

describe('LoginView (smoke test)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authService, 'getCurrentSession').mockResolvedValue({
      usuario: null,
      token: null,
    });
  });

  it('renderiza el encabezado, campos de credenciales y botón de inicio de sesión', async () => {
    await renderLoginView();

    expect(
      screen.getByRole('heading', {
        name: /sistema de gestión de trabajos\s*recepcionales/i,
      })
    ).toBeInTheDocument();

    const emailInput = screen.getByLabelText(/^correo institucional:$/i);
    const passwordInput = screen.getByLabelText(/^contraseña:$/i);
    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i });

    expect(emailInput).toBeInTheDocument();
    expect(emailInput).toHaveAttribute('type', 'email');
    expect(passwordInput).toBeInTheDocument();
    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(submitButton).toBeInTheDocument();
    expect(submitButton).toBeEnabled();
    expect(authService.getCurrentSession).toHaveBeenCalledTimes(1);
  });

  it('permite alternar la visibilidad de la contraseña', async () => {
    await renderLoginView();

    const passwordInput = screen.getByLabelText(/^contraseña:$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    const toggleButton = screen.getByRole('button', { name: /ver contraseña/i });
    fireEvent.click(toggleButton);

    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /ocultar contraseña/i })).toBeInTheDocument();
  });
});
