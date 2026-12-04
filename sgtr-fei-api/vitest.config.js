const { defineConfig } = require('vitest/config');

// Vitest 5: las opciones de pool (antes poolOptions.forks.singleFork) son opciones de primer nivel.
// fileParallelism: false y maxWorkers: 1 garantizan ejecución secuencial sobre MySQL (sgtr_fei_test).
module.exports = defineConfig({
    test: {
        environment: 'node',
        pool: 'forks',
        fileParallelism: false,
        maxWorkers: 1,
        setupFiles: ['./src/config/forceTestEnv.js'],
        include: ['tests/**/*.test.js'],
        testTimeout: 20000,
        hookTimeout: 20000
    }
});
