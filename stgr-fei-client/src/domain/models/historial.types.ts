import type { TrabajoRecepcional, PaginationMeta } from './trabajo.types';

export type RangoFechaModo = 'todos' | '6' | '12' | '24' | 'anios';

export interface AlcanceRolHistorial {
  rol: string;
  alcanceTipo: 'SIN_RESTRICCION' | 'CARRERA_GRUPOS' | 'PROFESOR';
  idCarreraRestringida: number | null;
  nombreCarreraRestringida: string | null;
  soloGruposPropios: boolean;
  puedeVerBorradores: boolean;
}

export interface PeriodoHistorialOpcion {
  Id_Periodo: number;
  Nomenclatura: string;
  Fecha_inicio: string;
  Fecha_fin: string;
  esActual: boolean;
}

export interface CarreraHistorialOpcion {
  Id_Carrera: number;
  NombreCarrera: string;
}

export interface GrupoHistorialOpcion {
  Id_Curso: number;
  NRC: string;
  Nombre: string;
  Seccion: number;
  Id_Periodo: number | null;
  PeriodoNomenclatura: string | null;
  Id_Carrera: number | null;
  NombreCarrera: string | null;
  profesoresTitulares?: string[];
}

export interface ProfesorHistorialOpcion {
  Numero_Personal: string;
  Nombre: string;
  ApellidoP: string;
  ApellidoM?: string;
  NombreCompleto: string;
  CorreoInstitucional?: string | null;
  Id_Carrera?: number | null;
  Id_Rol?: number | null;
}

export interface RolParticipacionHistorialOpcion {
  Id_rol: number;
  NombreRol: string;
}

export interface EstadoHistorialOpcion {
  Id_Estado: number;
  EstadoNombre: string;
}

export interface HistorialOpcionesResponse {
  alcanceRol: AlcanceRolHistorial;
  periodoActual: {
    Id_Periodo: number;
    Nomenclatura: string;
    Fecha_inicio: string;
    Fecha_fin: string;
  } | null;
  periodos: PeriodoHistorialOpcion[];
  carreras: CarreraHistorialOpcion[];
  grupos: GrupoHistorialOpcion[];
  profesores: ProfesorHistorialOpcion[];
  rolesParticipacion: RolParticipacionHistorialOpcion[];
  modalidades: string[];
  estados: EstadoHistorialOpcion[];
}

export interface HistorialConsultaParams {
  busqueda?: string;
  Id_Carreras?: number[];
  Id_Cursos?: number[];
  Id_Periodos?: number[];
  soloOtrosPeriodos?: boolean;
  Numero_Personal_Profesor?: string;
  Id_Rol_Participacion?: number;
  Modalidades?: string[];
  rangoMeses?: 6 | 12 | 24;
  anioInicio?: number;
  anioFin?: number;
  Estado?: string;
  page?: number;
  limit?: number;
}

export interface HistorialTrabajosResponse {
  trabajos: TrabajoRecepcional[];
  total?: number;
  pagination?: PaginationMeta;
}
