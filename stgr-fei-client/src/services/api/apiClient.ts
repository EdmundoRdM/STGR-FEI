import axios, { AxiosError } from 'axios';
import { ENV } from '@/config/env';
import type { ApiErrorResponse } from '@/domain/models/auth.types';
import { isTokenExpired, sessionManager } from '@/services/auth/sessionManager';

export class ApiClientError extends Error {
  status?: number;
  code?: string;
  data?: unknown;

  constructor(message: string, status?: number, code?: string, data?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

const isLoginEndpoint = (url?: string): boolean => {
  if (!url) return false;
  return url.includes('/auth/login');
};

const isSessionCheckEndpoint = (url?: string): boolean => {
  if (!url) return false;
  return url.includes('/auth/me');
};

const isLogoutEndpoint = (url?: string): boolean => {
  if (!url) return false;
  return url.includes('/auth/logout');
};

export const apiClient = axios.create({
  baseURL: ENV.API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  // Soporte para sesiones basadas en cookies HttpOnly en peticiones CORS
  withCredentials: true,
  // RNF-06: reportes estadísticos complejos pueden tomar hasta 15s; margen de 20s evita cortes prematuros
  timeout: 20000,
});

// Request interceptor: adjunta Authorization Bearer, cookie HttpOnly (withCredentials) y x-numero-personal (RNF-03)
apiClient.interceptors.request.use((config) => {
  const skipExpiredTokenGuard = isLoginEndpoint(config.url) || isLogoutEndpoint(config.url);
  const token = sessionManager.getToken();

  if (token && !isLoginEndpoint(config.url)) {
    if (isTokenExpired(token) && !skipExpiredTokenGuard) {
      const expiredMessage = 'Su sesión ha expirado. Por favor inicie sesión nuevamente.';
      sessionManager.clearSession();
      if (!isSessionCheckEndpoint(config.url)) {
        sessionManager.notifySessionInvalidated({ status: 401, message: expiredMessage });
      }
      return Promise.reject(new ApiClientError(expiredMessage, 401, 'TOKEN_EXPIRED'));
    }
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Trazabilidad en bitácora (RNF-03); la autorización en backend se deriva del JWT verificado
  const user = sessionManager.getStoredUser();
  const numPersonal = user?.numeroPersonal ?? (user as any)?.Numero_Personal;
  if (numPersonal !== undefined && numPersonal !== null && String(numPersonal).trim() !== '') {
    config.headers['x-numero-personal'] = String(numPersonal).trim();
  }

  return config;
});

// Response interceptor: manejo diferenciado de 401 (cierra sesión), 403 (sin cerrar sesión) y 429 (rate limit)
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    const status = error.response?.status;
    const url = error.config?.url;
    const isLogin = isLoginEndpoint(url);
    const isSessionCheck = isSessionCheckEndpoint(url);
    const isLogout = isLogoutEndpoint(url);
    let errorMessage = 'Ha ocurrido un error en el servidor. Por favor intente más tarde.';

    if (error.response?.data) {
      const data: any = error.response.data;
      if (typeof data === 'string' && data.trim()) {
        if (data.includes('Cannot PATCH') || data.includes('Cannot POST') || status === 404) {
          errorMessage =
            'La ruta no fue encontrada en la API (404). Por favor reinicie el servidor del backend (sgtr-fei-api) para cargar los nuevos endpoints.';
        } else {
          errorMessage = data;
        }
      } else if (data.detalle) {
        errorMessage = data.detalle;
      } else if (data.error) {
        errorMessage = data.error;
      } else if (data.message) {
        errorMessage = data.message;
      }
    } else if (status === 404) {
      errorMessage =
        'Ruta no encontrada en la API (404). Reinicie el servidor de Node del backend para aplicar los cambios.';
    } else if (error.code === 'ECONNABORTED') {
      errorMessage =
        'La solicitud excedió el tiempo de espera permitido (20 s). Intente nuevamente o acote el rango de consulta.';
    } else if (error.message?.includes('Network Error')) {
      errorMessage =
        'No se pudo conectar con el servidor. Verifique su conexión o el estado de la API.';
    } else if (error.message) {
      errorMessage = error.message;
    }

    // 401 Unauthorized: token ausente, inválido o expirado -> limpiar sesión local y redirigir a /login
    if (status === 401 && !isLogin) {
      const fallback401 = 'Su sesión no es válida o ha expirado. Por favor inicie sesión nuevamente.';
      const finalMsg = error.response?.data ? errorMessage : fallback401;

      sessionManager.clearSession();
      if (!isSessionCheck && !isLogout) {
        sessionManager.notifySessionInvalidated({ status: 401, message: finalMsg });
      }

      return Promise.reject(new ApiClientError(finalMsg, 401, error.code));
    }

    // 403 Forbidden: mostrar alerta clara de falta de permisos SIN cerrar la sesión del usuario
    if (status === 403) {
      const data: any = error.response?.data;
      const permissionMsg =
        data?.detalle ||
        data?.error ||
        data?.message ||
        'No cuenta con los permisos necesarios para realizar esta operación.';

      sessionManager.notifyPermissionDenied({ status: 403, message: permissionMsg });
      return Promise.reject(new ApiClientError(permissionMsg, 403, error.code));
    }

    // 429 Too Many Requests: rate limit (ej. > 10 intentos fallidos de login en 15 min)
    if (status === 429) {
      const data: any = error.response?.data;
      const rateLimitMsg =
        data?.detalle ||
        data?.error ||
        data?.message ||
        'Demasiados intentos realizados. Por favor espere unos minutos antes de intentar nuevamente.';

      return Promise.reject(new ApiClientError(rateLimitMsg, 429, error.code));
    }

    return Promise.reject(
      new ApiClientError(errorMessage, status, error.code, error.response?.data)
    );
  }
);
