const Academico = require('../models/Academico');
const RolDirectivo = require('../models/RolDirectivo');
const Carrera = require('../models/Carrera');
const TituloEstudio = require('../models/TituloEstudio');
const SecretariaGrupo = require('../models/SecretariaGrupo');
const { COOKIE_NAME, verificarToken } = require('../utils/jwt');
const { normalizarRol } = require('../utils/roles');

const extraerToken = (req) => {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    if (authHeader && typeof authHeader === 'string') {
        const partes = authHeader.trim().split(/\s+/);
        if (partes.length === 2 && partes[0].toLowerCase() === 'bearer' && partes[1]) {
            return partes[1];
        }
    }

    if (req.cookies && req.cookies[COOKIE_NAME]) {
        return req.cookies[COOKIE_NAME];
    }

    return null;
};

const cargarUsuarioVerificado = async (payload) => {
    const numeroPersonal = payload?.numeroPersonal || payload?.sub;
    if (!numeroPersonal) return null;

    const idLimpio = String(numeroPersonal).trim();

    if (payload.tipoUsuario !== 'SecretariaGrupo') {
        const academico = await Academico.findByPk(idLimpio, {
            attributes: { exclude: ['Contrasenia'] },
            include: [
                { model: RolDirectivo, attributes: ['Id_Rol', 'Nombre_Rol'] },
                { model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] },
                { model: TituloEstudio, attributes: ['Id_Titulo', 'NombreTitulo', 'Abreviatura'] }
            ]
        });

        if (academico) {
            const rolObj = academico.RolDirectivo || academico.Rol_Directivo || null;
            const rolNombre = (rolObj && rolObj.Nombre_Rol) || 'Profesor';
            const idRol = academico.Id_Rol || (rolObj ? rolObj.Id_Rol : null) || null;
            const tituloObj = academico.TituloEstudio || academico.Titulo_Estudio || null;

            return {
                numeroPersonal: academico.Numero_Personal,
                nombre: `${academico.Nombre} ${academico.ApellidoP}`.trim(),
                correo: academico.CorreoInstitucional,
                rol: rolNombre,
                rolNormalizado: normalizarRol(rolNombre, idRol, 'Academico'),
                tipoUsuario: 'Academico',
                idRol,
                idCarrera: academico.Id_Carrera || null,
                carrera: academico.Carrera ? academico.Carrera.NombreCarrera : null,
                idTitulo: academico.Id_Titulo || null,
                tituloEstudio: tituloObj ? tituloObj.NombreTitulo : null,
                abreviaturaTitulo: tituloObj ? tituloObj.Abreviatura : null
            };
        }
    }

    if (payload.tipoUsuario !== 'Academico') {
        const secretaria = await SecretariaGrupo.findByPk(idLimpio, {
            attributes: { exclude: ['Contrasenia'] }
        });

        if (secretaria) {
            const rolNombre = secretaria.Rol || 'Secretaria de Grupo';
            return {
                numeroPersonal: secretaria.Numero_Personal,
                nombre: `${secretaria.Nombre} ${secretaria.ApellidoP}`.trim(),
                correo: secretaria.CorreoInstitucional,
                rol: rolNombre,
                rolNormalizado: normalizarRol(rolNombre, null, 'SecretariaGrupo'),
                tipoUsuario: 'SecretariaGrupo',
                idRol: null,
                idCarrera: null,
                carrera: null,
                idTitulo: null,
                tituloEstudio: null,
                abreviaturaTitulo: null
            };
        }
    }

    return null;
};

/**
 * Middleware obligatorio de autenticación JWT (RNF-01).
 * Deriva la identidad y el rol exclusivamente desde el token firmado y verificado en BD.
 */
const authMiddleware = async (req, res, next) => {
    try {
        const token = extraerToken(req);
        if (!token) {
            return res.status(401).json({
                error: 'No autorizado',
                detalle: 'Se requiere iniciar sesión con un token de autenticación válido.'
            });
        }

        let payload;
        try {
            payload = verificarToken(token);
        } catch (err) {
            const mensaje = err.name === 'TokenExpiredError'
                ? 'La sesión ha expirado. Inicie sesión nuevamente.'
                : 'Token de autenticación inválido.';
            return res.status(401).json({
                error: 'No autorizado',
                detalle: mensaje
            });
        }

        const usuario = await cargarUsuarioVerificado(payload);
        if (!usuario) {
            return res.status(401).json({
                error: 'No autorizado',
                detalle: 'El usuario asociado al token ya no existe o no está activo.'
            });
        }

        const headerNumeroPersonal = req.headers['x-numero-personal'];
        if (headerNumeroPersonal && String(headerNumeroPersonal).trim() !== String(usuario.numeroPersonal).trim()) {
            console.warn(
                `[SEGURIDAD] Discrepancia entre x-numero-personal ("${headerNumeroPersonal}") y token JWT ("${usuario.numeroPersonal}") en ${req.method} ${req.originalUrl}`
            );
        }

        req.user = usuario;
        return next();
    } catch (error) {
        console.error('[AUTH_MIDDLEWARE_ERROR]', error.message);
        return res.status(500).json({
            error: 'Error de autenticación',
            detalle: 'No fue posible validar la sesión del usuario.'
        });
    }
};

module.exports = authMiddleware;
