const secretariaService = require('../services/secretariaService');
const { responderError } = require('../utils/errorHandler');

const crear = async (req, res) => {
    try {
        const nuevaSecretaria = await secretariaService.crearSecretaria(req.body);
        res.status(201).json({
            mensaje: 'Secretaria registrada con éxito',
            secretaria: nuevaSecretaria
        });
    } catch (error) {
        responderError(res, error, 'Error al registrar la secretaria', 400);
    }
};

const listar = async (req, res) => {
    try {
        const filtros = {
            Rol: req.query.Rol
        };
        const secretarias = await secretariaService.obtenerSecretarias(filtros);
        res.status(200).json(secretarias);
    } catch (error) {
        responderError(res, error, 'Error al consultar secretarias', 500);
    }
};

const obtenerPorId = async (req, res) => {
    try {
        const { id } = req.params;
        const secretaria = await secretariaService.obtenerSecretariaPorId(id);
        res.status(200).json(secretaria);
    } catch (error) {
        responderError(res, error, 'Secretaria no encontrada', 404);
    }
};

const actualizar = async (req, res) => {
    try {
        const { id } = req.params;
        const secretariaActualizada = await secretariaService.actualizarSecretaria(id, req.body);
        res.status(200).json({
            mensaje: 'Secretaria actualizada con éxito',
            secretaria: secretariaActualizada
        });
    } catch (error) {
        responderError(res, error, 'Error al actualizar la secretaria', 400);
    }
};

const eliminar = async (req, res) => {
    try {
        const { id } = req.params;
        const resultado = await secretariaService.eliminarSecretaria(id);
        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al eliminar la secretaria', 400);
    }
};

module.exports = {
    crear,
    listar,
    obtenerPorId,
    actualizar,
    eliminar
};
