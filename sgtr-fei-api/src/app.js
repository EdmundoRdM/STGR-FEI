require('./config/loadEnv');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const sequelize = require('./config/database');
const { getJwtSecret } = require('./utils/jwt');
const { ROLES } = require('./utils/roles');
const authMiddleware = require('./middlewares/authMiddleware');
const rbacMiddleware = require('./middlewares/rbacMiddleware');
const { apiLimiter } = require('./middlewares/rateLimitMiddleware');
const { sanitizarEntradas } = require('./middlewares/validationMiddleware');
const { notFoundMiddleware, errorMiddleware } = require('./middlewares/errorMiddleware');

const Carrera = require('./models/Carrera');
const EstadoLista = require('./models/EstadoLista');
const RolDirectivo = require('./models/RolDirectivo');
const RolDeParticipacion = require('./models/Rol_de_participacion');
const Documento = require('./models/Documento');
const PeriodosEscolares = require('./models/Periodos_Escolares');
const Lugar = require('./models/Lugar');
const Academico = require('./models/Academico');
const academicoRoutes = require('./routes/academicoRoutes');
const Estudiante = require('./models/Estudiante');
const estudianteRoutes = require('./routes/estudianteRoutes');
const TrabajoRecepcional = require('./models/TrabajoRecepcional');
const trabajoRoutes = require('./routes/trabajoRoutes');
const authRoutes = require('./routes/authRoutes');
const ParticipantesTrabajo = require('./models/ParticipantesTrabajo');
const EstudianteTrabajo = require('./models/EstudianteTrabajo');
const participanteRoutes = require('./routes/participanteRoutes');

const SecretariaGrupo = require('./models/SecretariaGrupo');
const BitacoraAcciones = require('./models/BitacoraAcciones');
const EstudianteDocumento = require('./models/EstudianteDocumento');

const CursoER = require('./models/CursoER');
const AcademicoCursoER = require('./models/AcademicoCursoER');
const CursoEREstudiante = require('./models/CursoEREstudiante');

const ParticipanteExterno = require('./models/ParticipanteExterno');
const ParticipantesExternosTrabajo = require('./models/ParticipantesExternosTrabajo');
const EstadoTrabajoRecepcional = require('./models/EstadoTrabajoRecepcional');
const Notificacion = require('./models/Notificacion');
const TituloEstudio = require('./models/TituloEstudio');
const DirectorEnTurno = require('./models/DirectorEnTurno');

const secretariaRoutes = require('./routes/secretariaRoutes');
const bitacoraRoutes = require('./routes/bitacoraRoutes');
const documentoRoutes = require('./routes/documentoRoutes');
const cursoRoutes = require('./routes/cursoRoutes');
const participanteExternoRoutes = require('./routes/participanteExternoRoutes');
const directorTurnoRoutes = require('./routes/directorTurnoRoutes');
const historialRoutes = require('./routes/historialRoutes');
const { router: periodoRoutes, asegurarEsquemaPeriodos } = require('./modules/periodos');

const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');
const yaml = require('yaml');

const app = express();
const PORT = process.env.PORT || 3000;
const esProduccion = process.env.NODE_ENV === 'production';

getJwtSecret();

if (esProduccion || process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
}

app.use(helmet({
    contentSecurityPolicy: esProduccion ? undefined : false
}));

const origenesDefaultDev = [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:5173',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
    'http://127.0.0.1:5173'
];

const origenesPermitidos = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : (esProduccion ? [] : origenesDefaultDev);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin) {
            return callback(null, true);
        }
        if (origenesPermitidos.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error(`Origen no permitido por CORS: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-numero-personal']
}));

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(sanitizarEntradas);
app.use('/api', apiLimiter);

const swaggerHabilitado = !esProduccion || process.env.ENABLE_SWAGGER === 'true';
if (swaggerHabilitado) {
    const proteccionDocs = esProduccion
        ? [authMiddleware, rbacMiddleware([ROLES.ADMIN])]
        : [];

    app.use('/api/docs', ...proteccionDocs, swaggerUi.serve, swaggerUi.setup(swaggerSpec));
    app.get('/api/docs.json', ...proteccionDocs, (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.send(swaggerSpec);
    });
    app.get('/api/docs.yaml', ...proteccionDocs, (req, res) => {
        res.setHeader('Content-Type', 'text/yaml');
        res.send(yaml.stringify(swaggerSpec));
    });
}

app.use('/api/estudiantes', estudianteRoutes);
app.use('/api/academicos', academicoRoutes);
app.use('/api/trabajos/historial', historialRoutes);
app.use('/api/historial', historialRoutes);
app.use('/api/trabajos', trabajoRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/participantes', participanteRoutes);
app.use('/api/participantes-trabajo', participanteRoutes);
app.use('/api/participantes-externos', participanteExternoRoutes);
app.use('/api/secretarias', secretariaRoutes);
app.use('/api/bitacora', bitacoraRoutes);
app.use('/api/documentos', documentoRoutes);
app.use('/api/cursos', cursoRoutes);
app.use('/api/periodos', periodoRoutes);
app.use('/api/directores-turno', directorTurnoRoutes);

app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'OK', message: 'API del SGTR-FEI en funcionamiento' });
});

app.use(notFoundMiddleware);
app.use(errorMiddleware);

const startServer = async () => {
    try {
        await sequelize.authenticate();
        console.log('Conexión a MySQL establecida exitosamente.');

        await sequelize.sync();
        await asegurarEsquemaPeriodos();
        console.log('Modelos sincronizados con la base de datos.');

        app.listen(PORT, () => {
            console.log(`Servidor de la API ejecutándose en el puerto ${PORT}`);
        });
    } catch (error) {
        console.error('Error al arrancar:', error);
    }
};

if (require.main === module) {
    startServer();
}

module.exports = app;
