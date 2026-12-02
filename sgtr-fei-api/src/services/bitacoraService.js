const BitacoraAcciones = require('../models/BitacoraAcciones');
const SecretariaGrupo = require('../models/SecretariaGrupo');
const TrabajoRecepcional = require('../models/TrabajoRecepcional');
const estadoTrabajoService = require('./estadoTrabajoService');
const { Op } = require('sequelize');

const registrarAccion = async ({ Nombreaccion, Numero_Personal, Id_TrabajoR, Detalles }, { transaction = null } = {}) => {
    try {
        const opciones = transaction ? { transaction } : {};
        const registro = await BitacoraAcciones.create({
            Nombreaccion,
            Numero_Personal: Numero_Personal || null,
            Id_TrabajoR: Id_TrabajoR || null,
            Detalles: Detalles || null,
            Fecha: new Date()
        }, opciones);
        return registro;
    } catch (error) {
        console.error('Error al registrar en bitácora:', error.message);
        return null;
    }
};

const obtenerBitacora = async (filtros = {}, paginacion = null) => {
    const condiciones = {};

    if (filtros.Numero_Personal) {
        condiciones.Numero_Personal = filtros.Numero_Personal;
    }
    if (filtros.Id_TrabajoR) {
        condiciones.Id_TrabajoR = filtros.Id_TrabajoR;
    }
    if (filtros.Nombreaccion) {
        condiciones.Nombreaccion = { [Op.like]: `%${filtros.Nombreaccion}%` };
    }
    if (filtros.fechaInicio && filtros.fechaFin) {
        condiciones.Fecha = {
            [Op.between]: [new Date(filtros.fechaInicio), new Date(filtros.fechaFin)]
        };
    } else if (filtros.fechaInicio) {
        condiciones.Fecha = { [Op.gte]: new Date(filtros.fechaInicio) };
    } else if (filtros.fechaFin) {
        condiciones.Fecha = { [Op.lte]: new Date(filtros.fechaFin) };
    }

    const queryOpts = {
        where: condiciones,
        include: [
            {
                model: SecretariaGrupo,
                attributes: ['Numero_Personal', 'Nombre', 'ApellidoP', 'ApellidoM', 'CorreoInstitucional', 'Rol'],
                required: false
            },
            {
                model: TrabajoRecepcional,
                attributes: ['Id_TrabajoR', 'Titulo', 'Tomo', 'Folio', 'Modalidad'],
                required: false
            }
        ],
        order: [['Fecha', 'DESC'], ['IdAccion', 'DESC']]
    };

    let rows;
    let total;
    let paginationMeta = null;

    if (paginacion && paginacion.paginado) {
        const res = await BitacoraAcciones.findAndCountAll({
            ...queryOpts,
            limit: paginacion.limit,
            offset: paginacion.offset,
            distinct: true
        });
        rows = res.rows;
        total = res.count;
        paginationMeta = {
            total,
            page: paginacion.page,
            limit: paginacion.limit,
            totalPages: Math.max(1, Math.ceil(total / paginacion.limit))
        };
    } else {
        const limiteSeguro = (paginacion && paginacion.limit) || 500;
        const res = await BitacoraAcciones.findAndCountAll({
            ...queryOpts,
            limit: limiteSeguro,
            distinct: true
        });
        rows = res.rows;
        total = res.count;
    }

    // Resolver en lote los datos del responsable (tanto Academico como SecretariaGrupo) sin N+1
    const mapaResponsables = await estadoTrabajoService.obtenerMapaResponsablesPorIds(
        rows.map((r) => r.Numero_Personal)
    );
    for (const reg of rows) {
        const resp = reg.Numero_Personal ? (mapaResponsables.get(String(reg.Numero_Personal).trim()) || null) : null;
        reg.setDataValue('responsableDetalle', resp);
    }

    if (paginationMeta) {
        return {
            paginado: true,
            registros: rows,
            pagination: paginationMeta
        };
    }

    return {
        paginado: false,
        registros: rows,
        total
    };
};

module.exports = {
    registrarAccion,
    obtenerBitacora
};
