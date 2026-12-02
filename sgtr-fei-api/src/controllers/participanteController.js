const participanteService = require('../services/participanteService');
const { obtenerNumeroPersonalAutenticado } = require('../utils/requestHelpers');
const { responderError } = require('../utils/errorHandler');


const asignarAcademico = async (req, res) => {
    try {
        const nuevaAsignacionAcademico = await participanteService.asignarAcademico(req.body);
        res.status(201).json({ mensaje: 'Académico asignado correctamente al trabajo recepcional', nuevaAsignacion: nuevaAsignacionAcademico });
    } catch (error) {
        responderError(res, error, 'Error al asignar el académico', 400);
    }
};

const listarAcademicosPorTrabajo = async (req, res) => {
    try {
        const { idTrabajo: idTrabajoRecepcional } = req.params;
        const listaAcademicos = await participanteService.obtenerAcademicosPorTrabajo(idTrabajoRecepcional);
        res.status(200).json(listaAcademicos);
    } catch (error) {
        responderError(res, error, 'Error al consultar los académicos del trabajo recepcional', 500);
    }
};

const eliminarAcademico = async (req, res) => {
    try {
        const { id: idParticipacionAcademico } = req.params;
        const resultadoEliminacion = await participanteService.removerAcademico(idParticipacionAcademico);
        res.status(200).json(resultadoEliminacion);
    } catch (error) {
        responderError(res, error, 'No se pudo remover al académico', 400);
    }
};



const asignarEstudiante = async (req, res) => {
    try {
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const nuevaAsignacionEstudiante = await participanteService.asignarEstudiante({
            ...req.body,
            Numero_Personal: numeroPersonal
        });
        res.status(201).json({ mensaje: 'Estudiante asignado correctamente al trabajo recepcional', nuevaAsignacion: nuevaAsignacionEstudiante });
    } catch (error) {
        responderError(res, error, 'Error al asignar el estudiante', 400);
    }
};

const listarEstudiantesPorTrabajo = async (req, res) => {
    try {
        const { idTrabajo: idTrabajoRecepcional } = req.params;
        const listaEstudiantes = await participanteService.obtenerEstudiantesPorTrabajo(idTrabajoRecepcional);
        res.status(200).json(listaEstudiantes);
    } catch (error) {
        responderError(res, error, 'Error al consultar los estudiantes del trabajo recepcional', 500);
    }
};

const eliminarEstudiante = async (req, res) => {
    try {
        const { id: idAsignacionEstudiante } = req.params;
        const resultadoEliminacion = await participanteService.removerEstudiante(idAsignacionEstudiante);
        res.status(200).json(resultadoEliminacion);
    } catch (error) {
        responderError(res, error, 'No se pudo remover al estudiante', 400);
    }
};


const listarTodosPorTrabajo = async (req, res) => {
    try {
        const { idTrabajo: idTrabajoRecepcional } = req.params;
        const resumenParticipantes = await participanteService.obtenerTodosLosParticipantes(idTrabajoRecepcional);
        res.status(200).json(resumenParticipantes);
    } catch (error) {
        responderError(res, error, 'Error al consultar los participantes del trabajo recepcional', 500);
    }
};

const asignarExterno = async (req, res) => {
    try {
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const nuevaAsignacion = await participanteService.asignarParticipanteExterno({
            ...req.body,
            Numero_Personal: numeroPersonal
        });
        res.status(201).json({ mensaje: 'Participante externo asignado correctamente al trabajo recepcional', nuevaAsignacion });
    } catch (error) {
        responderError(res, error, 'Error al asignar participante externo', 400);
    }
};

const listarExternosPorTrabajo = async (req, res) => {
    try {
        const { idTrabajo } = req.params;
        const lista = await participanteService.obtenerParticipantesExternosPorTrabajo(idTrabajo);
        res.status(200).json(lista);
    } catch (error) {
        responderError(res, error, 'Error al consultar participantes externos', 500);
    }
};

const eliminarExterno = async (req, res) => {
    try {
        const { id } = req.params;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const resultado = await participanteService.removerParticipanteExterno(id, numeroPersonal);
        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al desvincular participante externo', 400);
    }
};

module.exports = {
    asignarAcademico,
    listarAcademicosPorTrabajo,
    eliminarAcademico,
    asignarEstudiante,
    listarEstudiantesPorTrabajo,
    eliminarEstudiante,
    asignarExterno,
    listarExternosPorTrabajo,
    eliminarExterno,
    listarTodosPorTrabajo,
    asignar: asignarAcademico,
    listarPorTrabajo: listarAcademicosPorTrabajo,
    eliminar: eliminarAcademico
};