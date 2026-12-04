const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const API_ROOT = path.resolve(__dirname, '../..');
const TEST_DB_NAME = 'sgtr_fei_test';

let loadedForMode = null;

/**
 * Valida estrictamente que en modo test jamás se apunte a una base distinta de sgtr_fei_test.
 */
const assertTestDbIsolation = () => {
    if (process.env.NODE_ENV === 'test' && process.env.DB_NAME !== TEST_DB_NAME) {
        throw new Error(
            `[SEGURIDAD ENTORNOS] Abortando ejecución: cuando NODE_ENV='test', DB_NAME debe ser estrictamente '${TEST_DB_NAME}' (recibido: '${process.env.DB_NAME || 'undefined'}').`
        );
    }
};

/**
 * Carga de manera idempotente .env.test (con override: true) cuando NODE_ENV === 'test',
 * o .env en cualquier otro modo, aplicando el candado de aislamiento sobre sgtr_fei_test.
 */
const loadEnv = () => {
    const currentMode = process.env.NODE_ENV === 'test' ? 'test' : (process.env.NODE_ENV || 'development');

    if (loadedForMode !== currentMode) {
        const isTest = currentMode === 'test';
        const envFileName = isTest ? '.env.test' : '.env';
        const envPath = path.join(API_ROOT, envFileName);

        if (fs.existsSync(envPath)) {
            dotenv.config({
                path: envPath,
                override: isTest,
                quiet: true
            });
        } else {
            dotenv.config({ quiet: true });
        }

        loadedForMode = process.env.NODE_ENV === 'test' ? 'test' : (process.env.NODE_ENV || 'development');
    }

    assertTestDbIsolation();
    return process.env;
};

loadEnv();

module.exports = {
    loadEnv,
    assertTestDbIsolation,
    TEST_DB_NAME
};
