const { DataTypes } = require('sequelize');
const sequelize = require('../../../config/database');
const PeriodosEscolares = require('../../../models/Periodos_Escolares');

let migracionPromesa = null;

const ejecutarMigracionPeriodos = async () => {
    const queryInterface = sequelize.getQueryInterface();
    let columnas;

    try {
        columnas = await queryInterface.describeTable('Periodos_Escolares');
    } catch {
        await PeriodosEscolares.sync();
        columnas = await queryInterface.describeTable('Periodos_Escolares');
    }

    if (!columnas.Es_Vigente) {
        await queryInterface.addColumn('Periodos_Escolares', 'Es_Vigente', {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        });
    }

    if (!columnas.Activo) {
        await queryInterface.addColumn('Periodos_Escolares', 'Activo', {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true
        });
    }
};

const asegurarEsquemaPeriodos = async ({ force = false } = {}) => {
    if (force || !migracionPromesa) {
        migracionPromesa = ejecutarMigracionPeriodos().catch((err) => {
            migracionPromesa = null;
            throw err;
        });
    }
    return migracionPromesa;
};

module.exports = {
    asegurarEsquemaPeriodos
};
