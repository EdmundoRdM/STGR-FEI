import type { User } from '@/domain/models/auth.types';

const SESSION_USER_KEY = 'sgtr_user';
const SESSION_TOKEN_KEY = 'sgtr_token';
export const SESSION_INVALIDATED_EVENT = 'sgtr:session-invalidated';
export const PERMISSION_DENIED_EVENT = 'sgtr:permission-denied';

export interface SessionInvalidatedDetail {
  status: 401;
  message: string;
}

export interface PermissionDeniedDetail {
  status: 403;
  message: string;
}

// Copia en memoria del token para minimizar lecturas a storage
let inMemoryToken: string | null = null;

const purgeLegacyLocalStorageAuth = (): void => {
  try {
    localStorage.removeItem(SESSION_USER_KEY);
    localStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // Ignorar errores de acceso a storage
  }
};

/**
 * Conserva únicamente los campos mínimos de identidad y rol necesarios en sesión,
 * excluyendo credenciales o propiedades sensibles inesperadas.
 */
export const sanitizeUserForStorage = (usuario: User): User => {
  const sanitized: User = {
    numeroPersonal: usuario.numeroPersonal ?? (usuario as any).Numero_Personal ?? '',
    nombre: usuario.nombre ?? (usuario as any).Nombre ?? '',
    correo: usuario.correo ?? (usuario as any).CorreoInstitucional ?? '',
    rol: usuario.rol,
  };

  if (usuario.rolNormalizado !== undefined) sanitized.rolNormalizado = usuario.rolNormalizado;
  if (usuario.tipoUsuario !== undefined) sanitized.tipoUsuario = usuario.tipoUsuario;
  if (usuario.Id_Rol !== undefined) sanitized.Id_Rol = usuario.Id_Rol;
  if (usuario.idRol !== undefined) sanitized.idRol = usuario.idRol;
  if (usuario.Id_rol !== undefined) sanitized.Id_rol = usuario.Id_rol;
  if (usuario.Id_Carrera !== undefined) sanitized.Id_Carrera = usuario.Id_Carrera;
  if (usuario.idCarrera !== undefined) sanitized.idCarrera = usuario.idCarrera;
  if (usuario.Carrera) {
    sanitized.Carrera = {
      Id_Carrera: usuario.Carrera.Id_Carrera,
      NombreCarrera: usuario.Carrera.NombreCarrera,
    };
  }
  if (usuario.Rol) {
    sanitized.Rol = {
      Id_Rol: usuario.Rol.Id_Rol,
      NombreRol: usuario.Rol.NombreRol,
    };
  }

  return sanitized;
};

/**
 * Decodifica el payload de un JWT para verificar si su claim `exp` ya expiró.
 * Si el token no tiene formato JWT o no incluye `exp`, delega la validación al servidor.
 */
export const isTokenExpired = (token?: string | null): boolean => {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    if (typeof payload?.exp !== 'number') return false;
    // Margen de 5 segundos por desfase de reloj
    return Date.now() >= payload.exp * 1000 - 5000;
  } catch {
    return false;
  }
};

export const sessionManager = {
  getToken(): string | null {
    if (inMemoryToken) {
      return inMemoryToken;
    }
    try {
      const stored = sessionStorage.getItem(SESSION_TOKEN_KEY);
      if (stored && stored.trim() !== '') {
        inMemoryToken = stored.trim();
        return inMemoryToken;
      }
    } catch {
    }
    return null;
  },

  setToken(token?: string | null): void {
    purgeLegacyLocalStorageAuth();
    if (token && token.trim() !== '') {
      const clean = token.trim();
      inMemoryToken = clean;
      try {
        sessionStorage.setItem(SESSION_TOKEN_KEY, clean);
      } catch {
        // Fallback en memoria si sessionStorage no está disponible
      }
    } else {
      inMemoryToken = null;
      try {
        sessionStorage.removeItem(SESSION_TOKEN_KEY);
      } catch {
      }
    }
  },

  getStoredUser(): User | null {
    try {
      purgeLegacyLocalStorageAuth();
      const stored = sessionStorage.getItem(SESSION_USER_KEY);
      if (!stored) return null;
      const parsed = JSON.parse(stored) as User;
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  },

  setStoredUser(usuario: User): void {
    purgeLegacyLocalStorageAuth();
    const sanitized = sanitizeUserForStorage(usuario);
    try {
      sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(sanitized));
    } catch {
    }
  },

  clearSession(): void {
    inMemoryToken = null;
    try {
      sessionStorage.removeItem(SESSION_USER_KEY);
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
    } catch {
    }
    purgeLegacyLocalStorageAuth();
  },

  isSessionValid(): boolean {
    const user = this.getStoredUser();
    if (!user) return false;

    const numPersonal = user.numeroPersonal ?? (user as any).Numero_Personal;
    if (numPersonal === undefined || numPersonal === null || String(numPersonal).trim() === '') {
      return false;
    }

    const token = this.getToken();
    if (token && isTokenExpired(token)) {
      return false;
    }

    return true;
  },

  notifySessionInvalidated(detail: SessionInvalidatedDetail): void {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent<SessionInvalidatedDetail>(SESSION_INVALIDATED_EVENT, { detail }));
    }
  },

  notifyPermissionDenied(detail: PermissionDeniedDetail): void {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent<PermissionDeniedDetail>(PERMISSION_DENIED_EVENT, { detail }));
    }
  },
};
