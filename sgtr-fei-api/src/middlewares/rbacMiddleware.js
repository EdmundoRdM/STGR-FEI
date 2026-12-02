/**
 * Middleware de Control de Acceso Basado en Roles (RBAC - RNF-01).
 * Verifica que el rol normalizado del usuario autenticado (req.user) pertenezca a rolesPermitidos.
 */
const rbacMiddleware = (rolesPermitidos = []) => {
    const listaRoles = Array.isArray(rolesPermitidos) ? rolesPermitidos : [rolesPermitidos];

    return (req, res, next) => {
        if (!req.user || !req.user.rolNormalizado) {
            return res.status(401).json({
                error: 'No autorizado',
                detalle: 'Debe iniciar sesión para acceder a este recurso.'
            });
        }

        if (listaRoles.length > 0 && !listaRoles.includes(req.user.rolNormalizado)) {
            return res.status(403).json({
                error: 'Acceso denegado',
                detalle: `El rol '${req.user.rol}' no tiene permisos para realizar esta operación.`
            });
        }

        return next();
    };
};

module.exports = rbacMiddleware;
