const academicoService = require('../services/academicoService');
const { responderError } = require('../utils/errorHandler');

const crear = async (req, res) => {
    try {
        const nuevoAcademico = await academicoService.registrarAcademico(req.body);
        res.status(201).json(nuevoAcademico);
    } catch (error) {
        responderError(res, error, 'Error al registrar el académico', 400);
    }
};

const listar = async (req, res) => {
    try {
        const academicos = await academicoService.obtenerAcademicos(req.query);
        res.status(200).json(academicos);
    } catch (error) {
        responderError(res, error, 'Error al consultar académicos', 500);
    }
};

const actualizar = async (req, res) => {
    try {
        const { numeroPersonal } = req.params;
        const academicoActualizado = await academicoService.actualizarAcademico(numeroPersonal, req.body);
        res.status(200).json({
            mensaje: 'Información del académico actualizada con éxito',
            academico: academicoActualizado
        });
    } catch (error) {
        responderError(res, error, 'Error al actualizar el académico', 400);
    }
};

const eliminar = async (req, res) => {
    try {
        const { numeroPersonal } = req.params;
        const resultado = await academicoService.eliminarAcademico(numeroPersonal);
        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al eliminar el académico', 400);
    }
};

module.exports = { crear, listar, actualizar, eliminar };
