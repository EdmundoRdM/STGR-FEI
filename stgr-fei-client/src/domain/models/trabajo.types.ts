export interface Carrera {
  Id_Carrera: number;
  NombreCarrera: string;
}

export interface Lugar {
  Id_Lugar: number;
  Nombre: string;
  Edificio?: string | null;
}

export interface EstadoTrabajo {
  Id_Estado: number;
  EstadoNombre:
    | 'Borrador'
    | 'En recepción'
    | 'Pendiente de validación'
    | 'Validado'
    | 'Finalizado'
    | 'Registrado'
    | 'Aprobado'
    | 'Generado'
    | string;
}

export interface TituloEstudioData {
  Id_Titulo: number;
  NombreTitulo: string;
  Abreviatura: string;
}

export interface RolDirectivoData {
  Id_Rol: number;
  Nombre_Rol: string;
}

export interface AcademicoData {
  Numero_Personal?: string | number;
  Nombre: string;
  ApellidoP: string;
  ApellidoM?: string;
  CorreoInstitucional?: string;
  Id_Carrera?: number | null;
  Id_Rol?: number | null;
  Id_Titulo?: number | null;
  Carrera?: Carrera | null;
  RolDirectivo?: RolDirectivoData | null;
  Rol_Directivo?: RolDirectivoData | null;
  TituloEstudio?: TituloEstudioData | null;
  Titulo_Estudio?: TituloEstudioData | null;
}

export interface RolParticipacionData {
  Id_rol?: number;
  NombreRol: string;
}

export interface Participante {
  Id_Participacion?: number;
  Id_TrabajoR?: number;
  Numero_Personal?: string | number;
  Id_rol?: number;
  Academico?: AcademicoData;
  RolDeParticipacion?: RolParticipacionData;
  Rol_de_participacion?: RolParticipacionData;
}

export interface ParticipanteExterno {
  Id_ParticipanteExt: number;
  Nombre: string;
  ApellidoP: string;
  ApellidoM?: string | null;
  CorreoElectronico?: string | null;
  Institucion?: string | null;
  NombreCompleto?: string;
}

export interface ParticipanteExternoAsignado {
  Id_ParticipanteExtTrabajo?: number;
  Id_ParticipanteExt: number;
  Id_TrabajoR?: number;
  Id_rol: number;
  ParticipanteExterno?: ParticipanteExterno;
  RolDeParticipacion?: RolParticipacionData;
  Rol_de_participacion?: RolParticipacionData;
}

export interface EstudianteData {
  Matricula: string;
  NombreCompleto: string;
  CorreoInstitucional?: string;
  CorreoAlterno?: string | null;
  Turno?: 'Matutino' | 'Vespertino' | string;
  Id_Carrera?: number | null;
  Carrera?: Carrera | null;
}

export interface EstudianteAsignado {
  Id_EstudianteTrabajo?: number;
  Id_TrabajoR?: number;
  Matricula?: string;
  Estudiante?: EstudianteData;
}

export interface ParticipantesTrabajoResponse {
  Id_TrabajoR: string | number;
  academicos: Participante[];
  estudiantes: EstudianteAsignado[];
  participantesExternos?: ParticipanteExternoAsignado[];
}

export interface NotificacionRechazo {
  IdMensaje: number;
  Mensaje: string;
  Fecha: string;
  Id_TrabajoER: number;
  origenRechazo?: 'secretaria_facultad' | 'secretaria_grupo';
  registradoPorNumeroPersonal?: string | null;
}

export interface MensajeRechazoResponse {
  Id_TrabajoR: number;
  tieneMensajeActivo: boolean;
  mensajeRechazo: NotificacionRechazo | null;
}

export interface TrabajoRecepcional {
  Id_TrabajoR: number;
  Titulo: string;
  Folio?: string | number | null;
  Tomo?: number | null;
  Numero_Folio?: number | null;
  Modalidad: string;
  Fecha_defensa: string;
  Fecha_fin_defensa?: string | null;
  Resultado: string;
  Id_Carrera?: number;
  Id_Lugar?: number;
  Id_Estado?: number;
  Fecha_Cambio_Estado?: string | null;
  Numero_Personal_Estado?: string | null;
  registradoPorNumeroPersonal?: string | null;
  responsableEstadoDetalle?: {
    Numero_Personal?: string | number;
    TipoUsuario?: string;
    NombreCompleto?: string | null;
    CorreoInstitucional?: string;
    Rol?: string;
  } | null;
  Carrera?: Carrera;
  Lugar?: Lugar;
  EstadoListum?: EstadoTrabajo;
  EstadoLista?: EstadoTrabajo;
  Estado_TrabajoRecepcionals?: HistorialEstado[];
  academicos?: Participante[];
  estudiantes?: EstudianteAsignado[];
  participantesExternos?: ParticipanteExternoAsignado[];
  ParticipantesTrabajos?: Participante[];
  EstudianteTrabajos?: EstudianteAsignado[];
  ParticipantesExternosTrabajos?: ParticipanteExternoAsignado[];
  checklistCompleto?: boolean;
  mensajeRechazo?: NotificacionRechazo | null;
}

export interface HistorialEstado {
  Id_EstadoTrabajo: number;
  Fecha?: string;
  Fecha_Cambio?: string;
  Numero_Personal?: string | null;
  Id_Estado: number;
  Id_TrabajoR: number;
  EstadoListum?: EstadoTrabajo;
  EstadoLista?: EstadoTrabajo;
  responsableDetalle?: {
    Numero_Personal?: string | number;
    TipoUsuario?: string;
    NombreCompleto?: string | null;
    CorreoInstitucional?: string;
    Rol?: string;
  } | null;
}

export interface DisponibilidadAgendaResponse {
  rangoHorario: {
    inicio: string;
    fin: string;
    inicioLegible: string;
    finLegible: string;
    fechaLegible: string;
  };
  carrera: {
    Id_Carrera: number | null;
    disponible: boolean;
    conflicto: {
      Id_TrabajoR: number;
      Titulo: string;
      Lugar: string;
      Hora_inicio: string;
      Hora_fin: string;
    } | null;
  };
  totalLugaresRegistrados: number;
  totalLugaresDisponibles: number;
  lugaresDisponibles: Array<{
    Id_Lugar: number;
    Nombre: string;
    Edificio?: string;
  }>;
  lugaresOcupados: Array<{
    Id_Lugar: number;
    Nombre: string;
    Edificio?: string;
    ocupadoPor: any;
  }>;
}

export interface SugerenciaFolioResponse {
  Id_Carrera: number;
  Tomo: number;
  Numero_Folio: number;
  FolioSugerido: string;
  foliosOcupadosEnTomo: number;
  foliosDisponiblesEnTomo: number;
  esNuevoTomo: boolean;
  estaLleno: boolean;
  mensaje?: string;
}

export interface EstadoTomoResponse {
  Id_Carrera?: number;
  Tomo: number;
  totalOcupados?: number;
  totalDisponibles?: number;
  foliosOcupados: any;
  foliosDisponibles: any;
  foliosTomados?: number[];
  estaLleno: boolean;
  siguienteDisponible?: number | null;
  trabajosRegistrados?: Array<{
    Id_TrabajoR: number;
    Titulo: string;
    Numero_Folio: number;
    Fecha_defensa?: string;
    Resultado?: string;
  }>;
}

export interface ResumenTomo {
  Tomo: number;
  foliosOcupados: number;
  foliosDisponibles: number;
  estaLleno: boolean;
  [key: string]: any;
}

export interface UltimoFolioResponse {
  existeRegistro: boolean;
  Id_Carrera: number | null;
  Tomo: number | null;
  Folio: number | null;
  siguienteSugerido: { Tomo: number; Folio: number };
  ultimoTrabajo?: any;
  mensaje: string;
}

export interface VerificarFolioResponse {
  disponible: boolean;
  yaRegistrado: boolean;
  Tomo: number;
  Folio: number;
  Id_Carrera: number | null;
  mensaje: string;
  trabajoExistente?: any;
}

export interface FinalizarTrabajoPayload {
  Tomo?: number | null;
  Numero_Folio?: number | null;
  Folio?: string | number | null;
  Resultado: string;
  Numero_Personal?: string | number | null;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface TrabajosPaginadosResponse {
  trabajos: TrabajoRecepcional[];
  pagination: PaginationMeta;
}

export interface ResponsableDetalle {
  NombreCompleto?: string;
  TipoUsuario?: 'Academico' | 'SecretariaGrupo' | string;
  Rol?: string;
  Numero_Personal?: string | number;
}

export interface BitacoraRegistro {
  Id_Bitacora?: number;
  Id_TrabajoR?: number;
  IdAccion?: number;
  Detalles?: string;
  Fecha?: string;
  Numero_Personal?: string | number;
  responsableDetalle?: ResponsableDetalle | null;
  SecretariaGrupo?: {
    Numero_Personal?: string | number;
    Nombre?: string;
    ApellidoP?: string;
    ApellidoM?: string;
    Rol?: string;
  } | null;
  [key: string]: any;
}

export interface BitacoraPaginadaResponse {
  registros: BitacoraRegistro[];
  pagination: PaginationMeta;
}

export interface EstadisticasReportesResponse {
  totalTrabajos: number;
  porEstado: Array<{ estado?: string; EstadoNombre?: string; total?: number; count?: number; [key: string]: any }>;
  porCarrera: Array<{ carrera?: string; NombreCarrera?: string; total?: number; count?: number; [key: string]: any }>;
  porModalidad: Array<{ modalidad?: string; Modalidad?: string; total?: number; count?: number; [key: string]: any }>;
  porResultado: Array<{ resultado?: string; Resultado?: string; total?: number; count?: number; [key: string]: any }>;
}

