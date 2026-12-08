export type PeriodoVigenteOrigen = 'RANGO_FECHAS' | 'MAS_RECIENTE';

export interface PeriodoEscolarDTO {
  Id_Periodo: number;
  Nomenclatura: string;
  Fecha_inicio: string;
  Fecha_fin: string;
  Es_Vigente: boolean;
  Activo: boolean;
  esVigenteEfectivo?: boolean;
  totalCursos?: number;
}

export interface ListarPeriodosParams {
  soloActivos?: boolean;
  busqueda?: string;
}

export interface ListarPeriodosResponse {
  periodos: PeriodoEscolarDTO[];
  periodoVigente: PeriodoEscolarDTO | null;
}

export interface ObtenerPeriodoVigenteResponse {
  periodo: PeriodoEscolarDTO | null;
  origen: PeriodoVigenteOrigen | null;
}

export interface CrearPeriodoPayload {
  Nomenclatura: string;
  Fecha_inicio: string;
  Fecha_fin: string;
  Activo?: boolean;
}

export interface ActualizarPeriodoPayload {
  Nomenclatura?: string;
  Fecha_inicio?: string;
  Fecha_fin?: string;
  Activo?: boolean;
}

export interface CambiarEstadoPeriodoPayload {
  Activo: boolean;
}

export interface MutacionPeriodoResponse {
  mensaje: string;
  periodo: PeriodoEscolarDTO;
  periodoVigente: PeriodoEscolarDTO | null;
}

export interface EliminarPeriodoResponse {
  mensaje: string;
  modo: 'eliminado' | 'desactivado';
  periodo?: PeriodoEscolarDTO;
  idPeriodoEliminado?: number;
  periodoVigente: PeriodoEscolarDTO | null;
}

export interface PeriodoFormValues {
  Nomenclatura: string;
  Fecha_inicio: string;
  Fecha_fin: string;
  Activo: boolean;
}

export type PeriodoValidationField =
  | 'Nomenclatura'
  | 'Fecha_inicio'
  | 'Fecha_fin';

export type PeriodoValidationErrors = Partial<Record<PeriodoValidationField, string>>;

export interface PeriodoApiErrorInfo {
  message: string;
  status?: number;
  tieneReferencias: boolean;
  totalCursos: number;
}

export const PERIODO_NOMENCLATURA_MIN = 3;
export const PERIODO_NOMENCLATURA_MAX = 80;

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

export function normalizarFechaInput(fecha?: string | null): string {
  if (!fecha) return '';
  const trimmed = String(fecha).trim();
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

export function isValidIsoDateString(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function validarFormularioPeriodo(values: PeriodoFormValues): PeriodoValidationErrors {
  const errors: PeriodoValidationErrors = {};
  const nomenclatura = values.Nomenclatura.trim();
  const fechaInicio = normalizarFechaInput(values.Fecha_inicio);
  const fechaFin = normalizarFechaInput(values.Fecha_fin);

  if (!nomenclatura) {
    errors.Nomenclatura = 'La nomenclatura del periodo es obligatoria.';
  } else if (nomenclatura.length < PERIODO_NOMENCLATURA_MIN) {
    errors.Nomenclatura = `La nomenclatura debe tener al menos ${PERIODO_NOMENCLATURA_MIN} caracteres.`;
  } else if (nomenclatura.length > PERIODO_NOMENCLATURA_MAX) {
    errors.Nomenclatura = `La nomenclatura no debe exceder ${PERIODO_NOMENCLATURA_MAX} caracteres.`;
  }

  if (!fechaInicio || !isValidIsoDateString(fechaInicio)) {
    errors.Fecha_inicio = 'Ingrese una fecha de inicio válida.';
  }

  if (!fechaFin || !isValidIsoDateString(fechaFin)) {
    errors.Fecha_fin = 'Ingrese una fecha de fin válida.';
  } else if (
    fechaInicio &&
    isValidIsoDateString(fechaInicio) &&
    fechaFin <= fechaInicio
  ) {
    errors.Fecha_fin = 'La fecha de fin debe ser posterior a la fecha de inicio.';
  }

  return errors;
}

export function hasPeriodoValidationErrors(errors: PeriodoValidationErrors): boolean {
  return Object.values(errors).some((msg) => Boolean(msg));
}

export function formatearFechaPeriodo(fecha?: string | null): string {
  const iso = normalizarFechaInput(fecha);
  if (!iso || !isValidIsoDateString(iso)) return '—';
  const [year, month, day] = iso.split('-').map(Number);
  const mes = MESES_CORTOS[month - 1] ?? '';
  return `${String(day).padStart(2, '0')} ${mes} ${year}`;
}

export function formatearRangoFechasPeriodo(
  fechaInicio?: string | null,
  fechaFin?: string | null
): string {
  return `${formatearFechaPeriodo(fechaInicio)} — ${formatearFechaPeriodo(fechaFin)}`;
}

export function describirOrigenVigencia(
  origen?: PeriodoVigenteOrigen | null
): string {
  switch (origen) {
    case 'RANGO_FECHAS':
      return 'Vigente por rango de fechas';
    case 'MAS_RECIENTE':
      return 'Periodo activo más reciente';
    default:
      return 'Sin periodo vigente configurado';
  }
}

export function extraerErrorPeriodo(
  error: unknown,
  fallbackMessage = 'Ocurrió un error al procesar el periodo escolar.'
): PeriodoApiErrorInfo {
  const errObj = error as {
    message?: string;
    status?: number;
    data?: Record<string, unknown>;
    response?: {
      status?: number;
      data?: Record<string, unknown>;
    };
  } | null;

  const responseData = errObj?.response?.data ?? errObj?.data;
  const status = errObj?.status ?? errObj?.response?.status;

  const detalle =
    typeof responseData?.detalle === 'string' && responseData.detalle.trim()
      ? responseData.detalle.trim()
      : undefined;
  const apiError =
    typeof responseData?.error === 'string' && responseData.error.trim()
      ? responseData.error.trim()
      : undefined;
  const rawMessage =
    typeof errObj?.message === 'string' && errObj.message.trim()
      ? errObj.message.trim()
      : undefined;

  return {
    message: detalle || apiError || rawMessage || fallbackMessage,
    status: typeof status === 'number' ? status : undefined,
    tieneReferencias: Boolean(responseData?.tieneReferencias),
    totalCursos: Number(responseData?.totalCursos ?? 0) || 0,
  };
}
