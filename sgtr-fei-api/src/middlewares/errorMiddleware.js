const { sanitizarError } = require('../utils/errorHandler');

/**
 * Middleware para rutas inexistentes (404).
 */
const notFoundMiddleware = (req, res) => {
    return res.status(404).json({
        error: 'Recurso no encontrado',
        detalle: `La ruta ${req.method} ${req.originalUrl} no existe.`
    });
};

/**
 * Middleware global de manejo seguro de errores (evita exponer trazas o errores SQL crudos).
 */
// eslint-disable-next-line no-unused-vars
const errorMiddleware = (err, req, res, next) => {
    if (err && err.message && err.message.startsWith('Origen no permitido por CORS')) {
        return res.status(403).json({
            error: 'Acceso bloqueado por política CORS',
            detalle: 'El origen de la solicitud no está autorizado.'
        });
    }

    if (err && err.type === 'entity.parse.failed') {
        return res.status(400).json({
            error: 'JSON inválido',
            detalle: 'El cuerpo de la petición no tiene un formato JSON válido.'
        });
    }

    const { status, body } = sanitizarError(err, 'Error interno del servidor', 500);
    return res.status(status).json(body);
};

module.exports = {
    notFoundMiddleware,
    errorMiddleware
};
