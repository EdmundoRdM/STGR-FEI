import { expect, test } from '@playwright/test';
import {
  E2E_ACCOUNTS,
  abrirDetallePorBusqueda,
  loginUi,
  logoutUi,
  resetTestDatabaseE2E,
} from './helpers/e2eHelpers';

test.describe('ENT-02 E2E: Autenticación y Control de Acceso (CP01–CP04)', () => {
  test.beforeAll(() => {
    resetTestDatabaseE2E();
  });

  test('CP01 [RF-01 FN]: inicio de sesión por rol muestra vistas y opciones autorizadas', async ({
    page,
  }) => {
    // Profesor
    await loginUi(page, E2E_ACCOUNTS.PROFESOR_GRUPOS);
    await expect(
      page.getByRole('button', { name: /registrar trabajo recepcional/i })
    ).toBeVisible();
    await logoutUi(page);

    // Secretaría de Grupo
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_GRUPO);
    await expect(
      page.getByRole('button', { name: /registrar trabajo recepcional/i })
    ).toHaveCount(0);
    await expect(page.getByRole('tab', { name: /en recepción/i })).toBeVisible();
    await logoutUi(page);

    // Secretaría Académica
    await loginUi(page, E2E_ACCOUNTS.SECRETARIA_ACADEMICA);
    await expect(
      page.getByRole('button', { name: /registrar trabajo recepcional/i })
    ).toHaveCount(0);
    await expect(page.getByRole('tab', { name: /pendiente de validación/i })).toBeVisible();
  });

  test('CP02 [RF-01 FA]: rechaza credenciales incorrectas sin iniciar sesión', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByLabel(/^correo institucional:$/i).fill(E2E_ACCOUNTS.PROFESOR_GRUPOS);
    await page.getByLabel(/^contraseña:$/i).fill('ClaveIncorrecta1!');
    await page.getByRole('button', { name: /iniciar sesión/i }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText(/error al iniciar sesión|credenciales/i).first()).toBeVisible();
  });

  test('CP03 [RNF-01]: bloquea rutas protegidas sin sesión y redirige a /login', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);

    await page.goto('/trabajos');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('CP04 [RNF-01]: profesor y jefe de carrera no ven opciones de validar ni finalizar en trabajos 102 y 101', async ({
    page,
  }) => {
    // Profesor sin vínculo con 101/102 no puede acceder a ellos en su listado
    await loginUi(page, E2E_ACCOUNTS.PROFESOR_GRUPOS);
    await expect(page.locator('tbody')).not.toContainText('Arquitectura de microservicios');
    await expect(page.locator('tbody')).not.toContainText('residencias profesionales en la FEI');
    await logoutUi(page);

    // Jefe de Carrera (lizhernandez@uv.mx) ve los trabajos de Ing. Software, pero sin botones de validar/finalizar ni editar Finalizado
    await loginUi(page, E2E_ACCOUNTS.JEFE_CARRERA);
    await page.getByRole('tab', { name: /^todos/i }).click();

    await abrirDetallePorBusqueda(page, 'Arquitectura de microservicios');
    await expect(page.getByRole('button', { name: /validar trabajo/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /finalizar trabajo/i })).toHaveCount(0);
    await page.getByRole('button', { name: /^cerrar$/i }).click();

    await abrirDetallePorBusqueda(page, 'residencias profesionales en la FEI');
    await expect(page.getByRole('button', { name: /finalizar trabajo/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^editar$/i })).toHaveCount(0);
  });
});
