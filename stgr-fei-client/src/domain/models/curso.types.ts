import type { Carrera } from './trabajo.types';

export interface EstudianteCurso {
  Matricula: string;
  NombreCompleto: string;
  CorreoInstitucional?: string;
  Turno?: 'Matutino' | 'Vespertino' | string;
  Carrera?: Carrera;
}

export interface CursoER {
  Id_Curso: number;
  NRC: string;
  Nombre: string;
  Seccion?: number;
  Id_Periodo?: number | null;
  Id_Carrera?: number | null;
  Carrera?: Carrera;
  Periodos_Escolare?: PeriodoEscolar;
  PeriodosEscolare?: PeriodoEscolar;
}

export interface PeriodoEscolar {
  Id_Periodo: number;
  Nomenclatura: string;
  Fecha_inicio: string;
  Fecha_fin: string;
  Es_Vigente?: boolean;
  Activo?: boolean;
  esVigenteEfectivo?: boolean;
  totalCursos?: number;
}

export interface GrupoProfesor {
  idAsignacion: number;
  curso: CursoER;
  periodo: PeriodoEscolar;
  estudiantes: EstudianteCurso[];
}

export interface ProfesorTitularGrupo {
  Numero_Personal: string | number;
  Nombre: string;
  ApellidoP: string;
  ApellidoM?: string;
  CorreoInstitucional?: string;
  Id_Titulo?: number | null;
  TituloEstudio?: {
    Id_Titulo: number;
    NombreTitulo: string;
    Abreviatura: string;
  } | null;
}

export interface GrupoCoordinador {
  idAsignacion: number;
  curso: CursoER;
  carrera?: Carrera;
  profesor?: ProfesorTitularGrupo | null;
  periodo: PeriodoEscolar;
  totalEstudiantes: number;
  estudiantes: EstudianteCurso[];
}

export interface DetalleCursoER extends CursoER {
  profesores?: any[];
  estudiantes?: EstudianteCurso[];
  AcademicoCursoERs?: Array<{
    Id_AcademicoCursoER: number;
    Id_Curso: number;
    Numero_Personal: string;
    Id_Periodo: number;
    Academico?: ProfesorTitularGrupo;
    Periodos_Escolare?: PeriodoEscolar;
    PeriodosEscolare?: PeriodoEscolar;
  }>;
  CursoEREstudiantes?: Array<{
    Id_CursoEREstudiante: number;
    Id_Curso: number;
    Matricula: string;
    Id_Periodo: number;
    Estudiante?: EstudianteCurso;
    Periodos_Escolare?: PeriodoEscolar;
    PeriodosEscolare?: PeriodoEscolar;
  }>;
}

export interface GrupoClaseAdmin {
  curso: CursoER;
  carrera?: Carrera | null;
  periodo?: PeriodoEscolar | null;
  profesor?: ProfesorTitularGrupo | null;
  profesoresAsignados: ProfesorTitularGrupo[];
  estudiantes: EstudianteCurso[];
}

export interface AsignarProfesorPayload {
  Id_Curso: number;
  Numero_Personal: string | number;
  Id_Periodo: number;
}

export interface InscribirEstudiantePayload {
  Id_Curso: number;
  Matricula: string;
  Id_Periodo: number;
}

export interface InscribirLotePayload {
  Id_Curso: number;
  Id_Periodo: number;
  matriculas: string[];
}
