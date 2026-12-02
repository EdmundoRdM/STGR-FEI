const authService = require('../services/authService');
const { COOKIE_NAME, calcularMaxAgeMs } = require('../utils/jwt');
const { responderError } = require('../utils/errorHandler');

const construirOpcionesCookie = () => {
    const esProduccion = process.env.NODE_ENV === 'production';
    const sameSite = process.env.AUTH_COOKIE_SAMESITE || (esProduccion ? 'strict' : 'lax');
    const secure = process.env.AUTH_COOKIE_SECURE
        ? process.env.AUTH_COOKIE_SECURE === 'true'
        : esProduccion;

    return {
        httpOnly: true,
        secure,
        sameSite,
        maxAge: calcularMaxAgeMs(),
        path: '/'
    };
};

const login = async (req, res) => {
    try {
        const { correo, contrasenia, password } = req.body || {};
        const clave = contrasenia ?? password;
        const sesion = await authService.autenticarUsuario(correo, clave);

        res.cookie(COOKIE_NAME, sesion.token, construirOpcionesCookie());

        return res.status(200).json({
            mensaje: 'Inicio de sesión exitoso',
            token: sesion.token,
            expiresIn: sesion.expiresIn,
            usuario: sesion.usuario
        });
    } catch (error) {
        return responderError(res, error, 'No autorizado', 401);
    }
};

const logout = async (req, res) => {
    const { maxAge, ...clearOpts } = construirOpcionesCookie();
    res.clearCookie(COOKIE_NAME, clearOpts);
    return res.status(200).json({ mensaje: 'Sesión cerrada exitosamente' });
};

const me = async (req, res) => {
    return res.status(200).json({ usuario: req.user });
};

module.exports = { login, logout, me };
