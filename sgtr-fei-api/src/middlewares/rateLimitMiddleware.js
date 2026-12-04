require('../config/loadEnv');
const rateLimit = require('express-rate-limit');

const ventanaLoginMs = parseInt(process.env.LOGIN_RATE_LIMIT_WINDOW_MS || '', 10) || 15 * 60 * 1000;
const maxIntentosLogin = parseInt(process.env.LOGIN_RATE_LIMIT_MAX || '', 10) || 10;

/**
 * Limitador estricto para /api/auth/login contra fuerza bruta (RNF-01 / RNF-02).
 */
const loginLimiter = rateLimit({
    windowMs: ventanaLoginMs,
    max: maxIntentosLogin,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: {
        error: 'Demasiados intentos de inicio de sesión',
        detalle: 'Se superó el límite de intentos fallidos. Por favor intente nuevamente en unos minutos.'
    }
});

const ventanaApiMs = parseInt(process.env.API_RATE_LIMIT_WINDOW_MS || '', 10) || 60 * 1000;
const maxRequestsApi = parseInt(process.env.API_RATE_LIMIT_MAX || '', 10) || 300;

/**
 * Limitador general moderado para proteger endpoints de la API ante abuso o ráfagas.
 */
const apiLimiter = rateLimit({
    windowMs: ventanaApiMs,
    max: maxRequestsApi,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: 'Límite de peticiones excedido',
        detalle: 'Demasiadas solicitudes en poco tiempo. Intente de nuevo más tarde.'
    }
});

module.exports = {
    loginLimiter,
    apiLimiter
};
