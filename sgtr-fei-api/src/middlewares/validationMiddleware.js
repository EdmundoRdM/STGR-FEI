const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Sanitiza recursivamente cadenas de texto en req.body (trim), preservando contraseñas intactas.
 */
const sanitizarObjeto = (valor, clave = '') => {
    if (clave === 'contrasenia' || clave === 'Contrasenia' || clave === 'password' || clave === 'Password') {
        return valor;
    }
    if (typeof valor === 'string') {
        return valor.trim();
    }
    if (Array.isArray(valor)) {
        return valor.map((item) => sanitizarObjeto(item));
    }
    if (valor && typeof valor === 'object') {
        const resultado = {};
        for (const [k, v] of Object.entries(valor)) {
            resultado[k] = sanitizarObjeto(v, k);
        }
        return resultado;
    }
    return valor;
};

const sanitizarEntradas = (req, res, next) => {
    if (req.body && typeof req.body === 'object') {
        req.body = sanitizarObjeto(req.body);
    }
    if (req.query && typeof req.query === 'object') {
        for (const [k, v] of Object.entries(req.query)) {
            if (typeof v === 'string') {
                req.query[k] = v.trim();
            }
        }
    }
    next();
};

/**
 * Valida que uno o más parámetros de ruta sean enteros positivos.
 */
const validarParametrosEnteros = (...nombresParam) => (req, res, next) => {
    for (const nombre of nombresParam) {
        const valor = req.params[nombre];
        if (valor !== undefined) {
            const num = Number(valor);
            if (!Number.isInteger(num) || num < 1) {
                return res.status(400).json({
                    error: 'Parámetro inválido',
                    detalle: `El parámetro '${nombre}' debe ser un número entero positivo.`
                });
            }
        }
    }
    return next();
};

const validarLoginBody = (req, res, next) => {
    const correo = req.body?.correo;
    const contrasenia = req.body?.contrasenia ?? req.body?.password;

    if (!correo || typeof correo !== 'string' || !EMAIL_REGEX.test(correo.trim())) {
        return res.status(400).json({
            error: 'Datos de inicio de sesión inválidos',
            detalle: 'Debe proporcionar un correo institucional con formato válido.'
        });
    }

    if (!contrasenia || typeof contrasenia !== 'string' || contrasenia.length === 0) {
        return res.status(400).json({
            error: 'Datos de inicio de sesión inválidos',
            detalle: 'Debe proporcionar la contraseña.'
        });
    }

    return next();
};

const validarCrearTrabajoBody = (req, res, next) => {
    const { Titulo, Modalidad, Id_Carrera } = req.body || {};

    if (!Titulo || typeof Titulo !== 'string' || Titulo.trim().length < 3) {
        return res.status(400).json({
            error: 'Datos inválidos',
            detalle: 'El campo Titulo es obligatorio y debe tener al menos 3 caracteres.'
        });
    }

    if (!Modalidad || typeof Modalidad !== 'string' || Modalidad.trim().length === 0) {
        return res.status(400).json({
            error: 'Datos inválidos',
            detalle: 'El campo Modalidad es obligatorio.'
        });
    }

    const idCarreraNum = Number(Id_Carrera);
    if (!Number.isInteger(idCarreraNum) || idCarreraNum < 1) {
        return res.status(400).json({
            error: 'Datos inválidos',
            detalle: 'El campo Id_Carrera es obligatorio y debe ser un entero positivo.'
        });
    }

    return next();
};

const validarRechazoBody = (req, res, next) => {
    const motivo = req.body?.motivo || req.body?.Mensaje || req.body?.mensaje;
    if (!motivo || typeof motivo !== 'string' || motivo.trim().length < 5) {
        return res.status(400).json({
            error: 'Motivo de rechazo inválido',
            detalle: 'Las observaciones o motivo de rechazo deben contener al menos 5 caracteres.'
        });
    }
    return next();
};

const validarFinalizarBody = (req, res, next) => {
    const { Tomo, Folio, Numero_Folio, Resultado } = req.body || {};
    const folioEntrada = Folio !== undefined ? Folio : Numero_Folio;

    const tomoNum = Number(Tomo);
    const folioNum = Number(folioEntrada);

    if (!Number.isInteger(tomoNum) || tomoNum < 1) {
        return res.status(400).json({
            error: 'Datos inválidos',
            detalle: 'El campo Tomo es obligatorio y debe ser un número entero mayor o igual a 1.'
        });
    }

    if (!Number.isInteger(folioNum) || folioNum < 1 || folioNum > 100) {
        return res.status(400).json({
            error: 'Datos inválidos',
            detalle: 'El campo Folio es obligatorio y debe estar entre 1 y 100.'
        });
    }

    if (!Resultado || typeof Resultado !== 'string' || Resultado.trim() === '' || Resultado.trim() === 'Pendiente') {
        return res.status(400).json({
            error: 'Datos inválidos',
            detalle: 'Debe seleccionar un Resultado oficial de la defensa distinto de Pendiente.'
        });
    }

    return next();
};

module.exports = {
    sanitizarEntradas,
    validarParametrosEnteros,
    validarLoginBody,
    validarCrearTrabajoBody,
    validarRechazoBody,
    validarFinalizarBody
};
