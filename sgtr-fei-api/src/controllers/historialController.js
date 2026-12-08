const historialService = require('../services/historialService');
const { extraerPaginacion } = require('../utils/requestHelpers');
const { responderError } = require('../utils/errorHandler');

const obtenerFiltros = async (req, res) => {
    try {
        const opciones = await historialService.obtenerOpcionesFiltrosHistorial(req.user);
        return res.status(200).json(opciones);
    } catch (error) {
        return responderError(res, error, 'Error al consultar las opciones de filtros del historial', 500);
    }
};

const listarHistorial = async (req, res) => {
    try {
        const paginacion = extraerPaginacion(req.query, { defaultLimit: 200, maxLimit: 500 });
        const resultado = await historialService.consultarHistorialTrabajos(req.query, req.user, paginacion);

        if (resultado.paginado) {
            res.setHeader('X-Total-Count', resultado.pagination.total);
            return res.status(200).json({
                trabajos: resultado.trabajos,
                pagination: resultado.pagination
            });
        }

        res.setHeader('X-Total-Count', resultado.total);
        return res.status(200).json({
            trabajos: resultado.trabajos,
            total: resultado.total
        });
    } catch (error) {
        return responderError(res, error, 'Error al consultar el historial de trabajos recepcionales', 400);
    }
};

module.exports = {
    obtenerFiltros,
    listarHistorial
};
