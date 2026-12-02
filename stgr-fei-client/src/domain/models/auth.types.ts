export type UserRole =
  | 'Administrador'
  | 'Profesor'
  | 'Secretaria de grupo'
  | 'Secretaria de facultad'
  | 'Directivo'
  | 'Usuario de consulta'
  | string;

export type NormalizedBackendRole =
  | 'PROFESOR'
  | 'COORDINADOR_ACADEMICO'
  | 'SECRETARIA_GRUPO'
  | 'SECRETARIA_ACADEMICA'
  | 'JEFE_CARRERA'
  | 'DIRECTOR_FACULTAD'
  | 'ADMIN';

export type TipoUsuario = 'Academico' | 'SecretariaGrupo' | string;

export interface User {
  numeroPersonal: number | string;
  nombre: string;
  correo: string;
  rol: UserRole;
  rolNormalizado?: NormalizedBackendRole | string;
  tipoUsuario?: TipoUsuario;
  Id_Rol?: number | null;
  idRol?: number | null;
  Id_rol?: number | null;
  Id_Carrera?: number | null;
  idCarrera?: number | null;
  Carrera?: {
    Id_Carrera?: number;
    NombreCarrera?: string;
  };
  Rol?: {
    Id_Rol?: number;
    NombreRol?: string;
  };
}

export interface LoginCredentials {
  correo: string;
  contrasenia: string;
}

export interface AuthResponse {
  mensaje: string;
  usuario: User;
  token?: string;
  accessToken?: string;
  jwt?: string;
  expiresIn?: string;
}

export interface AuthMeResponse {
  usuario?: User;
  user?: User;
  token?: string;
}

export interface ApiErrorResponse {
  error: string;
  detalle?: string;
  message?: string;
}
