const { Op } = require('sequelize');
const EstadoTrabajoRecepcional = require('../models/EstadoTrabajoRecepcional');
const EstadoLista = require('../models/EstadoLista');
const TrabajoRecepcional = require('../models/TrabajoRecepcional');
const Academico = require('../models/Academico');
const SecretariaGrupo = require('../models/SecretariaGrupo');
const TituloEstudio = require('../models/TituloEstudio');
const RolDirectivo = require('../models/RolDirectivo');
const ParticipantesTrabajo = require('../models/ParticipantesTrabajo');

/**
 * Obtiene el ID (Numero_Personal) del responsable del cambio de estado.
 */
const resolverIdResponsable = async ({ Numero_Personal = null, Id_TrabajoR = null, transaction = null } = {}) => {
    const numLimpio = Numero_Personal !== undefined && Numero_Personal !== null && String(Numero_Personal).trim() !== ''
        ? String(Numero_Personal).trim()
        : null;

    if (numLimpio) {
        return numLimpio;
    }

    if (Id_TrabajoR) {
        const opts = transaction ? { transaction } : {};
        const directorAsignado = await ParticipantesTrabajo.findOne({
            where: { Id_TrabajoR, Id_rol: 1 },
            ...opts
        });
        if (directorAsignado && directorAsignado.Numero_Personal) {
            return directorAsignado.Numero_Personal;
        }
    }

    return null;
};

const formatearAcademicoResponsable = (academico) => {
    const abrev = academico.TituloEstudio?.Abreviatura ? `${academico.TituloEstudio.Abreviatura} ` : '';
    return {
        Numero_Personal: academico.Numero_Personal,
        TipoUsuario: 'Academico',
        NombreCompleto: `${abrev}${academico.Nombre} ${academico.ApellidoP} ${academico.ApellidoM || ''}`.trim(),
        CorreoInstitucional: academico.CorreoInstitucional,
        Rol: academico.RolDirectivo?.Nombre_Rol || 'Profesor',
        TituloEstudio: academico.TituloEstudio || null
    };
};

const formatearSecretariaResponsable = (secretaria) => ({
    Numero_Personal: secretaria.Numero_Personal,
    TipoUsuario: 'SecretariaGrupo',
    NombreCompleto: `${secretaria.Nombre} ${secretaria.ApellidoP} ${secretaria.ApellidoM || ''}`.trim(),
    CorreoInstitucional: secretaria.CorreoInstitucional,
    Rol: secretaria.Rol || 'Secretaria de Grupo',
    TituloEstudio: null
});

/**
 * Consulta la información completa de un responsable (Académico o Secretaria de Grupo) a partir de su ID (Numero_Personal).
 */
const obtenerInfoResponsablePorId = async (Numero_Personal) => {
    if (!Numero_Personal) return null;
    const idLimpio = String(Numero_Personal).trim();

    const academico = await Academico.findByPk(idLimpio, {
        attributes: ['Numero_Personal', 'Nombre', 'ApellidoP', 'ApellidoM', 'CorreoInstitucional', 'Id_Rol', 'Id_Titulo'],
        include: [
            { model: TituloEstudio, attributes: ['Id_Titulo', 'NombreTitulo', 'Abreviatura'] },
            { model: RolDirectivo, attributes: ['Id_Rol', 'Nombre_Rol'] }
        ]
    });

    if (academico) {
        return formatearAcademicoResponsable(academico);
    }

    const secretaria = await SecretariaGrupo.findByPk(idLimpio, {
        attributes: ['Numero_Personal', 'Id_Secretaria', 'Nombre', 'ApellidoP', 'ApellidoM', 'CorreoInstitucional', 'Rol']
    });

    if (secretaria) {
        return formatearSecretariaResponsable(secretaria);
    }

    return {
        Numero_Personal: idLimpio,
        TipoUsuario: 'Desconocido',
        NombreCompleto: null
    };
};

/**
 * Carga en lote (2 queries en lugar de N+1) la información de responsables para múltiples Numero_Personal.
 */
const obtenerMapaResponsablesPorIds = async (numerosPersonal = []) => {
    const ids = [...new Set(numerosPersonal.filter(Boolean).map((n) => String(n).trim()))];
    const mapa = new Map();
    if (ids.length === 0) return mapa;

    const [academicos, secretarias] = await Promise.all([
        Academico.findAll({
            where: { Numero_Personal: { [Op.in]: ids } },
            attributes: ['Numero_Personal', 'Nombre', 'ApellidoP', 'ApellidoM', 'CorreoInstitucional', 'Id_Rol', 'Id_Titulo'],
            include: [
                { model: TituloEstudio, attributes: ['Id_Titulo', 'NombreTitulo', 'Abreviatura'] },
                { model: RolDirectivo, attributes: ['Id_Rol', 'Nombre_Rol'] }
            ]
        }),
        SecretariaGrupo.findAll({
            where: { Numero_Personal: { [Op.in]: ids } },
            attributes: ['Numero_Personal', 'Id_Secretaria', 'Nombre', 'ApellidoP', 'ApellidoM', 'CorreoInstitucional', 'Rol']
        })
    ]);

    for (const acad of academicos) {
        mapa.set(acad.Numero_Personal, formatearAcademicoResponsable(acad));
    }
    for (const sec of secretarias) {
        if (!mapa.has(sec.Numero_Personal)) {
            mapa.set(sec.Numero_Personal, formatearSecretariaResponsable(sec));
        }
    }
    for (const id of ids) {
        if (!mapa.has(id)) {
            mapa.set(id, {
                Numero_Personal: id,
                TipoUsuario: 'Desconocido',
                NombreCompleto: null
            });
        }
    }

    return mapa;
};

/**
 * Registra un nuevo estado almacenando el ID del responsable y la fecha/hora
 * tanto en TrabajoRecepcional como en Estado_TrabajoRecepcional dentro de la transacción si aplica.
 */
const registrarCambioEstado = async (Id_TrabajoR, Id_Estado, opciones = {}) => {
    if (!Id_TrabajoR || !Id_Estado) {
        throw new Error('Se requieren Id_TrabajoR e Id_Estado para registrar el cambio de estado');
    }

    const esFechaDirecta = opciones instanceof Date;
    const fechaCambio = esFechaDirecta ? opciones : (opciones?.Fecha ? new Date(opciones.Fecha) : new Date());
    const Numero_Personal = !esFechaDirecta ? (opciones?.Numero_Personal || null) : null;
    const actualizarTrabajo = !esFechaDirecta && opciones?.actualizarTrabajo !== undefined ? opciones.actualizarTrabajo : true;
    const transaction = !esFechaDirecta ? (opciones?.transaction || null) : null;
    const opts = transaction ? { transaction } : {};

    const idResponsable = await resolverIdResponsable({
        Numero_Personal,
        Id_TrabajoR,
        transaction
    });

    if (actualizarTrabajo) {
        await TrabajoRecepcional.update(
            {
                Id_Estado,
                Fecha_Cambio_Estado: fechaCambio,
                Numero_Personal_Estado: idResponsable
            },
            { where: { Id_TrabajoR }, ...opts }
        );
    }

    return await EstadoTrabajoRecepcional.create({
        Id_TrabajoR,
        Id_Estado,
        Fecha: fechaCambio,
        Numero_Personal: idResponsable
    }, opts);
};

/**
 * Obtiene la cronología completa de estados por los que ha pasado un trabajo recepcional,
 * resolviendo responsables en lote sin consultas N+1.
 */
const obtenerHistorialPorTrabajo = async (Id_TrabajoR) => {
    const trabajo = await TrabajoRecepcional.findByPk(Id_TrabajoR);
    if (!trabajo) {
        throw new Error('Trabajo recepcional no encontrado');
    }

    const registros = await EstadoTrabajoRecepcional.findAll({
        where: { Id_TrabajoR },
        include: [
            {
                model: EstadoLista,
                attributes: ['Id_Estado', 'EstadoNombre']
            }
        ],
        order: [['Fecha', 'ASC'], ['Id_EstadoTrabajo', 'ASC']]
    });

    const mapaResponsables = await obtenerMapaResponsablesPorIds(
        registros.map((r) => r.Numero_Personal)
    );

    for (const reg of registros) {
        reg.setDataValue(
            'responsableDetalle',
            reg.Numero_Personal ? (mapaResponsables.get(String(reg.Numero_Personal).trim()) || null) : null
        );
    }

    return registros;
};

module.exports = {
    resolverIdResponsable,
    obtenerInfoResponsablePorId,
    obtenerMapaResponsablesPorIds,
    registrarCambioEstado,
    obtenerHistorialPorTrabajo
};
