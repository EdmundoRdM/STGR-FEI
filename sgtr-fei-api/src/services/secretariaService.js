const { Op } = require('sequelize');
const sequelize = require('../config/database');
const SecretariaGrupo = require('../models/SecretariaGrupo');
const BitacoraAcciones = require('../models/BitacoraAcciones');
const TrabajoRecepcional = require('../models/TrabajoRecepcional');
const EstadoTrabajoRecepcional = require('../models/EstadoTrabajoRecepcional');
const bcrypt = require('bcrypt');
const bitacoraService = require('./bitacoraService');
const { AppError } = require('../utils/errorHandler');

const crearSecretaria = async (datos) => {
    const { Numero_Personal, Nombre, ApellidoP, ApellidoM, CorreoInstitucional, Contrasenia, Rol } = datos;

    if (!Numero_Personal || !Nombre || !ApellidoP || !ApellidoM || !CorreoInstitucional) {
        throw new AppError(
            'Todos los campos obligatorios deben ser proporcionados: Numero_Personal, Nombre, ApellidoP, ApellidoM, CorreoInstitucional',
            400
        );
    }

    const numeroLimpio = String(Numero_Personal).trim();
    const correoLimpio = String(CorreoInstitucional).trim();

    const existeNumero = await SecretariaGrupo.findByPk(numeroLimpio);
    if (existeNumero) {
        throw new AppError(`Ya existe una secretaria registrada con el número de personal ${numeroLimpio}`, 409);
    }

    const existeCorreo = await SecretariaGrupo.findOne({ where: { CorreoInstitucional: correoLimpio } });
    if (existeCorreo) {
        throw new AppError(`Ya existe una secretaria registrada con el correo ${correoLimpio}`, 409);
    }

    let passwordHasheada = null;
    if (Contrasenia) {
        passwordHasheada = await bcrypt.hash(Contrasenia, 10);
    }

    const nuevaSecretaria = await SecretariaGrupo.create({
        Numero_Personal: numeroLimpio,
        Nombre,
        ApellidoP,
        ApellidoM,
        CorreoInstitucional: correoLimpio,
        Contrasenia: passwordHasheada,
        Rol: Rol || 'Secretaria de Grupo'
    });

    await bitacoraService.registrarAccion({
        Nombreaccion: 'Alta de secretaria de grupo',
        Numero_Personal: nuevaSecretaria.Numero_Personal,
        Detalles: `Se registró a la secretaria ${Nombre} ${ApellidoP} (${numeroLimpio})`
    });

    const respuesta = nuevaSecretaria.toJSON();
    delete respuesta.Contrasenia;
    return respuesta;
};

const obtenerSecretarias = async (filtros = {}) => {
    const condiciones = {};
    if (filtros.Rol) {
        condiciones.Rol = filtros.Rol;
    }

    return await SecretariaGrupo.findAll({
        where: condiciones,
        attributes: { exclude: ['Contrasenia'] },
        order: [['Numero_Personal', 'ASC']]
    });
};

const obtenerSecretariaPorId = async (id) => {
    let secretaria = await SecretariaGrupo.findByPk(id, {
        attributes: { exclude: ['Contrasenia'] }
    });

    if (!secretaria && !isNaN(id)) {
        secretaria = await SecretariaGrupo.findOne({
            where: { Id_Secretaria: id },
            attributes: { exclude: ['Contrasenia'] }
        });
    }

    if (!secretaria) {
        throw new AppError(`Secretaria no encontrada con identificador ${id}`, 404);
    }

    return secretaria;
};

const actualizarSecretaria = async (id, datosActualizacion) => {
    let secretaria = await SecretariaGrupo.findByPk(id);

    if (!secretaria && !isNaN(id)) {
        secretaria = await SecretariaGrupo.findOne({ where: { Id_Secretaria: id } });
    }

    if (!secretaria) {
        throw new AppError(`Secretaria no encontrada con identificador ${id}`, 404);
    }

    const numeroActual = secretaria.Numero_Personal;
    let numeroFinal = numeroActual;

    if (datosActualizacion.Numero_Personal !== undefined) {
        const nuevoNumero = String(datosActualizacion.Numero_Personal).trim();
        if (!nuevoNumero) {
            throw new AppError('El número de personal no puede quedar vacío', 400);
        }
        if (nuevoNumero !== numeroActual) {
            const numeroExistente = await SecretariaGrupo.findByPk(nuevoNumero);
            if (
                numeroExistente &&
                String(numeroExistente.Numero_Personal).toLowerCase() !== String(numeroActual).toLowerCase()
            ) {
                throw new AppError(`Ya existe una secretaria registrada con el número de personal ${nuevoNumero}`, 409);
            }
            numeroFinal = nuevoNumero;
        }
    }

    if (datosActualizacion.CorreoInstitucional !== undefined) {
        const correoLimpio = String(datosActualizacion.CorreoInstitucional).trim();
        if (!correoLimpio) {
            throw new AppError('El correo institucional no puede quedar vacío', 400);
        }
        if (correoLimpio !== secretaria.CorreoInstitucional) {
            const correoExistente = await SecretariaGrupo.findOne({
                where: {
                    CorreoInstitucional: correoLimpio,
                    Numero_Personal: { [Op.ne]: numeroActual }
                }
            });
            if (correoExistente) {
                throw new AppError(`El correo ${correoLimpio} ya está registrado`, 409);
            }
        }
    }

    const cambios = {};
    const camposPermitidos = ['Nombre', 'ApellidoP', 'ApellidoM', 'CorreoInstitucional', 'Rol'];
    camposPermitidos.forEach((campo) => {
        if (datosActualizacion[campo] !== undefined) {
            cambios[campo] = typeof datosActualizacion[campo] === 'string'
                ? datosActualizacion[campo].trim()
                : datosActualizacion[campo];
        }
    });

    if (datosActualizacion.Contrasenia && String(datosActualizacion.Contrasenia).trim() !== '') {
        cambios.Contrasenia = await bcrypt.hash(String(datosActualizacion.Contrasenia), 10);
    }

    if (numeroFinal !== numeroActual) {
        cambios.Numero_Personal = numeroFinal;
    }

    await sequelize.transaction(async (t) => {
        await SecretariaGrupo.update(cambios, {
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

    const actualizada = await SecretariaGrupo.findByPk(numeroFinal, {
        attributes: { exclude: ['Contrasenia'] }
    });

    await bitacoraService.registrarAccion({
        Nombreaccion: 'Actualización de secretaria de grupo',
        Numero_Personal: actualizada.Numero_Personal,
        Detalles: `Se actualizaron los datos de la secretaria ${actualizada.Nombre} ${actualizada.ApellidoP} (${numeroFinal})`
    });

    return actualizada.toJSON();
};

const eliminarSecretaria = async (id) => {
    let secretaria = await SecretariaGrupo.findByPk(id);

    if (!secretaria && !isNaN(id)) {
        secretaria = await SecretariaGrupo.findOne({ where: { Id_Secretaria: id } });
    }

    if (!secretaria) {
        throw new AppError(`Secretaria no encontrada con identificador ${id}`, 404);
    }

    const numPersonal = secretaria.Numero_Personal;
    await sequelize.transaction(async (t) => {
        await BitacoraAcciones.update(
            { Numero_Personal: null },
            { where: { Numero_Personal: numPersonal }, transaction: t }
        );
        await TrabajoRecepcional.update(
            { Numero_Personal_Estado: null },
            { where: { Numero_Personal_Estado: numPersonal }, transaction: t }
        );
        await EstadoTrabajoRecepcional.update(
            { Numero_Personal: null },
            { where: { Numero_Personal: numPersonal }, transaction: t }
        );
        await secretaria.destroy({ transaction: t });
    });

    await bitacoraService.registrarAccion({
        Nombreaccion: 'Baja de secretaria de grupo',
        Numero_Personal: null,
        Detalles: `Se eliminó el registro de la secretaria con número de personal ${numPersonal}`
    });

    return { mensaje: `Secretaria con número personal ${numPersonal} eliminada exitosamente` };
};

module.exports = {
    crearSecretaria,
    obtenerSecretarias,
    obtenerSecretariaPorId,
    actualizarSecretaria,
    eliminarSecretaria
};
