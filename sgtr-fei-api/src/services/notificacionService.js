const Notificacion = require('../models/Notificacion');
const TrabajoRecepcional = require('../models/TrabajoRecepcional');
const EstadoLista = require('../models/EstadoLista');
const { ROLES } = require('../utils/roles');

const ROLES_VISIBILIDAD_BORRADOR = new Set([
    ROLES.PROFESOR,
    ROLES.COORDINADOR_ACADEMICO,
    ROLES.JEFE_CARRERA,
    ROLES.ADMIN
]);

const ROLES_VISIBILIDAD_EN_RECEPCION = new Set([
    ROLES.SECRETARIA_GRUPO,
    ROLES.SECRETARIA_ACADEMICA,
    ROLES.ADMIN
]);

/**
 * Determina si un rol autenticado puede ver el mensaje de rechazo según RN-06.
 */
const puedeVerMensajeRechazo = (estadoNombre, usuario = null) => {
    if (!usuario || !usuario.rolNormalizado) {
        return estadoNombre === 'Borrador';
    }
    if (estadoNombre === 'Borrador') {
        return ROLES_VISIBILIDAD_BORRADOR.has(usuario.rolNormalizado);
    }
    if (estadoNombre === 'En recepción') {
        return ROLES_VISIBILIDAD_EN_RECEPCION.has(usuario.rolNormalizado);
    }
    return false;
};

/**
 * Registra un nuevo mensaje de rechazo para un trabajo recepcional.
 */
const crearMensajeRechazo = async ({ Id_TrabajoR, Mensaje, Fecha = null }, { transaction = null } = {}) => {
    if (!Id_TrabajoR) {
        throw new Error('Se requiere el identificador del trabajo recepcional (Id_TrabajoR).');
    }

    if (!Mensaje || typeof Mensaje !== 'string' || Mensaje.trim().length < 5) {
        throw new Error('Debe proporcionar el motivo o mensaje de rechazo (mínimo 5 caracteres).');
    }

    const opts = transaction ? { transaction } : {};
    const trabajo = await TrabajoRecepcional.findByPk(Id_TrabajoR, opts);
    if (!trabajo) {
        throw new Error(`Trabajo recepcional #${Id_TrabajoR} no encontrado.`);
    }

    return await Notificacion.create({
        Id_TrabajoER: Id_TrabajoR,
        Mensaje: Mensaje.trim(),
        Fecha: Fecha || new Date()
    }, opts);
};

/**
 * Obtiene el mensaje más reciente registrado para un trabajo recepcional.
 */
const obtenerUltimoMensaje = async (idTrabajoRecepcional, { transaction = null } = {}) => {
    const opts = transaction ? { transaction } : {};
    return await Notificacion.findOne({
        where: { Id_TrabajoER: idTrabajoRecepcional },
        order: [
            ['Fecha', 'DESC'],
            ['IdMensaje', 'DESC']
        ],
        ...opts
    });
};

/**
 * Obtiene el mensaje de rechazo activo cumpliendo RN-06:
 * - Si está en 'Borrador': visible para Profesor/Coordinador (y Admin).
 * - Si está en 'En recepción': visible para Secretaría de Grupo (y Secretaría Académica/Admin).
 */
const obtenerMensajeRechazoActivo = async (idTrabajoRecepcional, usuario = null) => {
    const trabajo = await TrabajoRecepcional.findByPk(idTrabajoRecepcional, {
        include: [{ model: EstadoLista, attributes: ['Id_Estado', 'EstadoNombre'] }]
    });

    if (!trabajo) {
        throw new Error(`Trabajo recepcional #${idTrabajoRecepcional} no encontrado.`);
    }

    const est = trabajo.EstadoLista || trabajo.EstadoListum;
    const estadoNombre = est ? est.EstadoNombre : '';

    if (!puedeVerMensajeRechazo(estadoNombre, usuario)) {
        return null;
    }

    return await obtenerUltimoMensaje(idTrabajoRecepcional);
};

/**
 * Elimina todos los mensajes asociados a un trabajo recepcional.
 */
const eliminarMensajesPorTrabajo = async (idTrabajoRecepcional, { transaction = null } = {}) => {
    const opts = transaction ? { transaction } : {};
    return await Notificacion.destroy({
        where: { Id_TrabajoER: idTrabajoRecepcional },
        ...opts
    });
};

module.exports = {
    puedeVerMensajeRechazo,
    crearMensajeRechazo,
    obtenerUltimoMensaje,
    obtenerMensajeRechazoActivo,
    eliminarMensajesPorTrabajo
};
