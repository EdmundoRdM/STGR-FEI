require('../config/loadEnv');
const sequelize = require('../config/database');
const Carrera = require('../models/Carrera');
const EstadoLista = require('../models/EstadoLista');
const RolDirectivo = require('../models/RolDirectivo');
const RolDeParticipacion = require('../models/Rol_de_participacion');
const Documento = require('../models/Documento');
const PeriodosEscolares = require('../models/Periodos_Escolares');
const { asegurarEsquemaPeriodos } = require('../modules/periodos/infrastructure/periodoSchemaMigration');
const Lugar = require('../models/Lugar');
const TituloEstudio = require('../models/TituloEstudio');

const CursoER = require('../models/CursoER');

const seedData = async () => {
    try {
        await sequelize.authenticate();
        console.log(`Conexión establecida para el seeder (esquema: ${sequelize.getDatabaseName()}).`);

        await sequelize.sync();
        await asegurarEsquemaPeriodos({ force: true });
        console.log('Tablas verificadas/creadas con éxito.');

        await Carrera.bulkCreate([
            { Id_Carrera: 1, NombreCarrera: 'Ingeniería de Software' },
            { Id_Carrera: 2, NombreCarrera: 'Ciencia de Datos' },
            { Id_Carrera: 3, NombreCarrera: 'Ingeniería de Ciberseguridad e Infraestructura de Computo' },
            { Id_Carrera: 4, NombreCarrera: 'Tecnologías de la Información' },
            { Id_Carrera: 5, NombreCarrera: 'Estadística' }
        ], { ignoreDuplicates: true }); 

        await RolDirectivo.bulkCreate([
            { Id_Rol: 1, Nombre_Rol: 'Director de facultad' },
            { Id_Rol: 2, Nombre_Rol: 'Secretario Academico' },
            { Id_Rol: 3, Nombre_Rol: 'Jefe de Carrera' },
            { Id_Rol: 4, Nombre_Rol: 'Coordinador Academico' },
            { Id_Rol: 5, Nombre_Rol: 'Administrador' }
        ], { ignoreDuplicates: true });

        await TituloEstudio.bulkCreate([
            { Id_Titulo: 1, NombreTitulo: 'Licenciado', Abreviatura: 'Lic.' },
            { Id_Titulo: 2, NombreTitulo: 'Maestro', Abreviatura: 'Mtro.' },
            { Id_Titulo: 3, NombreTitulo: 'Doctor', Abreviatura: 'Dr.' }
        ], { ignoreDuplicates: true });

        await EstadoLista.bulkCreate([
            { Id_Estado: 1, EstadoNombre: 'Borrador' },
            { Id_Estado: 2, EstadoNombre: 'En recepción' },
            { Id_Estado: 3, EstadoNombre: 'Pendiente de validación' },
            { Id_Estado: 4, EstadoNombre: 'Validado' },
            { Id_Estado: 5, EstadoNombre: 'Finalizado' }
        ], { updateOnDuplicate: ['EstadoNombre'] }); 

        await RolDeParticipacion.bulkCreate([
            { Id_rol: 1, NombreRol: 'Director' },
            { Id_rol: 2, NombreRol: 'Codirector' },
            { Id_rol: 3, NombreRol: 'Presidente' },
            { Id_rol: 4, NombreRol: 'Secretario' },
            { Id_rol: 5, NombreRol: 'Vocal' },
            { Id_rol: 6, NombreRol: 'Sinodal' }
        ], { ignoreDuplicates: true }); 

        await Documento.bulkCreate([
            { Id_Documento: 1, NombreDocumento: 'Comprobante de no adeudo de servicios bibliotecarios' },
            { Id_Documento: 2, NombreDocumento: 'Fotografías impresas' },
            { Id_Documento: 3, NombreDocumento: 'Autorización del coordinador académico' },
            { Id_Documento: 4, NombreDocumento: 'Autorización del coordinador de experiencia recepcional' },
            { Id_Documento: 5, NombreDocumento: 'Oficio de Vobo de Directores y sinodales aprobatorios' }
        ], { updateOnDuplicate: ['NombreDocumento'] });

        await PeriodosEscolares.bulkCreate([
            { Id_Periodo: 1, Fecha_inicio: '2026-02-01', Fecha_fin: '2026-07-31', Nomenclatura: 'Feb-Jul 2026' },
            { Id_Periodo: 2, Fecha_inicio: '2026-08-01', Fecha_fin: '2027-01-31', Nomenclatura: 'Ago-Ene 2027' }
        ], { ignoreDuplicates: true });

        await Lugar.bulkCreate([
            { Id_Lugar: 1, Nombre: 'Auditorio FEI', Estado: 'disponible' },
            { Id_Lugar: 2, Nombre: 'Salon Cristal', Estado: 'disponible' },
            { Id_Lugar: 3, Nombre: 'Salon Murales', Estado: 'disponible' },
            { Id_Lugar: 4, Nombre: 'Audiovisual', Estado: 'disponible' },
            { Id_Lugar: 5, Nombre: 'Centro de Cómputo', Estado: 'no_disponible' }
        ], { ignoreDuplicates: true });

        await CursoER.bulkCreate([
            { NRC: '84920', Nombre: 'Experiencia Recepcional', Seccion: 1, Id_Periodo: 2, Id_Carrera: 1 },
            { NRC: '84921', Nombre: 'Experiencia Recepcional', Seccion: 1, Id_Periodo: 2, Id_Carrera: 2 },
            { NRC: '84922', Nombre: 'Experiencia Recepcional', Seccion: 1, Id_Periodo: 2, Id_Carrera: 3 },
            { NRC: '84923', Nombre: 'Experiencia Recepcional', Seccion: 1, Id_Periodo: 2, Id_Carrera: 4 },
            { NRC: '84924', Nombre: 'Experiencia Recepcional', Seccion: 1, Id_Periodo: 2, Id_Carrera: 5 }
        ], { ignoreDuplicates: true });

        console.log('Seeders ejecutados correctamente. Base de datos poblada.');
        process.exit();
    } catch (error) {
        console.error('Error ejecutando los seeders:', error);
        process.exit(1);
    }
};

seedData();