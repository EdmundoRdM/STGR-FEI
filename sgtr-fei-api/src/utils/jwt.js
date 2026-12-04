require('../config/loadEnv');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const COOKIE_NAME = process.env.AUTH_COOKIE_NAME || 'sgtr_token';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

let devFallbackSecret = null;
let warningShown = false;

/**
 * Obtiene el secreto JWT de entorno. En producción es obligatorio definir JWT_SECRET.
 */
const getJwtSecret = () => {
    const envSecret = process.env.JWT_SECRET;
    if (envSecret && envSecret.trim().length >= 16) {
        return envSecret.trim();
    }

    if (process.env.NODE_ENV === 'production') {
        throw new Error('Configuración insegura: la variable de entorno JWT_SECRET es obligatoria en producción (mínimo 16 caracteres).');
    }

    if (!devFallbackSecret) {
        devFallbackSecret = crypto.randomBytes(48).toString('hex');
    }
    if (!warningShown) {
        warningShown = true;
        console.warn('[ADVERTENCIA SEGURIDAD] JWT_SECRET no está definido o es corto en .env; usando secreto efímero solo para desarrollo.');
    }
    return devFallbackSecret;
};

/**
 * Firma un token JWT con expiración configurada.
 */
const firmarToken = (payload) => {
    return jwt.sign(payload, getJwtSecret(), {
        expiresIn: JWT_EXPIRES_IN,
        issuer: 'sgtr-fei-api'
    });
};

/**
 * Verifica un token JWT y retorna el payload decodificado.
 */
const verificarToken = (token) => {
    return jwt.verify(token, getJwtSecret(), {
        issuer: 'sgtr-fei-api'
    });
};

/**
 * Convierte expresiones tipo "8h", "1d", "30m" a milisegundos para maxAge de cookies.
 */
const calcularMaxAgeMs = (expiresIn = JWT_EXPIRES_IN) => {
    if (typeof expiresIn === 'number') return expiresIn * 1000;
    const match = String(expiresIn).trim().match(/^(\d+)([smhd])$/i);
    if (!match) return 8 * 60 * 60 * 1000;
    const valor = parseInt(match[1], 10);
    const unidad = match[2].toLowerCase();
    const factores = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
    return valor * (factores[unidad] || 3600000);
};

module.exports = {
    COOKIE_NAME,
    JWT_EXPIRES_IN,
    getJwtSecret,
    firmarToken,
    verificarToken,
    calcularMaxAgeMs
};
