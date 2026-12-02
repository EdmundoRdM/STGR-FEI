const { Op } = require('sequelize');
const sequelize = require('../config/database');
const Estudiante = require('../models/Estudiante');
const Carrera = require('../models/Carrera');
const CursoEREstudiante = require('../models/CursoEREstudiante');
const EstudianteDocumento = require('../models/EstudianteDocumento');
const EstudianteTrabajo = require('../models/EstudianteTrabajo');

const TURNOS_VALIDOS = ['Matutino', 'Vespertino'];
const INCLUDE_CARRERA = [{ model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] }];

/**
 * Normaliza el turno recibido ('Matutino', 'matutino', 'mañana' -> 'Matutino'; 'Vespertino', 'tarde' -> 'Vespertino')
 */
const normalizarTurno = (turno) => {
    if (!turno) return null;
    const t = String(turno).trim().toLowerCase();
    if (t === 'matutino' || t === 'mañana' || t === 'manana') return 'Matutino';
    if (t === 'vespertino' || t === 'tarde') return 'Vespertino';
    throw new Error(`Turno inválido ("${turno}"). Los valores permitidos son: ${TURNOS_VALIDOS.join(', ')}`);
};

const registrarEstudiante = async (datos) => {
    const datosNormalizados = { ...datos };
    if (datosNormalizados.Turno !== undefined) {
        datosNormalizados.Turno = normalizarTurno(datosNormalizados.Turno);
    } else {
        datosNormalizados.Turno = 'Matutino';
    }

    if (datosNormalizados.CorreoAlterno === '') {
        datosNormalizados.CorreoAlterno = null;
    }

    if (datosNormalizados.Id_Carrera !== undefined && datosNormalizados.Id_Carrera !== null) {
        const carrera = await Carrera.findByPk(datosNormalizados.Id_Carrera);
        if (!carrera) {
            throw new Error(`La carrera con ID ${datosNormalizados.Id_Carrera} no existe`);
        }
    }

    const creado = await Estudiante.create(datosNormalizados);
    return await Estudiante.findByPk(creado.Matricula, {
        include: INCLUDE_CARRERA
    });
};

const obtenerEstudiantes = async (filtros = {}) => {
    const condiciones = {};

    if (filtros.Turno || filtros.turno) {
        condiciones.Turno = normalizarTurno(filtros.Turno || filtros.turno);
    }

    if (filtros.Id_Carrera) {
        condiciones.Id_Carrera = filtros.Id_Carrera;
    }

    return await Estudiante.findAll({
        where: condiciones,
        include: INCLUDE_CARRERA,
        order: [['NombreCompleto', 'ASC']]
    });
};

const actualizarTurnoEstudiante = async (Matricula, Turno) => {
    if (!Matricula) throw new Error('La matrícula del estudiante es obligatoria');
    const turnoNormalizado = normalizarTurno(Turno);
    if (!turnoNormalizado) throw new Error('Debe proporcionar un Turno válido (Matutino o Vespertino)');

    const estudiante = await Estudiante.findByPk(Matricula);
    if (!estudiante) {
        throw new Error(`Estudiante con matrícula ${Matricula} no encontrado`);
    }

    estudiante.Turno = turnoNormalizado;
    await estudiante.save();

    return await Estudiante.findByPk(Matricula, {
        include: INCLUDE_CARRERA
    });
};

const actualizarEstudiante = async (Matricula, datosActualizacion) => {
    if (!Matricula) throw new Error('La matrícula del estudiante es obligatoria');

    const estudiante = await Estudiante.findByPk(Matricula);
    if (!estudiante) {
        throw new Error(`Estudiante con matrícula ${Matricula} no encontrado`);
    }

    if (datosActualizacion.CorreoInstitucional !== undefined) {
        const correoLimpio = String(datosActualizacion.CorreoInstitucional).trim();
        if (!correoLimpio) {
            throw new Error('El CorreoInstitucional no puede quedar vacío');
        }
        if (correoLimpio !== estudiante.CorreoInstitucional) {
            const duplicado = await Estudiante.findOne({
                where: {
                    CorreoInstitucional: correoLimpio,
                    Matricula: { [Op.ne]: Matricula }
                }
            });
            if (duplicado) {
                throw new Error(`Ya existe otro estudiante registrado con el correo ${correoLimpio}`);
            }
        }
        estudiante.CorreoInstitucional = correoLimpio;
    }

    if (datosActualizacion.NombreCompleto !== undefined) {
        const nombreLimpio = String(datosActualizacion.NombreCompleto).trim();
        if (!nombreLimpio) {
            throw new Error('El NombreCompleto del estudiante no puede quedar vacío');
        }
        estudiante.NombreCompleto = nombreLimpio;
    }

    if (datosActualizacion.CorreoAlterno !== undefined) {
        const alterno = datosActualizacion.CorreoAlterno !== null ? String(datosActualizacion.CorreoAlterno).trim() : null;
        estudiante.CorreoAlterno = alterno === '' ? null : alterno;
    }

    if (datosActualizacion.Turno !== undefined && datosActualizacion.Turno !== null && datosActualizacion.Turno !== '') {
        estudiante.Turno = normalizarTurno(datosActualizacion.Turno);
    }

    if (datosActualizacion.Id_Carrera !== undefined) {
        if (datosActualizacion.Id_Carrera === null || datosActualizacion.Id_Carrera === '') {
            throw new Error('El campo Id_Carrera es obligatorio para el estudiante');
        }
        const carrera = await Carrera.findByPk(datosActualizacion.Id_Carrera);
        if (!carrera) {
            throw new Error(`La carrera con ID ${datosActualizacion.Id_Carrera} no existe`);
        }
        estudiante.Id_Carrera = carrera.Id_Carrera;
    }

    await estudiante.save();

    return await Estudiante.findByPk(Matricula, {
        include: INCLUDE_CARRERA
    });
};

const eliminarEstudiante = async (Matricula) => {
    if (!Matricula) throw new Error('La matrícula del estudiante es obligatoria');

    const estudiante = await Estudiante.findByPk(Matricula);
    if (!estudiante) {
        throw new Error(`Estudiante con matrícula ${Matricula} no encontrado`);
    }

    await sequelize.transaction(async (t) => {
        await CursoEREstudiante.destroy({
            where: { Matricula },
            transaction: t
        });
        await EstudianteDocumento.destroy({
            where: { Matricula },
            transaction: t
        });
        await EstudianteTrabajo.destroy({
            where: { Matricula },
            transaction: t
        });
        await estudiante.destroy({ transaction: t });
    });

    return { mensaje: `Estudiante con matrícula ${Matricula} eliminado correctamente` };
};

module.exports = {
    normalizarTurno,
    registrarEstudiante,
    obtenerEstudiantes,
    actualizarTurnoEstudiante,
    actualizarEstudiante,
    eliminarEstudiante
};
