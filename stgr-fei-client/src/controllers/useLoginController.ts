import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { loginSchema, type LoginFormValues } from '@/domain/schemas/auth.schema';
import { authService } from '@/services/auth/authService';
import { ApiClientError } from '@/services/api/apiClient';
import { useAuth } from '@/context/AuthContext';
import { isAdministrador, resolveRoleName } from '@/utils/roleUtils';

export const useLoginController = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      correo: '',
      contrasenia: '',
    },
    mode: 'onTouched',
  });

  const loginMutation = useMutation({
    mutationFn: (values: LoginFormValues) => authService.login(values),
    onSuccess: (data) => {
      const token = authService.extractTokenFromResponse(data);
      login(data.usuario, token);
      const rolResuelto = resolveRoleName(data.usuario);
      toast.success(`¡Bienvenido(a), ${data.usuario.nombre}!`, {
        description: `Sesión iniciada con rol: ${rolResuelto}`,
      });
      navigate(isAdministrador(data.usuario) ? '/admin' : '/dashboard', { replace: true });
    },
    onError: (error: Error) => {
      const isRateLimited = error instanceof ApiClientError && error.status === 429;
      toast.error(isRateLimited ? 'Demasiados intentos de inicio de sesión' : 'Error al iniciar sesión', {
        description:
          error.message ||
          (isRateLimited
            ? 'Ha superado el límite de intentos. Por favor espere unos minutos antes de reintentar.'
            : 'Verifique sus credenciales e intente nuevamente.'),
      });
    },
  });

  const onSubmit = handleSubmit((data) => {
    loginMutation.mutate(data);
  });

  const toggleShowPassword = () => {
    setShowPassword((prev) => !prev);
  };

  return {
    register,
    onSubmit,
    errors,
    isLoading: loginMutation.isPending,
    showPassword,
    toggleShowPassword,
  };
};
