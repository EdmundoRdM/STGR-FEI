const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const SecretariaGrupo = require('./SecretariaGrupo');
const Academico = require('./Academico');
const TrabajoRecepcional = require('./TrabajoRecepcional');

const BitacoraAcciones = sequelize.define('BitacoraAcciones', {
    IdAccion: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    Nombreaccion: {
        type: DataTypes.STRING,
        allowNull: false
    },
    Fecha: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    },
    Numero_Personal: {
        type: DataTypes.STRING,
        allowNull: true
    },
    Id_TrabajoR: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    Detalles: {
        type: DataTypes.TEXT,
        allowNull: true
    }
}, {
    tableName: 'Bitacora_Acciones',
    timestamps: false,
    indexes: [
        {
            name: 'idx_bitacora_fecha_id',
            fields: ['Fecha', 'IdAccion']
        },
        {
            name: 'idx_bitacora_trabajo',
            fields: ['Id_TrabajoR']
        },
        {
            name: 'idx_bitacora_personal',
            fields: ['Numero_Personal']
        }
    ]
});

// constraints: false permite auditar en Bitacora_Acciones tanto a SecretariaGrupo como a Academico (RNF-03 / RF-08)
SecretariaGrupo.hasMany(BitacoraAcciones, { foreignKey: 'Numero_Personal', constraints: false });
BitacoraAcciones.belongsTo(SecretariaGrupo, { foreignKey: 'Numero_Personal', constraints: false });

Academico.hasMany(BitacoraAcciones, { foreignKey: 'Numero_Personal', constraints: false });
BitacoraAcciones.belongsTo(Academico, { foreignKey: 'Numero_Personal', constraints: false });

TrabajoRecepcional.hasMany(BitacoraAcciones, { foreignKey: 'Id_TrabajoR' });
BitacoraAcciones.belongsTo(TrabajoRecepcional, { foreignKey: 'Id_TrabajoR' });

module.exports = BitacoraAcciones;
