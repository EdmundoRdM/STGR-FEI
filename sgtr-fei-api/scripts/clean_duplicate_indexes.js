const sequelize = require('../src/config/database');

async function cleanDuplicateIndexes() {
    try {
        await sequelize.authenticate();
        console.log('Conectado a la base de datos.');

        const [results] = await sequelize.query(`
            SELECT DISTINCT TABLE_NAME, INDEX_NAME 
            FROM information_schema.STATISTICS 
            WHERE TABLE_SCHEMA = DATABASE() 
              AND INDEX_NAME REGEXP '_[0-9]+$'
        `);

        console.log(`Se encontraron ${results.length} índices duplicados para eliminar.`);

        for (const row of results) {
            const { TABLE_NAME, INDEX_NAME } = row;
            try {
                console.log(`Eliminando índice ${INDEX_NAME} de la tabla ${TABLE_NAME}...`);
                await sequelize.query(`ALTER TABLE \`${TABLE_NAME}\` DROP INDEX \`${INDEX_NAME}\``);
            } catch (err) {
                console.error(`Error al eliminar índice ${INDEX_NAME} de ${TABLE_NAME}:`, err.message);
            }
        }

        console.log('Limpieza de índices duplicados completada.');
    } catch (error) {
        console.error('Error general durante la limpieza:', error);
    } finally {
        await sequelize.close();
    }
}

cleanDuplicateIndexes();
