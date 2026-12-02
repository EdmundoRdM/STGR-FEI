/**
 * Error de dominio/aplicación con código HTTP explícito para respuestas seguras.
 */
class AppError extends Error {
    constructor(message, statusCode = 400, expose = true) {
        super(message);
        this.name = 'AppError';
        this.statusCode = statusCode;
        this.expose = expose;
    }
}

const SEQUELIZE_ERROR_NAMES = new Set([
    'SequelizeDatabaseError',
    'SequelizeConnectionError',
    'SequelizeConnectionRefusedError',
    'SequelizeHostNotFoundError',
    'SequelizeAccessDeniedError',
    'SequelizeTimeoutError'
]);

/**
 * Convierte cualquier error interno (incluidos errores SQL de Sequelize) en un mensaje seguro sin detalles internos.
 */
const sanitizarError = (error, mensajePorDefecto = 'Error al procesar la solicitud', statusPorDefecto = 400) => {
    if (!error) {
        return { status: statusPorDefecto, body: { error: mensajePorDefecto } };
    }

    if (error.name === 'AppError') {
        return {
            status: error.statusCode || statusPorDefecto,
            body: {
                error: mensajePorDefecto,
                detalle: error.expose ? error.message : mensajePorDefecto
            }
        };
    }

    if (error.name === 'SequelizeUniqueConstraintError') {
        return {
            status: 409,
            body: {
                error: 'Conflicto de duplicidad',
                detalle: 'Ya existe un registro con los datos únicos proporcionados.'
            }
        };
    }

    if (error.name === 'SequelizeForeignKeyConstraintError') {
        return {
            status: 400,
            body: {
                error: 'Referencia inválida',
                detalle: 'Alguno de los identificadores relacionados no existe o está en uso.'
            }
        };
    }

    if (error.name === 'SequelizeValidationError') {
        const primerMensaje = error.errors?.[0]?.message || 'Datos de entrada inválidos.';
        return {
            status: 400,
            body: {
                error: 'Error de validación',
                detalle: primerMensaje
            }
        };
    }

    if (SEQUELIZE_ERROR_NAMES.has(error.name) || error.sql || error.original?.sqlMessage) {
        console.error('[DB_ERROR]', error.name, error.message);
        return {
            status: 500,
            body: {
                error: 'Error interno de base de datos',
                detalle: 'Ocurrió un error al procesar la operación en la base de datos.'
            }
        };
    }

    const status = error.statusCode || statusPorDefecto;
    return {
        status,
        body: {
            error: mensajePorDefecto,
            detalle: status >= 500 && process.env.NODE_ENV === 'production'
                ? 'Ocurrió un error interno en el servidor.'
                : (error.message || mensajePorDefecto)
        }
    };
};

/**
 * Envía una respuesta de error segura desde cualquier controlador.
 */
const responderError = (res, error, mensajePorDefecto = 'Error al procesar la solicitud', statusPorDefecto = 400) => {
    const { status, body } = sanitizarError(error, mensajePorDefecto, statusPorDefecto);
    return res.status(status).json(body);
};

module.exports = {
    AppError,
    sanitizarError,
    responderError
};
