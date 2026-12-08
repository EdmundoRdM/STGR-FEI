const { Op } = require('sequelize');
const sequelize = require('../config/database');
const bcrypt = require('bcrypt');
const Academico = require('../models/Academico');
const RolDirectivo = require('../models/RolDirectivo');
const Carrera = require('../models/Carrera');
const TituloEstudio = require('../models/TituloEstudio');
const AcademicoCursoER = require('../models/AcademicoCursoER');
const ParticipantesTrabajo = require('../models/ParticipantesTrabajo');
const TrabajoRecepcional = require('../models/TrabajoRecepcional');
const EstadoTrabajoRecepcional = require('../models/EstadoTrabajoRecepcional');
const BitacoraAcciones = require('../models/BitacoraAcciones');
const bitacoraService = require('./bitacoraService');
const { AppError } = require('../utils/errorHandler');

const INCLUDE_DETALLE_ACADEMICO = [
    { model: RolDirectivo, attributes: ['Id_Rol', 'Nombre_Rol'] },
    { model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] },
    { model: TituloEstudio, attributes: ['Id_Titulo', 'NombreTitulo', 'Abreviatura'] }
];

const normalizarFkOpcional = (valor) => {
    if (valor === undefined) return undefined;
    if (valor === null || valor === '' || valor === 'null') return null;
    const num = parseInt(valor, 10);
    return Number.isNaN(num) ? valor : num;
};

const validarRelacionesAcademico = async ({ Id_Carrera, Id_Rol, Id_Titulo }) => {
    if (Id_Titulo !== undefined && Id_Titulo !== null) {
        const titulo = await TituloEstudio.findByPk(Id_Titulo);
        if (!titulo) {
            throw new Error(`El título de estudio con ID ${Id_Titulo} no existe en el catálogo`);
        }
    }
    if (Id_Carrera !== undefined && Id_Carrera !== null) {
        const carrera = await Carrera.findByPk(Id_Carrera);
        if (!carrera) {
            throw new Error(`La carrera con ID ${Id_Carrera} no existe en el catálogo`);
        }
    }
    if (Id_Rol !== undefined && Id_Rol !== null) {
        const rol = await RolDirectivo.findByPk(Id_Rol);
        if (!rol) {
            throw new Error(`El rol directivo con ID ${Id_Rol} no existe en el catálogo`);
        }
    }
};

const registrarAcademico = async (datos) => {
    const idTitulo = normalizarFkOpcional(datos.Id_Titulo);
    const idCarrera = normalizarFkOpcional(datos.Id_Carrera);
    const idRol = normalizarFkOpcional(datos.Id_Rol);

    await validarRelacionesAcademico({
        Id_Carrera: idCarrera,
        Id_Rol: idRol,
        Id_Titulo: idTitulo
    });

    const contraseniaPlana = datos.Contrasenia || datos.Password;
    if (!contraseniaPlana) {
        throw new Error('Se requiere proporcionar la contraseña (Contrasenia) para registrar al académico');
    }

    const salt = await bcrypt.genSalt(10);
    const contraseniaEncriptada = await bcrypt.hash(contraseniaPlana, salt);

    const datosSeguros = {
        ...datos,
        Id_Carrera: idCarrera !== undefined ? idCarrera : null,
        Id_Rol: idRol !== undefined ? idRol : null,
        Id_Titulo: idTitulo !== undefined ? idTitulo : null,
        Contrasenia: contraseniaEncriptada
    };

    const academicoCreado = await Academico.create(datosSeguros);

    return await Academico.findByPk(academicoCreado.Numero_Personal, {
        attributes: { exclude: ['Contrasenia'] },
        include: INCLUDE_DETALLE_ACADEMICO
    });
};

const obtenerAcademicos = async (filtros = {}) => {
    const condiciones = {};
    if (filtros.Id_Carrera) condiciones.Id_Carrera = filtros.Id_Carrera;
    if (filtros.Id_Rol) condiciones.Id_Rol = filtros.Id_Rol;
    if (filtros.Id_Titulo) condiciones.Id_Titulo = filtros.Id_Titulo;

    return await Academico.findAll({
        where: condiciones,
        attributes: { exclude: ['Contrasenia'] },
        include: INCLUDE_DETALLE_ACADEMICO
    });
};

const obtenerPerfilAcademico = async (Numero_Personal) => {
    if (!Numero_Personal) return null;

    const academico = await Academico.findByPk(Numero_Personal, {
        include: INCLUDE_DETALLE_ACADEMICO,
        attributes: { exclude: ['Contrasenia'] }
    });

    if (!academico) return null;

    const nombreRol = academico.RolDirectivo?.Nombre_Rol || academico.Rol_Directivo?.Nombre_Rol || null;
    const tituloObj = academico.TituloEstudio || academico.Titulo_Estudio || null;

    let tipoRol = 'Profesor';
    if (nombreRol) {
        const rolNorm = nombreRol.toLowerCase();
        if (rolNorm.includes('director') && (rolNorm.includes('facultad') || rolNorm.includes('factuldad'))) {
            tipoRol = 'Director_Facultad';
        } else if (rolNorm.includes('secretari')) {
            tipoRol = 'Secretario_Facultad';
        } else if (rolNorm.includes('coordinador')) {
            tipoRol = 'Coordinador_Academico';
        } else if (rolNorm.includes('carrera') || rolNorm.includes('jefe')) {
            tipoRol = 'Director_Carrera';
        } else if (rolNorm.includes('admin')) {
            tipoRol = 'Administrador';
        } else {
            tipoRol = 'Directivo';
        }
    }

    return {
        academico,
        tipoRol,
        nombreRol: nombreRol || 'Profesor',
        Id_Carrera: academico.Id_Carrera,
        Id_Titulo: academico.Id_Titulo,
        tituloEstudio: tituloObj ? tituloObj.NombreTitulo : null,
        abreviaturaTitulo: tituloObj ? tituloObj.Abreviatura : null
    };
};

const actualizarAcademico = async (Numero_Personal, datosActualizacion) => {
    const academico = await Academico.findByPk(Numero_Personal);
    if (!academico) {
        throw new AppError(`Académico con número de personal ${Numero_Personal} no encontrado`, 404);
    }

    const numeroActual = academico.Numero_Personal;
    let numeroFinal = numeroActual;

    if (datosActualizacion.Numero_Personal !== undefined) {
        const nuevoNumero = String(datosActualizacion.Numero_Personal).trim();
        if (!nuevoNumero) {
            throw new AppError('El número de personal no puede quedar vacío', 400);
        }
        if (nuevoNumero !== numeroActual) {
            const duplicadoNumero = await Academico.findByPk(nuevoNumero);
            if (
                duplicadoNumero &&
                String(duplicadoNumero.Numero_Personal).toLowerCase() !== String(numeroActual).toLowerCase()
            ) {
                throw new AppError(`Ya existe un académico registrado con el número de personal ${nuevoNumero}`, 409);
            }
            numeroFinal = nuevoNumero;
        }
    }

    const datosNormalizados = { ...datosActualizacion };
    if (datosNormalizados.CorreoInstitucional !== undefined) {
        const correoLimpio = String(datosNormalizados.CorreoInstitucional).trim();
        if (!correoLimpio) {
            throw new AppError('El correo institucional no puede quedar vacío', 400);
        }
        if (correoLimpio !== academico.CorreoInstitucional) {
            const duplicadoCorreo = await Academico.findOne({
                where: {
                    CorreoInstitucional: correoLimpio,
                    Numero_Personal: { [Op.ne]: numeroActual }
                }
            });
            if (duplicadoCorreo) {
                throw new AppError(`El correo ${correoLimpio} ya está registrado en otro académico`, 409);
            }
        }
        datosNormalizados.CorreoInstitucional = correoLimpio;
    }

    if (datosNormalizados.Id_Carrera !== undefined) {
        datosNormalizados.Id_Carrera = normalizarFkOpcional(datosNormalizados.Id_Carrera);
    }
    if (datosNormalizados.Id_Rol !== undefined) {
        datosNormalizados.Id_Rol = normalizarFkOpcional(datosNormalizados.Id_Rol);
    }
    if (datosNormalizados.Id_Titulo !== undefined) {
        datosNormalizados.Id_Titulo = normalizarFkOpcional(datosNormalizados.Id_Titulo);
    }

    await validarRelacionesAcademico({
        Id_Carrera: datosNormalizados.Id_Carrera,
        Id_Rol: datosNormalizados.Id_Rol,
        Id_Titulo: datosNormalizados.Id_Titulo
    });

    const cambios = {};
    const camposPermitidos = ['Nombre', 'ApellidoP', 'ApellidoM', 'CorreoInstitucional', 'Id_Carrera', 'Id_Rol', 'Id_Titulo'];
    camposPermitidos.forEach((campo) => {
        if (datosNormalizados[campo] !== undefined) {
            cambios[campo] = typeof datosNormalizados[campo] === 'string'
                ? datosNormalizados[campo].trim()
                : datosNormalizados[campo];
        }
    });

    if (datosNormalizados.Contrasenia && String(datosNormalizados.Contrasenia).trim() !== '') {
        const salt = await bcrypt.genSalt(10);
        cambios.Contrasenia = await bcrypt.hash(String(datosNormalizados.Contrasenia), salt);
    }

    if (numeroFinal !== numeroActual) {
        cambios.Numero_Personal = numeroFinal;
    }

    await sequelize.transaction(async (t) => {
        await Academico.update(cambios, {
            where: { Numero_Personal: numeroActual },
            transaction: t
        });

        if (numeroFinal !== numeroActual) {
            await BitacoraAcciones.update(
                { Numero_Personal: numeroFinal },
                { where: { Numero_Personal: numeroActual }, transaction: t }
            );
            await TrabajoRecepcional.update(
                { Numero_Personal_Estado: numeroFinal },
                { where: { Numero_Personal_Estado: numeroActual }, transaction: t }
            );
            await EstadoTrabajoRecepcional.update(
                { Numero_Personal: numeroFinal },
                { where: { Numero_Personal: numeroActual }, transaction: t }
            );
        }
    });

    return await Academico.findByPk(numeroFinal, {
        attributes: { exclude: ['Contrasenia'] },
        include: INCLUDE_DETALLE_ACADEMICO
    });
};

const eliminarAcademico = async (Numero_Personal) => {
    const academico = await Academico.findByPk(Numero_Personal);
    if (!academico) {
        throw new Error(`Académico con número de personal ${Numero_Personal} no encontrado`);
    }

    const nombreCompleto = `${academico.Nombre} ${academico.ApellidoP} ${academico.ApellidoM || ''}`.trim();

    await sequelize.transaction(async (t) => {
        await BitacoraAcciones.update(
            { Numero_Personal: null },
            { where: { Numero_Personal }, transaction: t }
        );
        await TrabajoRecepcional.update(
            { Numero_Personal_Estado: null },
            { where: { Numero_Personal_Estado: Numero_Personal }, transaction: t }
        );
        await EstadoTrabajoRecepcional.update(
            { Numero_Personal: null },
            { where: { Numero_Personal }, transaction: t }
        );
        await AcademicoCursoER.destroy({
            where: { Numero_Personal },
            transaction: t
        });
        await ParticipantesTrabajo.destroy({
            where: { Numero_Personal },
            transaction: t
        });
        await academico.destroy({ transaction: t });
    });

    await bitacoraService.registrarAccion({
        Nombreaccion: 'Baja de académico',
        Numero_Personal: null,
        Detalles: `Se eliminó al académico ${nombreCompleto} (${Numero_Personal})`
    });

    return { mensaje: `Académico con número de personal ${Numero_Personal} eliminado correctamente` };
};

module.exports = {
    registrarAcademico,
    obtenerAcademicos,
    obtenerPerfilAcademico,
    actualizarAcademico,
    eliminarAcademico
};
