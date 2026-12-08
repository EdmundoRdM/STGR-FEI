const { responderError } = require('../../../utils/errorHandler');
const {
    validarNomenclatura,
    validarRangoFechas,
    validarFechaISO,
    parseBooleanStrict
} = require('../domain/PeriodoEscolar');

const validarCrearPeriodoBody = (req, res, next) => {
    try {
        const body = req.body || {};
        const Nomenclatura = validarNomenclatura(body.Nomenclatura);
        const { Fecha_inicio, Fecha_fin } = validarRangoFechas(body.Fecha_inicio, body.Fecha_fin);
        const Activo = body.Activo !== undefined ? parseBooleanStrict(body.Activo, 'Activo') : true;

        req.body = {
            ...body,
            Nomenclatura,
            Fecha_inicio,
            Fecha_fin,
            Activo
        };
        return next();
    } catch (error) {
        return responderError(res, error, 'Datos de periodo escolar inválidos', 400);
    }
};

const validarActualizarPeriodoBody = (req, res, next) => {
    try {
        const body = req.body;
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            return res.status(400).json({
                error: 'Datos inválidos',
                detalle: 'El cuerpo de la petición debe ser un objeto JSON válido.'
            });
        }

        const normalizado = { ...body };

        if (body.Nomenclatura !== undefined) {
            normalizado.Nomenclatura = validarNomenclatura(body.Nomenclatura);
        }
        if (body.Fecha_inicio !== undefined && body.Fecha_fin !== undefined) {
            const rango = validarRangoFechas(body.Fecha_inicio, body.Fecha_fin);
            normalizado.Fecha_inicio = rango.Fecha_inicio;
            normalizado.Fecha_fin = rango.Fecha_fin;
        } else {
            if (body.Fecha_inicio !== undefined) {
                normalizado.Fecha_inicio = validarFechaISO(body.Fecha_inicio, 'Fecha_inicio');
            }
            if (body.Fecha_fin !== undefined) {
                normalizado.Fecha_fin = validarFechaISO(body.Fecha_fin, 'Fecha_fin');
            }
        }
        if (body.Activo !== undefined) {
            normalizado.Activo = parseBooleanStrict(body.Activo, 'Activo');
        }

        req.body = normalizado;
        return next();
    } catch (error) {
        return responderError(res, error, 'Datos de periodo escolar inválidos', 400);
    }
};

const validarCambiarEstadoBody = (req, res, next) => {
    try {
        const Activo = parseBooleanStrict(req.body?.Activo, 'Activo');
        req.body = { ...req.body, Activo };
        return next();
    } catch (error) {
        return responderError(res, error, 'Datos inválidos para cambiar estado', 400);
    }
};

module.exports = {
    validarCrearPeriodoBody,
    validarActualizarPeriodoBody,
    validarCambiarEstadoBody
};
