const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const TituloEstudio = require('./TituloEstudio');

const DirectorEnTurno = sequelize.define('DirectorEnTurno', {
    Id_DirectorTurno: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    NombreCompleto: {
        type: DataTypes.STRING,
        allowNull: false
    },
    Periodo_Inicio: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    Periodo_Fin: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    Id_Titulo: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'Titulo_Estudio',
            key: 'Id_Titulo'
        }
    }
}, {
    tableName: 'Director_En_Turno',
    timestamps: false,
    indexes: [
        {
            name: 'idx_director_vigencia',
            fields: ['Periodo_Inicio', 'Periodo_Fin']
        }
    ]
});

TituloEstudio.hasMany(DirectorEnTurno, { foreignKey: 'Id_Titulo' });
DirectorEnTurno.belongsTo(TituloEstudio, { foreignKey: 'Id_Titulo' });

module.exports = DirectorEnTurno;

