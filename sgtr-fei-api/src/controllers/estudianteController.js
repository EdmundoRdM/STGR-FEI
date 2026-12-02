const estudianteService = require('../services/estudianteService');
const { responderError } = require('../utils/errorHandler');

const crear = async (req, res) => {
    try {
        const nuevoEstudiante = await estudianteService.registrarEstudiante(req.body);
        res.status(201).json(nuevoEstudiante);
    } catch (error) {
        responderError(res, error, 'Error al registrar el estudiante', 400);
    }
};

const listar = async (req, res) => {
    try {
        const estudiantes = await estudianteService.obtenerEstudiantes(req.query);
        res.status(200).json(estudiantes);
    } catch (error) {
        responderError(res, error, 'Error al consultar estudiantes', 400);
    }
};

const actualizar = async (req, res) => {
    try {
        const { matricula } = req.params;
        const estudianteActualizado = await estudianteService.actualizarEstudiante(matricula, req.body);
        res.status(200).json({
            mensaje: 'Información del estudiante actualizada con éxito',
            estudiante: estudianteActualizado
        });
    } catch (error) {
        responderError(res, error, 'Error al actualizar el estudiante', 400);
    }
};

const actualizarTurno = async (req, res) => {
    try {
        const { matricula } = req.params;
        const { Turno } = req.body;
        const estudianteActualizado = await estudianteService.actualizarTurnoEstudiante(matricula, Turno);
        res.status(200).json({
            mensaje: 'Turno del estudiante actualizado con éxito',
            estudiante: estudianteActualizado
        });
    } catch (error) {
        responderError(res, error, 'Error al actualizar el turno del estudiante', 400);
    }
};

const eliminar = async (req, res) => {
    try {
        const { matricula } = req.params;
        const resultado = await estudianteService.eliminarEstudiante(matricula);
        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al eliminar el estudiante', 400);
    }
};

module.exports = { crear, listar, actualizar, actualizarTurno, eliminar };
