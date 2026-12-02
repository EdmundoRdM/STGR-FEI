const { Op } = require('sequelize');
const TrabajoRecepcional = require('../models/TrabajoRecepcional');
const Carrera = require('../models/Carrera');

const MIN_FOLIO = 1;
const MAX_FOLIO = 100;

/**
 * Extrae el valor numérico de folio desde un payload aceptando `Folio` o el alias heredado `Numero_Folio`.
 */
const extraerFolioEntrada = ({ Folio, Numero_Folio } = {}) => (
    Folio !== undefined ? Folio : Numero_Folio
);

/**
 * Convierte y valida que un parámetro sea un número entero estricto.
 */
const parseEnteroEstricto = (valor, nombreCampo) => {
    if (valor === undefined || valor === null || valor === '' || !Number.isInteger(Number(valor))) {
        throw new Error(`El campo ${nombreCampo} debe ser un número entero válido.`);
    }
    return parseInt(valor, 10);
};

/**
 * Valida las reglas de rango para Tomo (>= 1) y Folio (1..100, o 0 para limpiar/pendiente).
 */
const validarRangosTomoYFolio = (Tomo, Folio, { permitirCero = false } = {}) => {
    const tomo = parseEnteroEstricto(Tomo, 'Tomo');
    if (tomo < 1) {
        throw new Error('El Tomo del libro debe ser mayor o igual a 1.');
    }

    const folio = parseEnteroEstricto(Folio, 'Folio');
    const minimoPermitido = permitirCero ? 0 : MIN_FOLIO;
    if (folio < minimoPermitido || folio > MAX_FOLIO) {
        throw new Error(
            `El Folio (${folio}) es inválido. Los libros de actas de la UV contienen folios del ${MIN_FOLIO} al ${MAX_FOLIO}${permitirCero ? ' (o 0 para dejar pendiente)' : ''}.`
        );
    }

    return { tomo, folio };
};

/**
 * Calcula el siguiente Tomo y Folio disponible en orden del 1 al 100.
 * Si el último folio guardado llegó a 100, avanza automáticamente al siguiente tomo en el folio 1.
 */
const calcularSiguienteTomoYFolio = (tomoActual, folioActual) => {
    if (!tomoActual || !folioActual) {
        return { Tomo: tomoActual || 1, Folio: 1 };
    }
    if (folioActual >= MAX_FOLIO) {
        return { Tomo: tomoActual + 1, Folio: MIN_FOLIO };
    }
    return { Tomo: tomoActual, Folio: folioActual + 1 };
};

/**
 * Verifica si una combinación de Tomo y Folio ya se encuentra registrada en TrabajoRecepcional.
 * Si se envía `Id_Carrera`, restringe la verificación a esa carrera.
 * Si se envía `Id_TrabajoR`, excluye ese registro (útil en actualizaciones).
 */
const verificarFolioRegistrado = async ({ Id_Carrera = null, Tomo, Folio, Numero_Folio, Id_TrabajoR = null, transaction = null, lock = null }) => {
    const folioEntrada = extraerFolioEntrada({ Folio, Numero_Folio });
    const { tomo, folio } = validarRangosTomoYFolio(Tomo, folioEntrada);

    const condicion = {
        Tomo: tomo,
        Folio: folio
    };

    if (Id_Carrera !== undefined && Id_Carrera !== null && Id_Carrera !== '') {
        condicion.Id_Carrera = parseEnteroEstricto(Id_Carrera, 'Id_Carrera');
    }

    if (Id_TrabajoR !== undefined && Id_TrabajoR !== null && Id_TrabajoR !== '') {
        condicion.Id_TrabajoR = { [Op.ne]: parseEnteroEstricto(Id_TrabajoR, 'Id_TrabajoR') };
    }

    const queryOpts = {
        where: condicion,
        attributes: ['Id_TrabajoR', 'Titulo', 'Tomo', 'Folio', 'Id_Carrera', 'Resultado'],
        include: [{ model: Carrera, attributes: ['NombreCarrera'] }]
    };
    if (transaction) queryOpts.transaction = transaction;
    if (lock) queryOpts.lock = lock;

    const conflicto = await TrabajoRecepcional.findOne(queryOpts);

    const idCarreraNormalizado = condicion.Id_Carrera ?? null;

    if (!conflicto) {
        return {
            disponible: true,
            yaRegistrado: false,
            Tomo: tomo,
            Folio: folio,
            Id_Carrera: idCarreraNormalizado,
            mensaje: `El Folio ${folio} del Tomo ${tomo} está disponible para registro.`,
            trabajoExistente: null
        };
    }

    const nombreCarrera = conflicto.Carrera?.NombreCarrera || `Carrera #${conflicto.Id_Carrera}`;
    return {
        disponible: false,
        yaRegistrado: true,
        Tomo: tomo,
        Folio: folio,
        Id_Carrera: idCarreraNormalizado,
        mensaje: `El Folio ${folio} del Tomo ${tomo} ya se encuentra registrado en la carrera '${nombreCarrera}' por el trabajo recepcional ID #${conflicto.Id_TrabajoR} ("${conflicto.Titulo}").`,
        trabajoExistente: {
            Id_TrabajoR: conflicto.Id_TrabajoR,
            Titulo: conflicto.Titulo,
            Tomo: conflicto.Tomo,
            Folio: conflicto.Folio,
            Id_Carrera: conflicto.Id_Carrera,
            Carrera: nombreCarrera,
            Resultado: conflicto.Resultado
        }
    };
};

/**
 * Obtiene el último folio guardado (siguiendo el orden por Tomo y Folio del 1 al 100)
 * y calcula la indicación del siguiente Tomo y Folio sugerido.
 */
const obtenerUltimoFolioGuardado = async ({ Id_Carrera = null, Tomo = null } = {}) => {
    const condicion = {
        Tomo: { [Op.ne]: null },
        Folio: { [Op.ne]: null }
    };

    let idCarreraNormalizado = null;
    if (Id_Carrera !== undefined && Id_Carrera !== null && Id_Carrera !== '') {
        idCarreraNormalizado = parseEnteroEstricto(Id_Carrera, 'Id_Carrera');
        condicion.Id_Carrera = idCarreraNormalizado;
    }

    let tomoFiltro = null;
    if (Tomo !== undefined && Tomo !== null && Tomo !== '') {
        tomoFiltro = parseEnteroEstricto(Tomo, 'Tomo');
        if (tomoFiltro < 1) {
            throw new Error('El Tomo del libro debe ser mayor o igual a 1.');
        }
        condicion.Tomo = tomoFiltro;
    }

    const ultimoRegistro = await TrabajoRecepcional.findOne({
        where: condicion,
        attributes: ['Id_TrabajoR', 'Titulo', 'Tomo', 'Folio', 'Id_Carrera', 'Resultado', 'Fecha_Cambio_Estado'],
        include: [{ model: Carrera, attributes: ['NombreCarrera'] }],
        order: [
            ['Tomo', 'DESC'],
            ['Folio', 'DESC'],
            ['Id_TrabajoR', 'DESC']
        ]
    });

    if (!ultimoRegistro) {
        const tomoInicial = tomoFiltro || 1;
        return {
            existeRegistro: false,
            Id_Carrera: idCarreraNormalizado,
            Tomo: null,
            Folio: null,
            siguienteSugerido: {
                Tomo: tomoInicial,
                Folio: MIN_FOLIO
            },
            ultimoTrabajo: null,
            mensaje: `Aún no hay folios registrados${tomoFiltro ? ` en el Tomo ${tomoFiltro}` : ''}. Se sugiere iniciar en Tomo ${tomoInicial}, Folio ${MIN_FOLIO}.`
        };
    }

    const siguienteSugerido = calcularSiguienteTomoYFolio(ultimoRegistro.Tomo, ultimoRegistro.Folio);

    return {
        existeRegistro: true,
        Id_Carrera: idCarreraNormalizado,
        Tomo: ultimoRegistro.Tomo,
        Folio: ultimoRegistro.Folio,
        siguienteSugerido,
        ultimoTrabajo: {
            Id_TrabajoR: ultimoRegistro.Id_TrabajoR,
            Titulo: ultimoRegistro.Titulo,
            Tomo: ultimoRegistro.Tomo,
            Folio: ultimoRegistro.Folio,
            Id_Carrera: ultimoRegistro.Id_Carrera,
            Carrera: ultimoRegistro.Carrera?.NombreCarrera || null,
            Resultado: ultimoRegistro.Resultado
        },
        mensaje: `El último folio guardado es Tomo ${ultimoRegistro.Tomo}, Folio ${ultimoRegistro.Folio}. Siguiente sugerido: Tomo ${siguienteSugerido.Tomo}, Folio ${siguienteSugerido.Folio}.`
    };
};

/**
 * Valida las reglas de negocio para asignar un Tomo y Folio a un trabajo recepcional.
 * Permite Folio = 0 para limpiar/dejar pendiente la asignación.
 */
const validarTomoYFolio = async ({ Id_Carrera, Tomo, Folio, Numero_Folio, Id_TrabajoR = null, transaction = null, lock = null }) => {
    const folioEntrada = extraerFolioEntrada({ Folio, Numero_Folio });
    const { tomo, folio } = validarRangosTomoYFolio(Tomo, folioEntrada, { permitirCero: true });

    if (folio === 0) {
        return {
            tomo: null,
            folio: null
        };
    }

    if (!Id_Carrera) {
        throw new Error('Se requiere el identificador de la carrera (Id_Carrera) para validar el tomo y folio.');
    }

    const verificacion = await verificarFolioRegistrado({
        Id_Carrera,
        Tomo: tomo,
        Folio: folio,
        Id_TrabajoR,
        transaction,
        lock
    });

    if (verificacion.yaRegistrado) {
        throw new Error(verificacion.mensaje);
    }

    return {
        tomo,
        folio
    };
};

/**
 * Consulta la ocupación de folios (1 al 100) dentro de un Tomo específico de una carrera.
 */
const consultarEstadoTomo = async (Id_Carrera, Tomo) => {
    if (!Id_Carrera) throw new Error('Se requiere Id_Carrera');
    if (!Tomo) throw new Error('Se requiere el número de Tomo');

    const idCarrera = parseEnteroEstricto(Id_Carrera, 'Id_Carrera');
    const tomoNum = parseEnteroEstricto(Tomo, 'Tomo');
    if (tomoNum < 1) throw new Error('El Tomo del libro debe ser mayor o igual a 1.');

    const trabajos = await TrabajoRecepcional.findAll({
        where: {
            Id_Carrera: idCarrera,
            Tomo: tomoNum,
            Folio: { [Op.ne]: null }
        },
        attributes: ['Id_TrabajoR', 'Titulo', 'Tomo', 'Folio', 'Fecha_defensa', 'Resultado'],
        order: [['Folio', 'ASC']]
    });

    const foliosOcupadosSet = new Set(trabajos.map(t => t.Folio));
    const foliosDisponibles = [];
    for (let f = MIN_FOLIO; f <= MAX_FOLIO; f++) {
        if (!foliosOcupadosSet.has(f)) {
            foliosDisponibles.push(f);
        }
    }

    const foliosOcupados = Array.from(foliosOcupadosSet);
    const ultimoFolioGuardado = foliosOcupados.length > 0 ? foliosOcupados[foliosOcupados.length - 1] : null;

    return {
        Id_Carrera: idCarrera,
        Tomo: tomoNum,
        totalOcupados: trabajos.length,
        totalDisponibles: MAX_FOLIO - trabajos.length,
        estaLleno: trabajos.length >= MAX_FOLIO,
        ultimoFolioGuardado,
        siguienteDisponible: foliosDisponibles.length > 0 ? foliosDisponibles[0] : null,
        foliosOcupados,
        trabajosRegistrados: trabajos
    };
};

/**
 * Sugiere el siguiente Tomo y Folio disponible para una carrera (y opcionalmente un Tomo solicitado).
 */
const sugerirSiguienteFolio = async (Id_Carrera, TomoSolicitado = null) => {
    if (!Id_Carrera) throw new Error('Se requiere el Id_Carrera para sugerir el siguiente folio.');
    const idCarrera = parseEnteroEstricto(Id_Carrera, 'Id_Carrera');

    if (TomoSolicitado) {
        const tomoNum = parseEnteroEstricto(TomoSolicitado, 'Tomo');
        const estadoTomo = await consultarEstadoTomo(idCarrera, tomoNum);
        if (estadoTomo.estaLleno) {
            return {
                Id_Carrera: idCarrera,
                Tomo: tomoNum,
                Folio: null,
                estaLleno: true,
                mensaje: `El Tomo ${tomoNum} ya cuenta con sus ${MAX_FOLIO} folios completos. Se sugiere avanzar al Tomo ${tomoNum + 1}, Folio ${MIN_FOLIO}.`,
                tomoSugeridoAlterno: tomoNum + 1,
                folioSugeridoAlterno: MIN_FOLIO
            };
        }

        return {
            Id_Carrera: idCarrera,
            Tomo: tomoNum,
            Folio: estadoTomo.siguienteDisponible,
            foliosOcupadosEnTomo: estadoTomo.totalOcupados,
            foliosDisponiblesEnTomo: estadoTomo.totalDisponibles,
            estaLleno: false
        };
    }

    const maxTomoRegistro = await TrabajoRecepcional.findOne({
        where: {
            Id_Carrera: idCarrera,
            Tomo: { [Op.ne]: null }
        },
        order: [['Tomo', 'DESC']]
    });

    if (!maxTomoRegistro || !maxTomoRegistro.Tomo) {
        return {
            Id_Carrera: idCarrera,
            Tomo: 1,
            Folio: MIN_FOLIO,
            foliosOcupadosEnTomo: 0,
            foliosDisponiblesEnTomo: MAX_FOLIO,
            esNuevoTomo: true,
            estaLleno: false
        };
    }

    const maxTomoActual = maxTomoRegistro.Tomo;
    const estadoTomoActual = await consultarEstadoTomo(idCarrera, maxTomoActual);

    if (estadoTomoActual.estaLleno) {
        const nuevoTomo = maxTomoActual + 1;
        return {
            Id_Carrera: idCarrera,
            Tomo: nuevoTomo,
            Folio: MIN_FOLIO,
            foliosOcupadosEnTomo: 0,
            foliosDisponiblesEnTomo: MAX_FOLIO,
            esNuevoTomo: true,
            estaLleno: false,
            mensaje: `El Tomo ${maxTomoActual} ha alcanzado su límite de ${MAX_FOLIO} folios. Se abre automáticamente el Tomo ${nuevoTomo}.`
        };
    }

    return {
        Id_Carrera: idCarrera,
        Tomo: maxTomoActual,
        Folio: estadoTomoActual.siguienteDisponible,
        foliosOcupadosEnTomo: estadoTomoActual.totalOcupados,
        foliosDisponiblesEnTomo: estadoTomoActual.totalDisponibles,
        esNuevoTomo: false,
        estaLleno: false
    };
};

/**
 * Lista todos los tomos que tienen registros para una carrera, con su total de folios usados y último folio.
 */
const listarTomosPorCarrera = async (Id_Carrera) => {
    if (!Id_Carrera) throw new Error('Se requiere Id_Carrera');
    const idCarrera = parseEnteroEstricto(Id_Carrera, 'Id_Carrera');

    const trabajosConTomo = await TrabajoRecepcional.findAll({
        where: {
            Id_Carrera: idCarrera,
            Tomo: { [Op.ne]: null }
        },
        attributes: ['Tomo', 'Folio'],
        order: [['Tomo', 'ASC'], ['Folio', 'ASC']]
    });

    const mapaTomos = new Map();
    for (const t of trabajosConTomo) {
        if (!mapaTomos.has(t.Tomo)) {
            mapaTomos.set(t.Tomo, []);
        }
        if (t.Folio) {
            mapaTomos.get(t.Tomo).push(t.Folio);
        }
    }

    const resultado = [];
    for (const [tomoNum, folios] of mapaTomos.entries()) {
        resultado.push({
            Tomo: tomoNum,
            totalOcupados: folios.length,
            totalDisponibles: MAX_FOLIO - folios.length,
            ultimoFolio: folios.length > 0 ? folios[folios.length - 1] : null,
            estaLleno: folios.length >= MAX_FOLIO
        });
    }

    return resultado;
};

module.exports = {
    extraerFolioEntrada,
    obtenerUltimoFolioGuardado,
    verificarFolioRegistrado,
    validarTomoYFolio,
    consultarEstadoTomo,
    sugerirSiguienteFolio,
    listarTomosPorCarrera
};
