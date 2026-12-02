import { apiClient } from '@/services/api/apiClient';
import type {
  LoginCredentials,
  AuthResponse,
  AuthMeResponse,
  User,
} from '@/domain/models/auth.types';
import {
  sessionManager,
  isTokenExpired,
  SESSION_INVALIDATED_EVENT,
  PERMISSION_DENIED_EVENT,
  type SessionInvalidatedDetail,
  type PermissionDeniedDetail,
} from './sessionManager';

export {
  isTokenExpired,
  SESSION_INVALIDATED_EVENT,
  PERMISSION_DENIED_EVENT,
  type SessionInvalidatedDetail,
  type PermissionDeniedDetail,
};

export const authService = {
  /**
   * Autentica a un usuario docente o administrativo contra el backend de SGTR-FEI.
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/auth/login', credentials);
    return response.data;
  },

  /**
   * Verifica e hidrata la sesión vigente desde el servidor (GET /api/auth/me),
   * soportando tanto cookie HttpOnly como Bearer token.
   */
  async getCurrentSession(): Promise<{ usuario: User | null; token?: string | null }> {
    const response = await apiClient.get<AuthMeResponse | User>('/auth/me');
    const data = response.data as AuthMeResponse & User;

    if (data && typeof data === 'object') {
      const usuario = data.usuario ?? data.user ?? (data.numeroPersonal ? (data as User) : null);
      const token = typeof data.token === 'string' && data.token.trim() ? data.token.trim() : null;
      return { usuario, token };
    }

    return { usuario: null, token: null };
  },

  /**
   * Cierra la sesión en el servidor (POST /api/auth/logout) para limpiar la cookie HttpOnly.
   */
  async logoutServer(): Promise<void> {
    await apiClient.post('/auth/logout');
  },

  /**
   * Extrae el token Bearer si el backend lo incluye en el cuerpo de respuesta.
   */
  extractTokenFromResponse(data?: AuthResponse | null): string | null {
    if (!data) return null;
    const rawToken = data.token ?? data.accessToken ?? data.jwt;
    return typeof rawToken === 'string' && rawToken.trim() !== '' ? rawToken.trim() : null;
  },

  getToken(): string | null {
    return sessionManager.getToken();
  },

  setToken(token?: string | null): void {
    sessionManager.setToken(token);
  },

  logout(): void {
    sessionManager.clearSession();
  },

  clearLocalSession(): void {
    sessionManager.clearSession();
  },

  notifySessionInvalidated(detail: SessionInvalidatedDetail): void {
    sessionManager.notifySessionInvalidated(detail);
  },

  isSessionValid(): boolean {
    return sessionManager.isSessionValid();
  },

  getStoredUser(): User | null {
    return sessionManager.getStoredUser();
  },

  setStoredUser(usuario: User): void {
    sessionManager.setStoredUser(usuario);
  },
};
