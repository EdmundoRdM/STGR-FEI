const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const TrabajoRecepcional = require('./TrabajoRecepcional');

const Notificacion = sequelize.define('Notificacion', {
    IdMensaje: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    Mensaje: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    Fecha: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW
    },
    Id_TrabajoER: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'TrabajoRecepcional',
            key: 'Id_TrabajoR'
        }
    }
}, {
    tableName: 'Notificaciones',
    timestamps: false,
    indexes: [
        {
            name: 'idx_notificacion_trabajo_fecha',
            fields: ['Id_TrabajoER', 'Fecha', 'IdMensaje']
        }
    ]
});

TrabajoRecepcional.hasMany(Notificacion, { foreignKey: 'Id_TrabajoER', sourceKey: 'Id_TrabajoR' });
Notificacion.belongsTo(TrabajoRecepcional, { foreignKey: 'Id_TrabajoER', targetKey: 'Id_TrabajoR' });

module.exports = Notificacion;
