import { expect, test } from '@playwright/test';
import {
  E2E_ACCOUNTS,
  abrirDetallePorBusqueda,
  loginUi,
  logoutUi,
  resetTestDatabaseE2E,
} from './helpers/e2eHelpers';

test.describe('ENT-02 E2E: CU-03 Recepción Documental, CU-04 Validación y CU-05 Rechazos (CP18–CP30)', () => {
  test.beforeAll(() => {
    resetTestDatabaseE2E();
  });

  test('CP19 y CP23 [CU-03 FA-01, EX-01 RN-03]: entrega parcial (3/5) mantiene bloqueado Enviar a validación y maneja error de conexión al guardar', async ({
    page,
  }) => {
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_GRUPO);
    await abrirDetallePorBusqueda(page, 'Zero Trust en redes');

    await page.getByRole('button', { name: /administrar documentos/i }).click();
    await expect(page.getByText(/progreso de documentación global/i)).toBeVisible();

    const checkboxes = page.locator('input[type="checkbox"]');
    await expect(checkboxes).toHaveCount(5);

    // Marcar 3 de 5 documentos (60%)
    for (let i = 0; i < 3; i++) {
      await checkboxes.nth(i).check();
    }
    await expect(page.getByText(/3 de 5 documentos entregados \(60%\)/i)).toBeVisible();

    await page.getByRole('button', { name: /guardar documentación/i }).click();
    await expect(page.getByText(/documentación actualizada/i)).toBeVisible({ timeout: 10000 });

    // CP23: simular caída de servidor al marcar un documento adicional y guardar
    await checkboxes.nth(3).check();
    await page.route('**/api/trabajos/*/documentos/lote', async (route) => {
      await route.abort('failed');
    });
    await page.getByRole('button', { name: /guardar documentación/i }).click();
    await expect(page.getByText(/error al guardar documentos/i)).toBeVisible({ timeout: 5000 });
    await page.unroute('**/api/trabajos/*/documentos/lote');

    await page.getByRole('button', { name: /^cerrar$/i }).last().click();
    await expect(page.getByRole('button', { name: /enviar a validación/i })).toBeDisabled();
  });

  test('CP18 y CP22 [CU-03 FN, FA-03]: completa 5/5 documentos del trabajo 103, cancela confirmación y luego envía a validación', async ({
    page,
  }) => {
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_GRUPO);
    await abrirDetallePorBusqueda(page, 'Aplicación móvil multiplataforma');

    await page.getByRole('button', { name: /administrar documentos/i }).click();
    const checkboxes = page.locator('input[type="checkbox"]');
    await expect(checkboxes).toHaveCount(5);

    for (let i = 0; i < 5; i++) {
      if (!(await checkboxes.nth(i).isChecked())) {
        await checkboxes.nth(i).check();
      }
    }

    await expect(page.getByText(/5 de 5 documentos entregados \(100%\)/i)).toBeVisible();
    await expect(page.getByText(/¡documentación completa!/i)).toBeVisible();

    await page.getByRole('button', { name: /guardar documentación/i }).click();
    await expect(page.getByText(/documentación actualizada/i)).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /^cerrar$/i }).last().click();

    const btnEnviarValidacion = page.getByRole('button', { name: /enviar a validación/i });
    await expect(btnEnviarValidacion).toBeEnabled({ timeout: 10000 });

    // CP22: cancelar envío en el diálogo
    await btnEnviarValidacion.click();
    await expect(page.getByText(/enviar a validación de la facultad/i)).toBeVisible();
    await page.getByRole('button', { name: /^cancelar$/i }).click();
    await expect(btnEnviarValidacion).toBeVisible();

    // CP18: confirmar envío a validación
    await btnEnviarValidacion.click();
    await page
      .locator('div.fixed')
      .filter({ has: page.getByRole('heading', { name: /enviar a validación de la facultad/i }) })
      .getByRole('button', { name: /^enviar a validación$/i })
      .click();
    await expect(
      page.getByText(/expediente enviado a la secretaría de la facultad para su validación/i)
    ).toBeVisible({ timeout: 10000 });
  });

  test('CP27 y CP30 [CU-05 FN-a, FA-02 RN-06]: valida motivo mínimo (<5 caracteres) y rechaza trabajo 109 hacia Borrador visible para el profesor', async ({
    page,
  }) => {
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_GRUPO);
    await abrirDetallePorBusqueda(page, 'Zero Trust en redes');

    await page.getByRole('button', { name: /^rechazar$/i }).click();

    // CP30: motivo corto "Mal"
    await page.getByLabel(/motivo del rechazo/i).fill('Mal');
    await page.locator('form').getByRole('button', { name: /^rechazar$/i }).click();
    await expect(page.getByText(/al menos 5 caracteres descriptivos/i)).toBeVisible();

    // CP27: motivo válido
    const motivo = 'Falta firma en el oficio de autorización';
    await page.getByLabel(/motivo del rechazo/i).fill(motivo);
    await page.locator('form').getByRole('button', { name: /^rechazar$/i }).click();
    await page.getByRole('button', { name: /sí, rechazar/i }).click();

    await expect(
      page.getByRole('dialog').getByText('En borrador', { exact: true })
    ).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /^cerrar$/i }).last().click();
    await logoutUi(page);

    // Profesor titular del trabajo 109 (0013 - fcastaneda@uv.mx) ve el rechazo y observaciones
    await loginUi(page, E2E_ACCOUNTS.PROFESOR_109);
    await page.getByLabel(/filtrar trabajos por licenciatura/i).selectOption('3');
    await abrirDetallePorBusqueda(page, 'Zero Trust en redes');
    await page.getByRole('button', { name: /ver observaciones/i }).click();
    await expect(page.getByText(motivo).last()).toBeVisible();
    await page.getByRole('button', { name: /^entendido$/i }).click();
    await page.getByRole('button', { name: /^cerrar$/i }).last().click();
  });

  test('CP28 [CU-05 FN-b RN-06]: Secretaría Académica rechaza trabajo 102 a En recepción; Secretaría de Grupo lo ve y la docente titular no', async ({
    page,
  }) => {
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_ACADEMICA);
    await abrirDetallePorBusqueda(page, 'Arquitectura de microservicios');

    const motivo = 'Corregir horario de defensa en el acta';
    await page.getByRole('button', { name: /^rechazar$/i }).click();
    await page.getByLabel(/motivo del rechazo/i).fill(motivo);
    await page.locator('form').getByRole('button', { name: /^rechazar$/i }).click();
    await page.getByRole('button', { name: /sí, rechazar/i }).click();

    await expect(
      page.getByText(/observaciones de la secretaría de la facultad/i)
    ).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /^cerrar$/i }).last().click();
    await logoutUi(page);

    // Secretaría de Grupo SÍ ve la observación interna
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_GRUPO);
    await abrirDetallePorBusqueda(page, 'Arquitectura de microservicios');
    await page.getByRole('button', { name: /ver observaciones/i }).click();
    await expect(page.getByText(motivo).last()).toBeVisible();
    await page.getByRole('button', { name: /^entendido$/i }).click();
    await page.getByRole('button', { name: /^cerrar$/i }).last().click();
    await logoutUi(page);

    // Docente titular (lizhernandez@uv.mx) NO debe ver esa observación interna (RN-06)
    await loginUi(page, E2E_ACCOUNTS.JEFE_CARRERA);
    await abrirDetallePorBusqueda(page, 'Arquitectura de microservicios');
    await expect(page.getByRole('button', { name: /ver observaciones/i })).toHaveCount(0);
    await expect(page.getByText(motivo)).toHaveCount(0);
  });

  test('CP25 y CP24 [CU-04 FA-01, FN]: Secretaría Académica cancela y luego confirma validación del trabajo 114', async ({
    page,
  }) => {
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_ACADEMICA);
    await abrirDetallePorBusqueda(page, 'Análisis de supervivencia multivariado');

    // CP25: cancelar validación
    await page.getByRole('button', { name: /validar trabajo/i }).click();
    await expect(page.getByText(/confirmas la validación del trabajo/i)).toBeVisible();
    await page.getByRole('button', { name: /^cancelar$/i }).click();
    await expect(page.getByRole('button', { name: /validar trabajo/i })).toBeVisible();

    // CP24: confirmar validación
    await page.getByRole('button', { name: /validar trabajo/i }).click();
    await page.getByRole('button', { name: /^validar$/i }).click();
    await expect(page.getByText(/trabajo validado exitosamente/i)).toBeVisible({
      timeout: 10000,
    });
  });
});
