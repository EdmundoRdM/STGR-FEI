const participanteExternoService = require('../services/participanteExternoService');
const { obtenerNumeroPersonalAutenticado } = require('../utils/requestHelpers');
const { responderError } = require('../utils/errorHandler');

const crear = async (req, res) => {
    try {
        const nuevoParticipante = await participanteExternoService.crearParticipanteExterno(req.body);
        res.status(201).json(nuevoParticipante);
    } catch (error) {
        responderError(res, error, 'Error al registrar participante externo', 400);
    }
};

const listar = async (req, res) => {
    try {
        const filtros = {
            Institucion: req.query.Institucion,
            busqueda: req.query.busqueda
        };
        const lista = await participanteExternoService.obtenerParticipantesExternos(filtros);
        res.status(200).json(lista);
    } catch (error) {
        responderError(res, error, 'Error al consultar participantes externos', 500);
    }
};

const obtenerPorId = async (req, res) => {
    try {
        const { id } = req.params;
        const participante = await participanteExternoService.obtenerParticipanteExternoPorId(id);
        res.status(200).json(participante);
    } catch (error) {
        responderError(res, error, 'Participante externo no encontrado', 404);
    }
};

const actualizar = async (req, res) => {
    try {
        const { id } = req.params;
        const actualizado = await participanteExternoService.actualizarParticipanteExterno(id, req.body);
        res.status(200).json({ mensaje: 'Participante externo actualizado exitosamente', participante: actualizado });
    } catch (error) {
        responderError(res, error, 'Error al actualizar participante externo', 400);
    }
};

const eliminar = async (req, res) => {
    try {
        const { id } = req.params;
        const resultado = await participanteExternoService.eliminarParticipanteExterno(id);
        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'No se pudo eliminar el participante externo', 400);
    }
};

const asignarATrabajo = async (req, res) => {
    try {
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const asignacion = await participanteExternoService.asignarParticipanteExternoATrabajo({
            ...req.body,
            Numero_Personal: numeroPersonal
        });
        res.status(201).json({ mensaje: 'Participante externo asignado exitosamente', asignacion });
    } catch (error) {
        responderError(res, error, 'Error al asignar participante externo', 400);
    }
};

const listarPorTrabajo = async (req, res) => {
    try {
        const { idTrabajo } = req.params;
        const lista = await participanteExternoService.obtenerParticipantesExternosPorTrabajo(idTrabajo);
        res.status(200).json(lista);
    } catch (error) {
        responderError(res, error, 'Error al consultar participantes externos del trabajo', 500);
    }
};

const removerDeTrabajo = async (req, res) => {
    try {
        const { id } = req.params;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const resultado = await participanteExternoService.removerParticipanteExternoDeTrabajo(id, numeroPersonal);
        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al desvincular participante externo', 400);
    }
};

const desvincularPorTrabajoYParticipante = async (req, res) => {
    try {
        const { idTrabajo, idParticipante } = req.params;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const resultado = await participanteExternoService.desvincularParticipanteExternoPorTrabajoYParticipante({
            Id_TrabajoR: parseInt(idTrabajo, 10),
            Id_ParticipanteExt: parseInt(idParticipante, 10),
            Numero_Personal: numeroPersonal
        });
        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al desvincular participante externo del trabajo', 400);
    }
};

module.exports = {
    crear,
    listar,
    obtenerPorId,
    actualizar,
    eliminar,
    asignarATrabajo,
    listarPorTrabajo,
    removerDeTrabajo,
    desvincularPorTrabajoYParticipante
};
