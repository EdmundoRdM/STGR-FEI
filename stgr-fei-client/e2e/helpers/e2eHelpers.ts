import { execSync } from 'node:child_process';
import path from 'node:path';
import { expect, type Page } from '@playwright/test';

const API_ROOT = path.resolve(import.meta.dirname, '../../../sgtr-fei-api');

export const E2E_PASSWORD = 'Password123!';

export const E2E_ACCOUNTS = {
  DIRECTOR: 'zoylomr@uv.mx',
  SECRETARIA_ACADEMICA: 'minreyes@uv.mx',
  JEFE_CARRERA: 'lizhernandez@uv.mx',
  COORDINADOR: 'chperez@uv.mx',
  SECRETARIA_GRUPO: 'secretaria.fei@uv.mx',
  PROFESOR_GRUPOS: 'docente.random@uv.mx',
  PROFESOR_BORRADOR: 'jmendez@uv.mx',
  PROFESOR_SIN_GRUPO: 'edbenitez@uv.mx',
  PROFESOR_109: 'fcastaneda@uv.mx',
  ADMIN: 'admin.sgtr@uv.mx',
};

export function resetTestDatabaseE2E(): void {
  execSync('npm run db:test:reset', {
    cwd: API_ROOT,
    stdio: 'pipe',
    env: { ...process.env, NODE_ENV: 'test' },
  });
}

export async function loginUi(
  page: Page,
  correo: string,
  contrasenia: string = E2E_PASSWORD
): Promise<void> {
  await page.goto('/login');
  await page.getByLabel(/^correo institucional:$/i).fill(correo);
  await page.getByLabel(/^contraseña:$/i).fill(contrasenia);
  await page.getByRole('button', { name: /iniciar sesión/i }).click();
  await expect(page).toHaveURL(/\/(dashboard|admin)$/);
}

export async function logoutUi(page: Page): Promise<void> {
  await page.getByRole('button', { name: /cerrar sesión/i }).click();
  await expect(page).toHaveURL(/\/login$/);
}

export async function abrirDetallePorBusqueda(page: Page, textoBusqueda: string): Promise<void> {
  const searchInput = page.getByPlaceholder(/buscar por alumno, título o folio/i);
  await expect(searchInput).toBeVisible();
  await searchInput.fill(textoBusqueda);
  const row = page.locator('tbody tr').filter({ hasText: textoBusqueda }).first();
  await expect(row).toBeVisible({ timeout: 10000 });
  await row.getByRole('button', { name: /ver detalle/i }).click();
}

export async function selectSearchableOption(
  page: Page,
  placeholderText: string | RegExp,
  searchQuery: string
): Promise<void> {
  const trigger = page.getByText(placeholderText).first();
  await trigger.click();
  const dropdownSearch = page.getByPlaceholder(/buscar profesor o estudiante/i).last();
  await dropdownSearch.fill(searchQuery);
  const optionItem = page
    .locator('div.cursor-pointer')
    .filter({ hasText: searchQuery })
    .first();
  await expect(optionItem).toBeVisible();
  await optionItem.click();
}
