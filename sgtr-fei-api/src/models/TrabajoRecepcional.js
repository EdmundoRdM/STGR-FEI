const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Carrera = require('./Carrera');
const Lugar = require('./Lugar');
const EstadoLista = require('./EstadoLista');

const TrabajoRecepcional = sequelize.define('TrabajoRecepcional', {
    Id_TrabajoR: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    Titulo: {
        type: DataTypes.STRING,
        allowNull: false
    },
    Tomo: {
        type: DataTypes.INTEGER,
        allowNull: true,
        validate: {
            min: 1
        }
    },
    Folio: {
        type: DataTypes.INTEGER,
        allowNull: true,
        validate: {
            min: 1,
            max: 100
        }
    },
    Modalidad: {
        type: DataTypes.STRING,
        allowNull: false
    },
    Fecha_defensa: {
        type: DataTypes.DATE,
        allowNull: true
    },
    Fecha_fin_defensa: {
        type: DataTypes.DATE,
        allowNull: true
    },
    Resultado: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: 'Pendiente'
    },
    Id_Carrera: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    Id_Lugar: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    Id_Estado: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1
    },
    Fecha_Cambio_Estado: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: DataTypes.NOW
    },
    Numero_Personal_Estado: {
        type: DataTypes.STRING(50),
        allowNull: true
    }
}, {
    tableName: 'TrabajoRecepcional',
    timestamps: false,
    indexes: [
        {
            name: 'idx_trabajo_lugar_fechas',
            fields: ['Id_Lugar', 'Fecha_defensa', 'Fecha_fin_defensa']
        },
        {
            name: 'idx_trabajo_carrera_fechas',
            fields: ['Id_Carrera', 'Fecha_defensa', 'Fecha_fin_defensa']
        },
        {
            name: 'uq_trabajo_carrera_tomo_folio',
            unique: true,
            fields: ['Id_Carrera', 'Tomo', 'Folio']
        },
        {
            name: 'idx_trabajo_estado_carrera',
            fields: ['Id_Estado', 'Id_Carrera']
        },
        {
            name: 'idx_trabajo_fecha_defensa',
            fields: ['Fecha_defensa']
        }
    ]
});

Carrera.hasMany(TrabajoRecepcional, { foreignKey: 'Id_Carrera' });
TrabajoRecepcional.belongsTo(Carrera, { foreignKey: 'Id_Carrera' });

Lugar.hasMany(TrabajoRecepcional, { foreignKey: 'Id_Lugar' });
TrabajoRecepcional.belongsTo(Lugar, { foreignKey: 'Id_Lugar' });

EstadoLista.hasMany(TrabajoRecepcional, { foreignKey: 'Id_Estado' });
TrabajoRecepcional.belongsTo(EstadoLista, { foreignKey: 'Id_Estado' });

module.exports = TrabajoRecepcional;