const bitacoraService = require('../services/bitacoraService');
const { obtenerNumeroPersonalAutenticado, extraerPaginacion } = require('../utils/requestHelpers');
const { responderError } = require('../utils/errorHandler');

const listar = async (req, res) => {
    try {
        const filtros = {
            Numero_Personal: req.query.Numero_Personal,
            Id_TrabajoR: req.query.Id_TrabajoR,
            Nombreaccion: req.query.Nombreaccion,
            fechaInicio: req.query.fechaInicio,
            fechaFin: req.query.fechaFin
        };
        const paginacion = extraerPaginacion(req.query, { defaultLimit: 50, maxLimit: 500 });
        const resultado = await bitacoraService.obtenerBitacora(filtros, paginacion);

        if (resultado.paginado) {
            res.setHeader('X-Total-Count', resultado.pagination.total);
            return res.status(200).json({
                registros: resultado.registros,
                pagination: resultado.pagination
            });
        }

        res.setHeader('X-Total-Count', resultado.total ?? resultado.registros.length);
        return res.status(200).json(resultado.registros);
    } catch (error) {
        return responderError(res, error, 'Error al consultar la bitácora de acciones', 500);
    }
};

const registrar = async (req, res) => {
    try {
        const { Nombreaccion, Id_TrabajoR, Detalles } = req.body || {};
        if (!Nombreaccion || typeof Nombreaccion !== 'string' || Nombreaccion.trim() === '') {
            return res.status(400).json({ error: 'El campo Nombreaccion es obligatorio' });
        }
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const nuevoRegistro = await bitacoraService.registrarAccion({
            Nombreaccion: Nombreaccion.trim(),
            Numero_Personal: numeroPersonal,
            Id_TrabajoR,
            Detalles
        });
        res.status(201).json({ mensaje: 'Acción registrada en bitácora con éxito', registro: nuevoRegistro });
    } catch (error) {
        responderError(res, error, 'Error al registrar acción en bitácora', 400);
    }
};

module.exports = {
    listar,
    registrar
};
