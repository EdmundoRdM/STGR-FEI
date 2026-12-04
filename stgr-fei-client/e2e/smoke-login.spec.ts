import { expect, test } from '@playwright/test';

const SEED_USER_EMAIL = process.env.E2E_USER_EMAIL || 'zoylomr@uv.mx';
const SEED_USER_PASSWORD = process.env.E2E_USER_PASSWORD || 'Password123!';

test.describe('SGTR-FEI Smoke Login E2E', () => {
  test('renderiza la pantalla de login e inicia sesión exitosamente contra sgtr_fei_test', async ({
    page,
    request,
  }) => {
    const healthResponse = await request.get('http://localhost:3000/api/health');
    expect(healthResponse.ok()).toBeTruthy();

    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);

    await expect(
      page.getByRole('heading', {
        name: /sistema de gestión de trabajos\s*recepcionales/i,
      })
    ).toBeVisible();

    const emailInput = page.getByLabel(/^correo institucional:$/i);
    const passwordInput = page.getByLabel(/^contraseña:$/i);
    const submitButton = page.getByRole('button', { name: /iniciar sesión/i });

    await expect(emailInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
    await expect(submitButton).toBeEnabled();

    await emailInput.fill(SEED_USER_EMAIL);
    await passwordInput.fill(SEED_USER_PASSWORD);
    await submitButton.click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('button', { name: /cerrar sesión/i })).toBeVisible();
  });
});
