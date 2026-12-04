import { expect, test } from '@playwright/test';
import {
  E2E_ACCOUNTS,
  abrirDetallePorBusqueda,
  loginUi,
  logoutUi,
  resetTestDatabaseE2E,
  selectSearchableOption,
} from './helpers/e2eHelpers';

test.describe('ENT-02 E2E: CU-01 Registro, Conflictos y CU-02 Envío a Recepción (CP05–CP17)', () => {
  test.beforeAll(() => {
    resetTestDatabaseE2E();
  });

  test('CP07 [CU-01 FA-01]: cancelar registro antes de guardar descarta el borrador', async ({
    page,
  }) => {
    await loginUi(page, E2E_ACCOUNTS.PROFESOR_GRUPOS);
    await page.getByRole('button', { name: /registrar trabajo recepcional/i }).click();

    await page
      .getByPlaceholder(/título oficial del trabajo recepcional/i)
      .fill('Prueba cancelada E2E');
    await page.getByRole('button', { name: /^cancelar$/i }).click();

    await expect(
      page.getByRole('heading', { name: /registrar trabajo recepcional/i })
    ).toHaveCount(0);
    await expect(page.locator('tbody')).not.toContainText('Prueba cancelada E2E');
  });

  test('CP05, CP09 y CP10 [CU-01 FN, FA-02b, FA-02c RN-02]: registra borrador válido y detecta conflictos de recinto y carrera en tiempo real', async ({
    page,
  }) => {
    await loginUi(page, E2E_ACCOUNTS.PROFESOR_GRUPOS);
    await page.getByRole('button', { name: /registrar trabajo recepcional/i }).click();

    await page
      .getByPlaceholder(/título oficial del trabajo recepcional/i)
      .fill('Sistema de apoyo a tutorías FEI');

    // Fecha y horas (Auditorio FEI por defecto)
    await page.locator('input[type="date"]').fill('2026-12-10');
    const timeInputs = page.locator('input[type="time"]');
    await timeInputs.nth(0).fill('10:00');
    await timeInputs.nth(1).fill('11:00');

    // Estudiante del grupo NRC 44810 (zs22010004)
    await selectSearchableOption(
      page,
      /buscar estudiante 1 por nombre o matrícula/i,
      'zs22010004'
    );

    // Director ya viene preasignado (0016); completar Secretario y Vocal obligatorios
    await selectSearchableOption(page, /seleccionar secretario/i, 'Muñoz');
    await selectSearchableOption(page, /seleccionar vocal/i, 'Ochoa');

    await page.getByRole('button', { name: /guardar trabajo recepcional/i }).click();
    await expect(page.getByText(/trabajo registrado correctamente/i)).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('tbody')).toContainText('Sistema de apoyo a tutorías FEI');

    // CP09: Conflicto en el mismo recinto (Auditorio FEI) con otra carrera (Ciencia de Datos = 2)
    await page.getByRole('button', { name: /registrar trabajo recepcional/i }).click();
    const selects = page.locator('form select');
    await selects.nth(0).selectOption('2');
    await page.locator('input[type="date"]').fill('2026-12-10');
    await page.locator('input[type="time"]').nth(0).fill('10:30');
    await page.locator('input[type="time"]').nth(1).fill('11:30');
    await expect(page.getByText(/conflicto de espacio/i)).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('button', { name: /guardar trabajo recepcional/i })).toBeDisabled();

    // CP10: Conflicto por misma licenciatura (Ing. de Software = 1) simultánea en recinto distinto (Salon Murales = 3)
    await selects.nth(0).selectOption('1');
    await selects.nth(2).selectOption('3');
    await page.locator('input[type="time"]').nth(0).fill('10:00');
    await page.locator('input[type="time"]').nth(1).fill('11:00');
    await expect(page.getByText(/conflicto de carrera simultánea/i)).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByRole('button', { name: /guardar trabajo recepcional/i })).toBeDisabled();

    await page.getByRole('button', { name: /^cancelar$/i }).click();
  });

  test('CP13 [CU-01 RN-01]: profesor sin grupo activo en periodo vigente tiene bloqueado registrar borradores', async ({
    page,
  }) => {
    await loginUi(page, E2E_ACCOUNTS.PROFESOR_SIN_GRUPO);
    await expect(page.getByText(/sin grupos asignados en el periodo actual/i)).toBeVisible();
    await expect(
      page.getByRole('button', { name: /registrar trabajo recepcional/i })
    ).toHaveCount(0);
    await expect(
      page.getByText(/no cuenta con permisos o grupos activos para registrar trabajos recepcionales/i)
    ).toBeVisible();
  });

  test('CP14 [CU-01 EX-01]: error de conexión al registrar conserva ventana y datos capturados', async ({
    page,
  }) => {
    await loginUi(page, E2E_ACCOUNTS.PROFESOR_GRUPOS);
    await page.getByRole('button', { name: /registrar trabajo recepcional/i }).click();

    await page
      .getByPlaceholder(/título oficial del trabajo recepcional/i)
      .fill('Borrador ante corte de red CP14');
    await page.locator('input[type="date"]').fill('2026-12-18');
    await page.locator('input[type="time"]').nth(0).fill('15:00');
    await page.locator('input[type="time"]').nth(1).fill('16:00');
    await selectSearchableOption(
      page,
      /buscar estudiante 1 por nombre o matrícula/i,
      'zs22010005'
    );
    await selectSearchableOption(page, /seleccionar secretario/i, 'Muñoz');
    await selectSearchableOption(page, /seleccionar vocal/i, 'Ochoa');

    await page.route('**/api/trabajos', async (route) => {
      if (route.request().method() === 'POST') {
        await route.abort('failed');
      } else {
        await route.continue();
      }
    });

    await page.getByRole('button', { name: /guardar trabajo recepcional/i }).click();

    await expect(page.getByText(/error al registrar trabajo|error al guardar/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page.getByPlaceholder(/título oficial del trabajo recepcional/i)
    ).toHaveValue('Borrador ante corte de red CP14');
  });

  test('CP16, CP17 y CP15 [CU-02 FA-01, EX-01, FN]: cancelar envío, fallo de conexión y envío válido de borrador a recepción', async ({
    page,
  }) => {
    await loginUi(page, E2E_ACCOUNTS.PROFESOR_GRUPOS);
    await abrirDetallePorBusqueda(page, 'Sistema de apoyo a tutorías FEI');

    // CP16: cancelar envío
    await page.getByRole('button', { name: /enviar a recepción/i }).click();
    await expect(page.getByText(/enviar a recepción de documentos/i)).toBeVisible();
    await page.getByRole('button', { name: /^cancelar$/i }).click();
    await expect(page.getByRole('button', { name: /enviar a recepción/i })).toBeVisible();

    // CP17: error de conexión al enviar
    await page.route('**/api/trabajos/*/enviar', async (route) => {
      await route.abort('failed');
    });
    await page.getByRole('button', { name: /enviar a recepción/i }).click();
    await page.getByRole('button', { name: /^enviar$/i }).click();
    await expect(page.getByText(/no se pudo enviar el trabajo/i)).toBeVisible({
      timeout: 5000,
    });
    await page.unroute('**/api/trabajos/*/enviar');

    // CP15: envío exitoso
    await page.getByRole('button', { name: /enviar a recepción/i }).click();
    await page.getByRole('button', { name: /^enviar$/i }).click();
    await expect(
      page.getByText(/trabajo enviado a recepción de documentos/i)
    ).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /^cerrar$/i }).last().click();
    await logoutUi(page);

    // Verificar también que el profesor 0005 visualiza en pantalla su borrador semilla 112 (INC-006)
    await loginUi(page, E2E_ACCOUNTS.PROFESOR_BORRADOR);
    await expect(
      page.locator('tbody tr').filter({ hasText: 'Business Intelligence' }).first()
    ).toBeVisible({ timeout: 10000 });
    await logoutUi(page);
  });
});
