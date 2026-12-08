const { obtenerNumeroPersonalAutenticado } = require('../../../utils/requestHelpers');
const { responderError } = require('../../../utils/errorHandler');

const parseQueryBoolean = (valor) => {
    if (typeof valor === 'boolean') return valor;
    if (typeof valor === 'string') {
        const normalizado = valor.trim().toLowerCase();
        return normalizado === 'true' || normalizado === '1';
    }
    return false;
};

const createPeriodoController = ({
    listarPeriodosUseCase,
    obtenerPeriodoPorIdUseCase,
    obtenerPeriodoVigenteUseCase,
    crearPeriodoUseCase,
    actualizarPeriodoUseCase,
    cambiarEstadoPeriodoUseCase,
    eliminarPeriodoUseCase
}) => ({
    listar: async (req, res) => {
        try {
            const soloActivos = parseQueryBoolean(req.query?.soloActivos);
            const busqueda = typeof req.query?.busqueda === 'string' ? req.query.busqueda : '';
            const resultado = await listarPeriodosUseCase.execute({ soloActivos, busqueda });
            return res.status(200).json(resultado);
        } catch (error) {
            return responderError(res, error, 'Error al listar los periodos escolares', 500);
        }
    },

    obtenerVigente: async (req, res) => {
        try {
            const resultado = await obtenerPeriodoVigenteUseCase.execute();
            return res.status(200).json(resultado);
        } catch (error) {
            return responderError(res, error, 'Error al consultar el periodo escolar vigente', 500);
        }
    },

    obtenerPorId: async (req, res) => {
        try {
            const periodo = await obtenerPeriodoPorIdUseCase.execute(req.params.id);
            return res.status(200).json(periodo);
        } catch (error) {
            return responderError(res, error, 'Error al obtener el periodo escolar', 404);
        }
    },

    crear: async (req, res) => {
        try {
            const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
            const resultado = await crearPeriodoUseCase.execute(req.body, { numeroPersonal });
            return res.status(201).json(resultado);
        } catch (error) {
            return responderError(res, error, 'Error al crear el periodo escolar', 400);
        }
    },

    actualizar: async (req, res) => {
        try {
            const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
            const resultado = await actualizarPeriodoUseCase.execute(req.params.id, req.body, { numeroPersonal });
            return res.status(200).json(resultado);
        } catch (error) {
            return responderError(res, error, 'Error al actualizar el periodo escolar', 400);
        }
    },

    cambiarEstado: async (req, res) => {
        try {
            const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
            const resultado = await cambiarEstadoPeriodoUseCase.execute(req.params.id, req.body, { numeroPersonal });
            return res.status(200).json(resultado);
        } catch (error) {
            return responderError(res, error, 'Error al cambiar el estado del periodo escolar', 400);
        }
    },

    eliminar: async (req, res) => {
        try {
            const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
            const desactivarSiReferenciado = parseQueryBoolean(req.query?.desactivarSiReferenciado);
            const resultado = await eliminarPeriodoUseCase.execute(req.params.id, {
                desactivarSiReferenciado,
                numeroPersonal
            });
            return res.status(200).json(resultado);
        } catch (error) {
            if (error && error.tieneReferencias) {
                return res.status(409).json({
                    error: 'No se puede eliminar el periodo escolar porque tiene referencias asociadas',
                    detalle: error.message,
                    tieneReferencias: true,
                    totalCursos: error.totalCursos
                });
            }
            return responderError(res, error, 'Error al eliminar el periodo escolar', 400);
        }
    }
});

module.exports = createPeriodoController;
