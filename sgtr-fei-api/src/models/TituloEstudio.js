const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const TituloEstudio = sequelize.define('TituloEstudio', {
    Id_Titulo: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    NombreTitulo: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    Abreviatura: {
        type: DataTypes.STRING,
        allowNull: true
    }
}, {
    tableName: 'Titulo_Estudio',
    timestamps: false
});

module.exports = TituloEstudio;

