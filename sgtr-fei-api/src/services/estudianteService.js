const { Op } = require('sequelize');
const sequelize = require('../config/database');
const Estudiante = require('../models/Estudiante');
const Carrera = require('../models/Carrera');
const CursoEREstudiante = require('../models/CursoEREstudiante');
const EstudianteDocumento = require('../models/EstudianteDocumento');
const EstudianteTrabajo = require('../models/EstudianteTrabajo');
const { AppError } = require('../utils/errorHandler');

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
    if (!Matricula) throw new AppError('La matrícula del estudiante es obligatoria', 400);

    const estudiante = await Estudiante.findByPk(Matricula);
    if (!estudiante) {
        throw new AppError(`Estudiante con matrícula ${Matricula} no encontrado`, 404);
    }

    const matriculaActual = estudiante.Matricula;
    let matriculaFinal = matriculaActual;

    if (datosActualizacion.Matricula !== undefined) {
        const nuevaMatricula = String(datosActualizacion.Matricula).trim();
        if (!nuevaMatricula) {
            throw new AppError('La matrícula no puede quedar vacía', 400);
        }
        if (nuevaMatricula !== matriculaActual) {
            const duplicada = await Estudiante.findByPk(nuevaMatricula);
            if (
                duplicada &&
                String(duplicada.Matricula).toLowerCase() !== String(matriculaActual).toLowerCase()
            ) {
                throw new AppError(`Ya existe otro estudiante registrado con la matrícula ${nuevaMatricula}`, 409);
            }
            matriculaFinal = nuevaMatricula;
        }
    }

    const cambios = {};

    if (datosActualizacion.CorreoInstitucional !== undefined) {
        const correoLimpio = String(datosActualizacion.CorreoInstitucional).trim();
        if (!correoLimpio) {
            throw new AppError('El CorreoInstitucional no puede quedar vacío', 400);
        }
        if (correoLimpio !== estudiante.CorreoInstitucional) {
            const duplicado = await Estudiante.findOne({
                where: {
                    CorreoInstitucional: correoLimpio,
                    Matricula: { [Op.ne]: matriculaActual }
                }
            });
            if (duplicado) {
                throw new AppError(`Ya existe otro estudiante registrado con el correo ${correoLimpio}`, 409);
            }
        }
        cambios.CorreoInstitucional = correoLimpio;
    }

    if (datosActualizacion.NombreCompleto !== undefined) {
        const nombreLimpio = String(datosActualizacion.NombreCompleto).trim();
        if (!nombreLimpio) {
            throw new AppError('El NombreCompleto del estudiante no puede quedar vacío', 400);
        }
        cambios.NombreCompleto = nombreLimpio;
    }

    if (datosActualizacion.CorreoAlterno !== undefined) {
        const alterno = datosActualizacion.CorreoAlterno !== null ? String(datosActualizacion.CorreoAlterno).trim() : null;
        cambios.CorreoAlterno = alterno === '' ? null : alterno;
    }

    if (datosActualizacion.Turno !== undefined && datosActualizacion.Turno !== null && datosActualizacion.Turno !== '') {
        cambios.Turno = normalizarTurno(datosActualizacion.Turno);
    }

    if (datosActualizacion.Id_Carrera !== undefined) {
        if (datosActualizacion.Id_Carrera === null || datosActualizacion.Id_Carrera === '') {
            throw new AppError('El campo Id_Carrera es obligatorio para el estudiante', 400);
        }
        const carrera = await Carrera.findByPk(datosActualizacion.Id_Carrera);
        if (!carrera) {
            throw new AppError(`La carrera con ID ${datosActualizacion.Id_Carrera} no existe`, 400);
        }
        cambios.Id_Carrera = carrera.Id_Carrera;
    }

    if (matriculaFinal !== matriculaActual) {
        cambios.Matricula = matriculaFinal;
    }

    if (Object.keys(cambios).length > 0) {
        await sequelize.transaction(async (t) => {
            await Estudiante.update(cambios, {
                where: { Matricula: matriculaActual },
                transaction: t
            });
        });
    }

    return await Estudiante.findByPk(matriculaFinal, {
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
