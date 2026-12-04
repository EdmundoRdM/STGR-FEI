import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import {
  E2E_ACCOUNTS,
  abrirDetallePorBusqueda,
  loginUi,
  logoutUi,
  resetTestDatabaseE2E,
} from './helpers/e2eHelpers';

test.describe('ENT-02 E2E: CU-06 Edición Finalizado, CU-07 Finalización, CU-08 Constancia PDF y RNF-06 (CP34–CP47)', () => {
  test.beforeAll(() => {
    resetTestDatabaseE2E();
  });

  test('CP34 [CU-06 FN-c RN-05]: en Finalizado (101) Secretaría de Grupo no puede editar y Secretaría Académica sí', async ({
    page,
  }) => {
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_GRUPO);
    await abrirDetallePorBusqueda(page, 'residencias profesionales en la FEI');
    await expect(page.getByRole('button', { name: /^editar$/i })).toHaveCount(0);
    await page.getByRole('button', { name: /^cerrar$/i }).click();
    await logoutUi(page);

    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_ACADEMICA);
    await abrirDetallePorBusqueda(page, 'residencias profesionales en la FEI');
    await expect(page.getByRole('button', { name: /^editar$/i })).toBeVisible();
  });

  test('CP41, CP40 y CP39 [CU-07 FA-02a, FA-01, FN]: valida rango de folios, cancela y finaliza el trabajo 114 con Tomo 1 Folio 3', async ({
    page,
  }) => {
    // Validar primero 114 con Secretaría Académica para tenerlo en estado Validado
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_ACADEMICA);
    await abrirDetallePorBusqueda(page, 'Análisis de supervivencia multivariado');
    await page.getByRole('button', { name: /validar trabajo/i }).click();
    await page.getByRole('button', { name: /^validar$/i }).click();
    await expect(page.getByText(/trabajo validado exitosamente/i)).toBeVisible({
      timeout: 10000,
    });
    await page.getByRole('button', { name: /^cerrar$/i }).click();
    await logoutUi(page);

    // Finalizar con Secretaría de Grupo
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_GRUPO);
    await abrirDetallePorBusqueda(page, 'Análisis de supervivencia multivariado');
    await page.getByRole('button', { name: /finalizar trabajo/i }).click();

    const inputFolio = page.getByPlaceholder('0 para pendiente');
    const btnFinalizarSubmit = page
      .locator('form')
      .getByRole('button', { name: /finalizar trabajo/i });

    // CP41: Folio 0 y Folio 101 bloqueados
    await inputFolio.fill('0');
    await expect(
      page.getByText(/folio oficial de acta debe ser un número entre 1 y 100/i)
    ).toBeVisible();
    await expect(btnFinalizarSubmit).toBeDisabled();

    await inputFolio.fill('101');
    await expect(
      page.getByText(/folio oficial de acta debe ser un número entre 1 y 100/i)
    ).toBeVisible();
    await expect(btnFinalizarSubmit).toBeDisabled();

    // CP40: cancelar
    await page.getByRole('button', { name: /^cancelar$/i }).click();
    await expect(page.getByRole('button', { name: /finalizar trabajo/i })).toBeVisible();

    // CP39: finalizar con Tomo 1, Folio 3 y APROBADA POR UNANIMIDAD
    await page.getByRole('button', { name: /finalizar trabajo/i }).click();
    await inputFolio.fill('3');
    await page.locator('form select').selectOption('APROBADA POR UNANIMIDAD');
    await expect(btnFinalizarSubmit).toBeEnabled({ timeout: 5000 });
    await btnFinalizarSubmit.click();

    await expect(page.getByText(/trabajo finalizado exitosamente/i)).toBeVisible({
      timeout: 10000,
    });
  });

  test('CP46 FA-02 y CP44 [CU-08 FN, RNF-06]: cancela y luego genera y descarga constancia PDF del trabajo 101 en menos de 15s', async ({
    page,
  }) => {
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_GRUPO);
    await abrirDetallePorBusqueda(page, 'residencias profesionales en la FEI');

    const btnConstancia = page.getByRole('button', { name: /constancia pdf/i }).first();
    await expect(btnConstancia).toBeVisible();

    // CP46 FA-02: cancelar confirmación de constancia
    await btnConstancia.click();
    await expect(page.getByText(/Zoylo Morales Romero/i)).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: /^cancelar$/i }).click();

    // CP44: confirmar y validar descarga de PDF < 15s
    await btnConstancia.click();
    const inicio = Date.now();
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      page.getByRole('button', { name: /generar constancia/i }).click(),
    ]);
    const duracionMs = Date.now() - inicio;

    expect(download.suggestedFilename()).toMatch(/^Constancia_.*\.pdf$/i);
    const filePath = await download.path();
    expect(filePath).toBeTruthy();
    const stats = fs.statSync(filePath!);
    expect(stats.size).toBeGreaterThan(1000);
    expect(duracionMs).toBeLessThan(15000);

    await expect(page.getByText(/constancia generada exitosamente/i)).toBeVisible({
      timeout: 10000,
    });
  });

  test('CP47 [RNF-06]: carga de listado principal y filtros por estado y carrera en pantalla responde en menos de 15s', async ({
    page,
  }) => {
    const inicio = Date.now();
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_ACADEMICA);
    await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 15000 });

    await page.getByRole('tab', { name: /finalizado/i }).click();
    await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 15000 });

    await page.getByLabel(/filtrar trabajos por licenciatura/i).selectOption('1');
    await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 15000 });

    const duracionMs = Date.now() - inicio;
    expect(duracionMs).toBeLessThan(15000);
  });
});
