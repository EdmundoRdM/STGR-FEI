import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';

/**
 * Extrae el número de Tomo del trabajo recepcional.
 * Revisa la propiedad Tomo, o si Folio es una cadena con "Tomo X", lo extrae.
 * Retorna número entero >= 1 (por defecto 1).
 */
export const extraerTomo = (
  trabajo?: Partial<TrabajoRecepcional> | null
): number => {
  if (!trabajo) return 1;

  if (trabajo.Tomo !== undefined && trabajo.Tomo !== null) {
    const tNum = Number(trabajo.Tomo);
    if (!isNaN(tNum) && tNum >= 1) return tNum;
  }

  if (typeof trabajo.Folio === 'string') {
    const match = trabajo.Folio.match(/Tomo\s*(\d+)/i);
    if (match && match[1]) {
      const parsed = parseInt(match[1], 10);
      if (!isNaN(parsed) && parsed >= 1) return parsed;
    }
  }

  return 1;
};

/**
 * Extrae el número de Folio (1 a 100, o 0 si está pendiente/sin asignar).
 * Revisa Numero_Folio o Folio (siendo número o cadena formateada).
 */
export const extraerNumeroFolio = (
  trabajo?: Partial<TrabajoRecepcional> | null
): number => {
  if (!trabajo) return 0;

  // 1. Si Numero_Folio está definido y es numérico
  if (trabajo.Numero_Folio !== undefined && trabajo.Numero_Folio !== null) {
    const fNum = Number(trabajo.Numero_Folio);
    if (!isNaN(fNum) && fNum >= 0 && fNum <= 100) return fNum;
  }

  // 2. Si Folio es numérico (nuevo esquema de BD Folio INT)
  if (typeof trabajo.Folio === 'number') {
    if (!isNaN(trabajo.Folio) && trabajo.Folio >= 0 && trabajo.Folio <= 100) {
      return trabajo.Folio;
    }
  }

  // 3. Si Folio es cadena (esquema concatenado legado o "Folio 3" o "3")
  if (typeof trabajo.Folio === 'string') {
    const str = trabajo.Folio.trim();
    if (!str || str.toLowerCase() === 'pendiente' || str === '0') return 0;

    const match = str.match(/Folio\s*(\d+)/i);
    if (match && match[1]) {
      const parsed = parseInt(match[1], 10);
      if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) return parsed;
    }

    const simpleParsed = parseInt(str.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(simpleParsed) && simpleParsed >= 0 && simpleParsed <= 100) {
      return simpleParsed;
    }
  }

  return 0;
};

/**
 * Determina si el trabajo recepcional tiene un folio asignado (mayor a 0).
 */
export const tieneFolioAsignado = (
  trabajo?: Partial<TrabajoRecepcional> | null
): boolean => {
  return extraerNumeroFolio(trabajo) > 0;
};

/**
 * Formatea el folio para visualización amigable en tablas y vistas de detalle.
 * Ej: "Tomo 1 / Folio 3" o "Sin asignar"
 */
export const formatFolioDisplay = (
  trabajo?: Partial<TrabajoRecepcional> | null
): string => {
  if (!trabajo) return 'Sin asignar';

  const fNum = extraerNumeroFolio(trabajo);
  if (fNum <= 0) return 'Sin asignar';

  const tNum = extraerTomo(trabajo);
  return `Tomo ${tNum} / Folio ${fNum}`;
};

/**
 * Formato concatenado estándar para almacenamiento o visualización en libro:
 * Ej: "Tomo 1 - Folio 3" o "Pendiente"
 */
export const formatFolioString = (
  tomo?: number | null,
  numeroFolio?: number | null
): string => {
  const f = numeroFolio !== undefined && numeroFolio !== null ? Number(numeroFolio) : 0;
  if (f <= 0) return 'Pendiente';
  const t = tomo !== undefined && tomo !== null && Number(tomo) >= 1 ? Number(tomo) : 1;
  return `Tomo ${t} - Folio ${f}`;
};
