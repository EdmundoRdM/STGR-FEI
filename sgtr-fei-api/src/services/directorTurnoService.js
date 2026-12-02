const { Op } = require('sequelize');
const DirectorEnTurno = require('../models/DirectorEnTurno');
const TituloEstudio = require('../models/TituloEstudio');
const bitacoraService = require('./bitacoraService');

/**
 * Obtiene el catálogo de títulos de estudio (Licenciado, Maestro, Doctor)
 */
const obtenerCatalogoTitulos = async () => {
    return await TituloEstudio.findAll({
        order: [['Id_Titulo', 'ASC']]
    });
};

/**
 * Registra un nuevo Director en Turno validando fechas y título de estudio
 */
const crearDirectorEnTurno = async (datos, Numero_Personal = null) => {
    const { NombreCompleto, Periodo_Inicio, Periodo_Fin, Id_Titulo } = datos;

    if (!NombreCompleto || !Periodo_Inicio || !Periodo_Fin || !Id_Titulo) {
        throw new Error('Los campos NombreCompleto, Periodo_Inicio, Periodo_Fin e Id_Titulo son obligatorios');
    }

    const fechaInicio = new Date(Periodo_Inicio);
    const fechaFin = new Date(Periodo_Fin);

    if (isNaN(fechaInicio.getTime()) || isNaN(fechaFin.getTime())) {
        throw new Error('Las fechas Periodo_Inicio y Periodo_Fin deben tener un formato válido (YYYY-MM-DD)');
    }

    if (fechaFin <= fechaInicio) {
        throw new Error('La fecha de fin del puesto (Periodo_Fin) debe ser posterior a la fecha de inicio (Periodo_Inicio)');
    }

    const titulo = await TituloEstudio.findByPk(Id_Titulo);
    if (!titulo) {
        throw new Error(`El título de estudio con ID ${Id_Titulo} no existe en el catálogo`);
    }

    const nuevoDirector = await DirectorEnTurno.create({
        NombreCompleto: NombreCompleto.trim(),
        Periodo_Inicio,
        Periodo_Fin,
        Id_Titulo
    });

    await bitacoraService.registrarAccion({
        Nombreaccion: 'Registro de Director en Turno',
        Numero_Personal,
        Detalles: `Se registró a ${titulo.Abreviatura || titulo.NombreTitulo} ${NombreCompleto} como Director en Turno (${Periodo_Inicio} a ${Periodo_Fin})`
    });

    return await obtenerDirectorEnTurnoPorId(nuevoDirector.Id_DirectorTurno);
};

/**
 * Lista todos los Directores en Turno registrados, ordenados del más reciente al más antiguo
 */
const obtenerDirectoresEnTurno = async () => {
    return await DirectorEnTurno.findAll({
        include: [
            {
                model: TituloEstudio,
                attributes: ['Id_Titulo', 'NombreTitulo', 'Abreviatura']
            }
        ],
        order: [['Periodo_Inicio', 'DESC'], ['Id_DirectorTurno', 'DESC']]
    });
};

/**
 * Obtiene el Director en Turno vigente a una fecha dada (por defecto la fecha actual).
 * Si ninguna fecha contiene exactamente el día consultado, retorna el registro con fecha de fin más reciente.
 */
const obtenerDirectorVigente = async (fechaConsulta = null) => {
    const fechaRef = fechaConsulta
        ? new Date(fechaConsulta).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0];

    let directorVigente = await DirectorEnTurno.findOne({
        where: {
            Periodo_Inicio: { [Op.lte]: fechaRef },
            Periodo_Fin: { [Op.gte]: fechaRef }
        },
        include: [
            {
                model: TituloEstudio,
                attributes: ['Id_Titulo', 'NombreTitulo', 'Abreviatura']
            }
        ],
        order: [['Periodo_Inicio', 'DESC']]
    });

    if (!directorVigente) {
        directorVigente = await DirectorEnTurno.findOne({
            include: [
                {
                    model: TituloEstudio,
                    attributes: ['Id_Titulo', 'NombreTitulo', 'Abreviatura']
                }
            ],
            order: [['Periodo_Fin', 'DESC']]
        });
    }

    return directorVigente;
};

/**
 * Obtiene el detalle de un Director en Turno por su ID
 */
const obtenerDirectorEnTurnoPorId = async (id) => {
    const director = await DirectorEnTurno.findByPk(id, {
        include: [
            {
                model: TituloEstudio,
                attributes: ['Id_Titulo', 'NombreTitulo', 'Abreviatura']
            }
        ]
    });

    if (!director) {
        throw new Error(`Director en turno con ID ${id} no encontrado`);
    }

    return director;
};

/**
 * Actualiza los datos de un Director en Turno
 */
const actualizarDirectorEnTurno = async (id, datosActualizacion, Numero_Personal = null) => {
    const director = await DirectorEnTurno.findByPk(id);
    if (!director) {
        throw new Error(`Director en turno con ID ${id} no encontrado`);
    }

    const fechaInicioStr = datosActualizacion.Periodo_Inicio !== undefined ? datosActualizacion.Periodo_Inicio : director.Periodo_Inicio;
    const fechaFinStr = datosActualizacion.Periodo_Fin !== undefined ? datosActualizacion.Periodo_Fin : director.Periodo_Fin;

    const fechaInicio = new Date(fechaInicioStr);
    const fechaFin = new Date(fechaFinStr);

    if (isNaN(fechaInicio.getTime()) || isNaN(fechaFin.getTime())) {
        throw new Error('Las fechas Periodo_Inicio y Periodo_Fin deben tener un formato válido (YYYY-MM-DD)');
    }

    if (fechaFin <= fechaInicio) {
        throw new Error('La fecha de fin del puesto (Periodo_Fin) debe ser posterior a la fecha de inicio (Periodo_Inicio)');
    }

    if (datosActualizacion.Id_Titulo !== undefined) {
        const titulo = await TituloEstudio.findByPk(datosActualizacion.Id_Titulo);
        if (!titulo) {
            throw new Error(`El título de estudio con ID ${datosActualizacion.Id_Titulo} no existe en el catálogo`);
        }
    }

    const camposPermitidos = ['NombreCompleto', 'Periodo_Inicio', 'Periodo_Fin', 'Id_Titulo'];
    camposPermitidos.forEach(campo => {
        if (datosActualizacion[campo] !== undefined) {
            director[campo] = datosActualizacion[campo];
        }
    });

    await director.save();

    await bitacoraService.registrarAccion({
        Nombreaccion: 'Actualización de Director en Turno',
        Numero_Personal,
        Detalles: `Se actualizó el registro del Director en Turno: ${director.NombreCompleto}`
    });

    return await obtenerDirectorEnTurnoPorId(id);
};

/**
 * Elimina un registro de Director en Turno
 */
const eliminarDirectorEnTurno = async (id, Numero_Personal = null) => {
    const director = await DirectorEnTurno.findByPk(id);
    if (!director) {
        throw new Error(`Director en turno con ID ${id} no encontrado`);
    }

    const nombre = director.NombreCompleto;
    await director.destroy();

    await bitacoraService.registrarAccion({
        Nombreaccion: 'Eliminación de Director en Turno',
        Numero_Personal,
        Detalles: `Se eliminó el registro del Director en Turno: ${nombre} (ID: ${id})`
    });

    return { mensaje: 'Registro de Director en Turno eliminado correctamente' };
};

module.exports = {
    obtenerCatalogoTitulos,
    crearDirectorEnTurno,
    obtenerDirectoresEnTurno,
    obtenerDirectorVigente,
    obtenerDirectorEnTurnoPorId,
    actualizarDirectorEnTurno,
    eliminarDirectorEnTurno
};

