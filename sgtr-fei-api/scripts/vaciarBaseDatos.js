require('dotenv').config();
const sequelize = require('../src/config/database');

const Carrera = require('../src/models/Carrera');
const EstadoLista = require('../src/models/EstadoLista');
const RolDirectivo = require('../src/models/RolDirectivo');
const RolDeParticipacion = require('../src/models/Rol_de_participacion');
const Documento = require('../src/models/Documento');
const PeriodosEscolares = require('../src/models/Periodos_Escolares');
const Lugar = require('../src/models/Lugar');
const CursoER = require('../src/models/CursoER');
const TituloEstudio = require('../src/models/TituloEstudio');

require('../src/models/Academico');
require('../src/models/Estudiante');
require('../src/models/TrabajoRecepcional');
require('../src/models/ParticipantesTrabajo');
require('../src/models/EstudianteTrabajo');
require('../src/models/SecretariaGrupo');
require('../src/models/BitacoraAcciones');
require('../src/models/EstudianteDocumento');
require('../src/models/AcademicoCursoER');
require('../src/models/CursoEREstudiante');
require('../src/models/ParticipanteExterno');
require('../src/models/ParticipantesExternosTrabajo');
require('../src/models/EstadoTrabajoRecepcional');
require('../src/models/Notificacion');
require('../src/models/DirectorEnTurno');

const catalogosBase = {
    titulosEstudio: [
        { Id_Titulo: 1, NombreTitulo: 'Licenciado', Abreviatura: 'Lic.' },
        { Id_Titulo: 2, NombreTitulo: 'Maestro', Abreviatura: 'Mtro.' },
        { Id_Titulo: 3, NombreTitulo: 'Doctor', Abreviatura: 'Dr.' }
    ],
    carreras: [
        { Id_Carrera: 1, NombreCarrera: 'Ingeniería de Software' },
        { Id_Carrera: 2, NombreCarrera: 'Ciencia de Datos' },
        { Id_Carrera: 3, NombreCarrera: 'Ingeniería de Ciberseguridad e Infraestructura de Computo' },
        { Id_Carrera: 4, NombreCarrera: 'Tecnologías de la Información' },
        { Id_Carrera: 5, NombreCarrera: 'Estadística' }
    ],
    rolesDirectivos: [
        { Id_Rol: 1, Nombre_Rol: 'Director de facultad' },
        { Id_Rol: 2, Nombre_Rol: 'Secretario Academico' },
        { Id_Rol: 3, Nombre_Rol: 'Jefe de Carrera' },
        { Id_Rol: 4, Nombre_Rol: 'Coordinador Academico' }
    ],
    estados: [
        { Id_Estado: 1, EstadoNombre: 'Borrador' },
        { Id_Estado: 2, EstadoNombre: 'En recepción' },
        { Id_Estado: 3, EstadoNombre: 'Pendiente de validación' },
        { Id_Estado: 4, EstadoNombre: 'Validado' },
        { Id_Estado: 5, EstadoNombre: 'Finalizado' }
    ],
    rolesParticipacion: [
        { Id_rol: 1, NombreRol: 'Director' },
        { Id_rol: 2, NombreRol: 'Codirector' },
        { Id_rol: 3, NombreRol: 'Presidente' },
        { Id_rol: 4, NombreRol: 'Secretario' },
        { Id_rol: 5, NombreRol: 'Vocal' },
        { Id_rol: 6, NombreRol: 'Sinodal' }
    ],
    periodos: [
        { Id_Periodo: 1, Fecha_inicio: '2026-02-01', Fecha_fin: '2026-07-31', Nomenclatura: 'Feb-Jul 2026' },
        { Id_Periodo: 2, Fecha_inicio: '2026-08-01', Fecha_fin: '2027-01-31', Nomenclatura: 'Ago-Ene 2027' }
    ],
    lugares: [
        { Id_Lugar: 1, Nombre: 'Auditorio FEI', Estado: 'disponible' },
        { Id_Lugar: 2, Nombre: 'Salon Cristal', Estado: 'disponible' },
        { Id_Lugar: 3, Nombre: 'Salon Murales', Estado: 'disponible' },
        { Id_Lugar: 4, Nombre: 'Audiovisual', Estado: 'disponible' },
        { Id_Lugar: 5, Nombre: 'Centro de Cómputo', Estado: 'disponible' }
    ],
    documentos: [
        { Id_Documento: 1, NombreDocumento: 'Comprobante de no adeudo de servicios bibliotecarios' },
        { Id_Documento: 2, NombreDocumento: 'Arancel de pago para trámite de certificado de estudios' },
        { Id_Documento: 3, NombreDocumento: 'Copia de acta de nacimiento' },
        { Id_Documento: 4, NombreDocumento: 'Copia de CURP' },
        { Id_Documento: 5, NombreDocumento: '5 fotografías tamaño credencial (ovaladas) blanco y negro' },
        { Id_Documento: 6, NombreDocumento: 'Copia de Oficio de autorización de publicación (impresión)' },
        { Id_Documento: 7, NombreDocumento: 'Copia de Oficio de VoBo de directores y sinodales aprobatorios (impresión)' },
        { Id_Documento: 8, NombreDocumento: 'Copia de Oficio de aval de Documento Electrónico (impresión)' }
    ]
};

const limpiarYPreservarCatalogos = async () => {
    try {
        await sequelize.authenticate();
        console.log(' Conexión establecida con MySQL.');

        await sequelize.query('SET FOREIGN_KEY_CHECKS = 0;');
        console.log(' Restricciones de claves foráneas desactivadas temporalmente.');

        const [tablas] = await sequelize.query(`
            SELECT TABLE_NAME 
            FROM information_schema.TABLES 
            WHERE TABLE_SCHEMA = DATABASE() 
              AND TABLE_TYPE = 'BASE TABLE';
        `);

        console.log(`\n Truncando ${tablas.length} tablas y reiniciando contadores AUTO_INCREMENT a 1...`);
        for (const fila of tablas) {
            const nombreTabla = fila.TABLE_NAME;
            await sequelize.query(`TRUNCATE TABLE \`${nombreTabla}\`;`);
            console.log(`   Tabla vaciada y AUTO_INCREMENT reiniciado: ${nombreTabla}`);
        }

        console.log('\n Re-insertando catálogos base oficiales...');
        await TituloEstudio.bulkCreate(catalogosBase.titulosEstudio);
        console.log(`   ${catalogosBase.titulosEstudio.length} Títulos de estudio registrados.`);

        await Carrera.bulkCreate(catalogosBase.carreras);
        console.log(`   ${catalogosBase.carreras.length} Carreras FEI registradas.`);

        await RolDirectivo.bulkCreate(catalogosBase.rolesDirectivos);
        console.log(`   ${catalogosBase.rolesDirectivos.length} Roles directivos registrados.`);

        await EstadoLista.bulkCreate(catalogosBase.estados);
        console.log(`   ${catalogosBase.estados.length} Estados de trabajo recepcional registrados.`);

        await RolDeParticipacion.bulkCreate(catalogosBase.rolesParticipacion);
        console.log(`   ${catalogosBase.rolesParticipacion.length} Roles de participación registrados.`);

        await PeriodosEscolares.bulkCreate(catalogosBase.periodos);
        console.log(`   ${catalogosBase.periodos.length} Periodos escolares registrados.`);

        await Lugar.bulkCreate(catalogosBase.lugares);
        console.log(`   ${catalogosBase.lugares.length} Espacios/Lugares registrados.`);

        await Documento.bulkCreate(catalogosBase.documentos);
        console.log(`   ${catalogosBase.documentos.length} Documentos institucionales registrados.`);

        await sequelize.query('SET FOREIGN_KEY_CHECKS = 1;');
        console.log('\n Restricciones de claves foráneas reactivadas con éxito.');

        console.log('\n================ RESUMEN DE LA BASE DE DATOS ================');
        for (const fila of tablas) {
            const nombreTabla = fila.TABLE_NAME;
            const [[{ total }]] = await sequelize.query(`SELECT COUNT(*) as total FROM \`${nombreTabla}\`;`);
            console.log(`   • ${nombreTabla.padEnd(45)}: ${total} registro(s)`);
        }
        console.log('==============================================================');
        console.log(' ¡Proceso completado! La base de datos está limpia y con catálogos base.');

    } catch (error) {
        console.error(' Error durante la limpieza de la base de datos:', error);
    } finally {
        await sequelize.close();
    }
};

limpiarYPreservarCatalogos();
