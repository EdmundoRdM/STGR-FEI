const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Carrera = require('./Carrera');
const PeriodosEscolares = require('./Periodos_Escolares');

const CursoER = sequelize.define('CursoER', {
    Id_Curso: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    NRC: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    Nombre: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'Experiencia Recepcional'
    },
    Seccion: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
        validate: {
            min: {
                args: [1],
                msg: 'La sección debe ser un número entero entre 1 y 3'
            },
            max: {
                args: [3],
                msg: 'La sección debe ser un número entero entre 1 y 3'
            }
        }
    },
    Id_Periodo: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'Periodos_Escolares',
            key: 'Id_Periodo'
        }
    },
    Id_Carrera: {
        type: DataTypes.INTEGER,
        allowNull: true
    }
}, {
    tableName: 'CursoER',
    timestamps: false,
    indexes: [
        {
            name: 'idx_curso_periodo_carrera',
            fields: ['Id_Periodo', 'Id_Carrera']
        }
    ]
});

Carrera.hasMany(CursoER, { foreignKey: 'Id_Carrera' });
CursoER.belongsTo(Carrera, { foreignKey: 'Id_Carrera' });

PeriodosEscolares.hasMany(CursoER, { foreignKey: 'Id_Periodo' });
CursoER.belongsTo(PeriodosEscolares, { foreignKey: 'Id_Periodo' });

module.exports = CursoER;
