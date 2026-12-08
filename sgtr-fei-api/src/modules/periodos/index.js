const bitacoraService = require('../../services/bitacoraService');
const SequelizePeriodoRepository = require('./infrastructure/SequelizePeriodoRepository');
const { asegurarEsquemaPeriodos } = require('./infrastructure/periodoSchemaMigration');

const ObtenerPeriodoVigenteUseCase = require('./application/ObtenerPeriodoVigenteUseCase');
const ListarPeriodosUseCase = require('./application/ListarPeriodosUseCase');
const ObtenerPeriodoPorIdUseCase = require('./application/ObtenerPeriodoPorIdUseCase');
const CrearPeriodoUseCase = require('./application/CrearPeriodoUseCase');
const ActualizarPeriodoUseCase = require('./application/ActualizarPeriodoUseCase');
const CambiarEstadoPeriodoUseCase = require('./application/CambiarEstadoPeriodoUseCase');
const EliminarPeriodoUseCase = require('./application/EliminarPeriodoUseCase');

const createPeriodoController = require('./presentation/periodoController');
const createPeriodoRoutes = require('./presentation/periodoRoutes');

const periodoRepository = new SequelizePeriodoRepository();

const obtenerPeriodoVigenteUseCase = new ObtenerPeriodoVigenteUseCase({
    periodoRepository
});

const listarPeriodosUseCase = new ListarPeriodosUseCase({
    periodoRepository,
    obtenerPeriodoVigenteUseCase
});

const obtenerPeriodoPorIdUseCase = new ObtenerPeriodoPorIdUseCase({
    periodoRepository,
    obtenerPeriodoVigenteUseCase
});

const crearPeriodoUseCase = new CrearPeriodoUseCase({
    periodoRepository,
    obtenerPeriodoVigenteUseCase,
    bitacoraService
});

const actualizarPeriodoUseCase = new ActualizarPeriodoUseCase({
    periodoRepository,
    obtenerPeriodoVigenteUseCase,
    bitacoraService
});

const cambiarEstadoPeriodoUseCase = new CambiarEstadoPeriodoUseCase({
    periodoRepository,
    obtenerPeriodoVigenteUseCase,
    bitacoraService
});

const eliminarPeriodoUseCase = new EliminarPeriodoUseCase({
    periodoRepository,
    obtenerPeriodoVigenteUseCase,
    bitacoraService
});

const useCases = {
    obtenerPeriodoVigenteUseCase,
    listarPeriodosUseCase,
    obtenerPeriodoPorIdUseCase,
    crearPeriodoUseCase,
    actualizarPeriodoUseCase,
    cambiarEstadoPeriodoUseCase,
    eliminarPeriodoUseCase
};

const controller = createPeriodoController(useCases);
const router = createPeriodoRoutes(controller);

module.exports = {
    router,
    controller,
    useCases,
    repository: periodoRepository,
    asegurarEsquemaPeriodos
};
