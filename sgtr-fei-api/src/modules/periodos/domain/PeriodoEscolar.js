const { PeriodoValidacionError } = require('./errors');

const NOMENCLATURA_MIN_LENGTH = 3;
const NOMENCLATURA_MAX_LENGTH = 80;
const FECHA_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const ORIGEN_VIGENCIA = Object.freeze({
    RANGO_FECHAS: 'RANGO_FECHAS',
    MAS_RECIENTE: 'MAS_RECIENTE'
});

const obtenerFechaHoyISO = () => new Date().toISOString().split('T')[0];

const formatearFechaISO = (valor) => {
    if (valor instanceof Date) {
        if (Number.isNaN(valor.getTime())) return '';
        return valor.toISOString().split('T')[0];
    }
    return valor === undefined || valor === null ? '' : String(valor).trim();
};

const validarFechaISO = (valor, nombreCampo) => {
    const fechaStr = formatearFechaISO(valor);
    if (!FECHA_ISO_REGEX.test(fechaStr)) {
        throw new PeriodoValidacionError(
            `El campo ${nombreCampo} debe ser una fecha válida con formato YYYY-MM-DD.`
        );
    }

    const [anio, mes, dia] = fechaStr.split('-').map(Number);
    const fechaUtc = new Date(Date.UTC(anio, mes - 1, dia));
    const esFechaCalendarioValida =
        fechaUtc.getUTCFullYear() === anio &&
        fechaUtc.getUTCMonth() === mes - 1 &&
        fechaUtc.getUTCDate() === dia;

    if (!esFechaCalendarioValida) {
        throw new PeriodoValidacionError(
            `El campo ${nombreCampo} no corresponde a una fecha de calendario válida.`
        );
    }

    return fechaStr;
};

const validarNomenclatura = (valor) => {
    if (typeof valor !== 'string') {
        throw new PeriodoValidacionError('El campo Nomenclatura es obligatorio y debe ser una cadena de texto.');
    }
    const limpia = valor.trim();
    if (limpia.length < NOMENCLATURA_MIN_LENGTH || limpia.length > NOMENCLATURA_MAX_LENGTH) {
        throw new PeriodoValidacionError(
            `La Nomenclatura debe tener entre ${NOMENCLATURA_MIN_LENGTH} y ${NOMENCLATURA_MAX_LENGTH} caracteres.`
        );
    }
    return limpia;
};

const validarRangoFechas = (fechaInicioRaw, fechaFinRaw) => {
    const Fecha_inicio = validarFechaISO(fechaInicioRaw, 'Fecha_inicio');
    const Fecha_fin = validarFechaISO(fechaFinRaw, 'Fecha_fin');

    if (Fecha_fin <= Fecha_inicio) {
        throw new PeriodoValidacionError(
            'La fecha de fin (Fecha_fin) debe ser estrictamente posterior a la fecha de inicio (Fecha_inicio).'
        );
    }

    return { Fecha_inicio, Fecha_fin };
};

const parseBooleanStrict = (valor, nombreCampo) => {
    if (typeof valor !== 'boolean') {
        throw new PeriodoValidacionError(`El campo ${nombreCampo} debe ser un valor booleano (true o false).`);
    }
    return valor;
};

const validarIdPeriodoEntero = (idPeriodo) => {
    const num = Number(idPeriodo);
    if (!Number.isInteger(num) || num < 1) {
        throw new PeriodoValidacionError("El parámetro 'id' debe ser un número entero positivo.");
    }
    return num;
};

const validarDatosCreacion = (input = {}) => {
    const Nomenclatura = validarNomenclatura(input.Nomenclatura);
    const { Fecha_inicio, Fecha_fin } = validarRangoFechas(input.Fecha_inicio, input.Fecha_fin);
    const Activo = input.Activo !== undefined ? parseBooleanStrict(input.Activo, 'Activo') : true;

    return {
        Nomenclatura,
        Fecha_inicio,
        Fecha_fin,
        Es_Vigente: false,
        Activo
    };
};

const validarDatosActualizacion = (actual, input = {}) => {
    const Nomenclatura = input.Nomenclatura !== undefined
        ? validarNomenclatura(input.Nomenclatura)
        : validarNomenclatura(actual.Nomenclatura);

    const { Fecha_inicio, Fecha_fin } = validarRangoFechas(
        input.Fecha_inicio !== undefined ? input.Fecha_inicio : actual.Fecha_inicio,
        input.Fecha_fin !== undefined ? input.Fecha_fin : actual.Fecha_fin
    );

    const Activo = input.Activo !== undefined
        ? parseBooleanStrict(input.Activo, 'Activo')
        : Boolean(actual.Activo);

    return {
        Nomenclatura,
        Fecha_inicio,
        Fecha_fin,
        Es_Vigente: false,
        Activo
    };
};

const compararDesc = (a, b, campo) => {
    if (a[campo] === b[campo]) return 0;
    return a[campo] > b[campo] ? -1 : 1;
};

const resolverPeriodoVigente = (periodos = [], fechaReferencia = obtenerFechaHoyISO()) => {
    const activos = periodos.filter((p) => Boolean(p && p.Activo));
    if (activos.length === 0) {
        return { periodo: null, origen: null };
    }

    const ordenPorInicioDesc = (a, b) =>
        compararDesc(a, b, 'Fecha_inicio') || (Number(b.Id_Periodo) - Number(a.Id_Periodo));

    const enRango = activos
        .filter((p) => {
            const inicio = formatearFechaISO(p.Fecha_inicio);
            const fin = formatearFechaISO(p.Fecha_fin);
            return inicio <= fechaReferencia && fin >= fechaReferencia;
        })
        .sort(ordenPorInicioDesc);

    if (enRango.length > 0) {
        return { periodo: enRango[0], origen: ORIGEN_VIGENCIA.RANGO_FECHAS };
    }

    const masRecientes = [...activos].sort(
        (a, b) =>
            compararDesc(a, b, 'Fecha_fin') ||
            compararDesc(a, b, 'Fecha_inicio') ||
            (Number(b.Id_Periodo) - Number(a.Id_Periodo))
    );

    return { periodo: masRecientes[0], origen: ORIGEN_VIGENCIA.MAS_RECIENTE };
};

const toPeriodoDTO = (periodo, { idPeriodoVigenteEfectivo = null, totalCursos } = {}) => {
    if (!periodo) return null;
    const idPeriodo = Number(periodo.Id_Periodo);
    const idEfectivo = idPeriodoVigenteEfectivo !== null && idPeriodoVigenteEfectivo !== undefined
        ? Number(idPeriodoVigenteEfectivo)
        : null;
    const vigente = idEfectivo !== null && idPeriodo === idEfectivo;

    return {
        Id_Periodo: idPeriodo,
        Nomenclatura: String(periodo.Nomenclatura).trim(),
        Fecha_inicio: formatearFechaISO(periodo.Fecha_inicio),
        Fecha_fin: formatearFechaISO(periodo.Fecha_fin),
        Es_Vigente: vigente,
        Activo: Boolean(periodo.Activo),
        esVigenteEfectivo: vigente,
        totalCursos: Number(totalCursos !== undefined ? totalCursos : (periodo.totalCursos ?? 0))
    };
};

module.exports = {
    NOMENCLATURA_MIN_LENGTH,
    NOMENCLATURA_MAX_LENGTH,
    ORIGEN_VIGENCIA,
    obtenerFechaHoyISO,
    formatearFechaISO,
    validarFechaISO,
    validarNomenclatura,
    validarRangoFechas,
    parseBooleanStrict,
    validarIdPeriodoEntero,
    validarDatosCreacion,
    validarDatosActualizacion,
    resolverPeriodoVigente,
    toPeriodoDTO
};
