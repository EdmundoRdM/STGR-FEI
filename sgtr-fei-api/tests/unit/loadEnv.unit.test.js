import { describe, it, expect } from 'vitest';
import loadEnvModule from '../../src/config/loadEnv.js';

const { loadEnv, assertTestDbIsolation, TEST_DB_NAME } = loadEnvModule;

describe('Configuración de entorno aislado de pruebas (loadEnv)', () => {
    it('carga .env.test cuando NODE_ENV es test y apunta estrictamente a sgtr_fei_test', () => {
        loadEnv();
        expect(process.env.NODE_ENV).toBe('test');
        expect(process.env.DB_NAME).toBe(TEST_DB_NAME);
        expect(process.env.DB_NAME).toBe('sgtr_fei_test');
        expect(process.env.DB_PORT).toBe('3307');
        expect(Number(process.env.LOGIN_RATE_LIMIT_MAX)).toBeGreaterThanOrEqual(500);
        expect(Number(process.env.API_RATE_LIMIT_MAX)).toBeGreaterThanOrEqual(5000);
    });

    it('lanza error inmediato si NODE_ENV=test intenta apuntar a sgtr_db u otro esquema', () => {
        const dbOriginal = process.env.DB_NAME;
        try {
            process.env.DB_NAME = 'sgtr_db';
            expect(() => assertTestDbIsolation()).toThrow(/sgtr_fei_test/);
        } finally {
            process.env.DB_NAME = dbOriginal;
        }
    });
});
