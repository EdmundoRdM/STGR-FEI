/**
 * Obtiene el Numero_Personal estrictamente del usuario autenticado por token JWT verificado.
 * Ignora cabeceras o campos manipulables (como x-numero-personal o req.body.Numero_Personal)
 * para evitar suplantación de identidad (RNF-01).
 */
const obtenerNumeroPersonalAutenticado = (req) => {
    return req.user?.numeroPersonal || null;
};

/**
 * Parsea parámetros opcionales de paginación (?page, ?limit) manteniendo compatibilidad con listados sin paginar.
 */
const extraerPaginacion = (query = {}, { defaultLimit = 50, maxLimit = 200 } = {}) => {
    const tienePaginacionExplicita =
        query.page !== undefined ||
        query.limit !== undefined ||
        query.paginado === 'true' ||
        query.paginado === '1';

    if (!tienePaginacionExplicita) {
        return {
            paginado: false,
            page: 1,
            limit: maxLimit,
            offset: 0
        };
    }

    const pageParsed = parseInt(query.page, 10);
    const limitParsed = parseInt(query.limit, 10);
    const page = Number.isInteger(pageParsed) && pageParsed >= 1 ? pageParsed : 1;
    const limit = Number.isInteger(limitParsed) && limitParsed >= 1
        ? Math.min(limitParsed, maxLimit)
        : defaultLimit;

    return {
        paginado: true,
        page,
        limit,
        offset: (page - 1) * limit
    };
};

module.exports = {
    obtenerNumeroPersonalAutenticado,
    extraerPaginacion
};
