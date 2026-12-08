import { describe, expect, it } from 'vitest';
import { ApiClientError } from '@/services/api/apiClient';
import {
  describirOrigenVigencia,
  extraerErrorPeriodo,
  formatearFechaPeriodo,
  formatearRangoFechasPeriodo,
  hasPeriodoValidationErrors,
  normalizarFechaInput,
  validarFormularioPeriodo,
} from '@/domain/models/periodo.types';

describe('periodo.types — validadores y utilidades de dominio', () => {
  it('valida un formulario correcto sin errores', () => {
    const errors = validarFormularioPeriodo({
      Nomenclatura: 'Febrero - Julio 2027',
      Fecha_inicio: '2027-02-01',
      Fecha_fin: '2027-07-31',
      Activo: true,
    });

    expect(hasPeriodoValidationErrors(errors)).toBe(false);
    expect(errors).toEqual({});
  });

  it('rechaza nomenclatura vacía, menor a 3 caracteres o mayor a 80', () => {
    const emptyErr = validarFormularioPeriodo({
      Nomenclatura: '   ',
      Fecha_inicio: '2027-02-01',
      Fecha_fin: '2027-07-31',
      Activo: true,
    });
    expect(emptyErr.Nomenclatura).toMatch(/obligatoria/i);

    const shortErr = validarFormularioPeriodo({
      Nomenclatura: 'AB',
      Fecha_inicio: '2027-02-01',
      Fecha_fin: '2027-07-31',
      Activo: true,
    });
    expect(shortErr.Nomenclatura).toMatch(/al menos 3/i);

    const longErr = validarFormularioPeriodo({
      Nomenclatura: 'P'.repeat(81),
      Fecha_inicio: '2027-02-01',
      Fecha_fin: '2027-07-31',
      Activo: true,
    });
    expect(longErr.Nomenclatura).toMatch(/no debe exceder 80/i);
  });

  it('rechaza Fecha_fin igual o anterior a Fecha_inicio', () => {
    const sameDateErr = validarFormularioPeriodo({
      Nomenclatura: 'Periodo Prueba',
      Fecha_inicio: '2027-02-01',
      Fecha_fin: '2027-02-01',
      Activo: true,
    });
    expect(sameDateErr.Fecha_fin).toMatch(/posterior/i);

    const earlierErr = validarFormularioPeriodo({
      Nomenclatura: 'Periodo Prueba',
      Fecha_inicio: '2027-07-31',
      Fecha_fin: '2027-02-01',
      Activo: true,
    });
    expect(earlierErr.Fecha_fin).toMatch(/posterior/i);
  });

  it('normaliza y formatea fechas y orígenes de vigencia sin desfase de zona horaria', () => {
    expect(normalizarFechaInput('2026-08-01T00:00:00.000Z')).toBe('2026-08-01');
    expect(formatearFechaPeriodo('2026-08-01')).toBe('01 ago 2026');
    expect(formatearRangoFechasPeriodo('2026-08-01', '2027-01-31')).toBe(
      '01 ago 2026 — 31 ene 2027'
    );
    expect(describirOrigenVigencia('RANGO_FECHAS')).toMatch(/rango/i);
    expect(describirOrigenVigencia('MAS_RECIENTE')).toMatch(/reciente/i);
    expect(describirOrigenVigencia(null)).toMatch(/sin periodo/i);
  });

  it('extrae errores de ApiClientError y respuestas 409 con referencias', () => {
    const apiErr = new ApiClientError('Periodo con cursos asociados', 409, undefined, {
      error: 'CONFLICTO_REFERENCIAS',
      detalle: 'El periodo tiene 3 grupos asociados.',
      tieneReferencias: true,
      totalCursos: 3,
    });

    const parsedApiErr = extraerErrorPeriodo(apiErr);
    expect(parsedApiErr).toEqual({
      message: 'El periodo tiene 3 grupos asociados.',
      status: 409,
      tieneReferencias: true,
      totalCursos: 3,
    });

    const axiosLikeErr = {
      response: {
        status: 400,
        data: { error: 'Validación fallida', detalle: 'Nomenclatura duplicada' },
      },
    };
    expect(extraerErrorPeriodo(axiosLikeErr)).toEqual({
      message: 'Nomenclatura duplicada',
      status: 400,
      tieneReferencias: false,
      totalCursos: 0,
    });
  });
});
