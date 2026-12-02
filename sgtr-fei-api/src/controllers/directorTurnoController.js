const directorTurnoService = require('../services/directorTurnoService');
const { obtenerNumeroPersonalAutenticado } = require('../utils/requestHelpers');
const { responderError } = require('../utils/errorHandler');

const listarTitulos = async (req, res) => {
    try {
        const titulos = await directorTurnoService.obtenerCatalogoTitulos();
        res.status(200).json(titulos);
    } catch (error) {
        responderError(res, error, 'Error al obtener el catálogo de títulos de estudio', 500);
    }
};

const crear = async (req, res) => {
    try {
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const nuevoDirector = await directorTurnoService.crearDirectorEnTurno(req.body, numeroPersonal);
        res.status(201).json({
            mensaje: 'Director en turno registrado con éxito',
            director: nuevoDirector
        });
    } catch (error) {
        responderError(res, error, 'Error al registrar el director en turno', 400);
    }
};

const listar = async (req, res) => {
    try {
        const directores = await directorTurnoService.obtenerDirectoresEnTurno();
        res.status(200).json(directores);
    } catch (error) {
        responderError(res, error, 'Error al consultar los directores en turno', 500);
    }
};

const obtenerVigente = async (req, res) => {
    try {
        const { fecha } = req.query;
        const directorVigente = await directorTurnoService.obtenerDirectorVigente(fecha || null);
        if (!directorVigente) {
            return res.status(404).json({ error: 'No se encontró ningún director en turno registrado' });
        }
        res.status(200).json(directorVigente);
    } catch (error) {
        responderError(res, error, 'Error al consultar el director en turno vigente', 400);
    }
};

const obtenerPorId = async (req, res) => {
    try {
        const { id } = req.params;
        const director = await directorTurnoService.obtenerDirectorEnTurnoPorId(id);
        res.status(200).json(director);
    } catch (error) {
        responderError(res, error, 'Director en turno no encontrado', 404);
    }
};

const actualizar = async (req, res) => {
    try {
        const { id } = req.params;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const directorActualizado = await directorTurnoService.actualizarDirectorEnTurno(id, req.body, numeroPersonal);
        res.status(200).json({
            mensaje: 'Director en turno actualizado con éxito',
            director: directorActualizado
        });
    } catch (error) {
        responderError(res, error, 'Error al actualizar el director en turno', 400);
    }
};

const eliminar = async (req, res) => {
    try {
        const { id } = req.params;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const resultado = await directorTurnoService.eliminarDirectorEnTurno(id, numeroPersonal);
        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al eliminar el director en turno', 400);
    }
};

module.exports = {
    listarTitulos,
    crear,
    listar,
    obtenerVigente,
    obtenerPorId,
    actualizar,
    eliminar
};

