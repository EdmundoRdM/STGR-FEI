const express = require('express');
const authMiddleware = require('../../../middlewares/authMiddleware');
const rbacMiddleware = require('../../../middlewares/rbacMiddleware');
const { GRUPOS_ROLES } = require('../../../utils/roles');
const { validarParametrosEnteros } = require('../../../middlewares/validationMiddleware');
const {
    validarCrearPeriodoBody,
    validarActualizarPeriodoBody,
    validarCambiarEstadoBody
} = require('./periodoValidation');

const createPeriodoRoutes = (controller) => {
    const router = express.Router();

    router.use(authMiddleware);

    /**
     * @swagger
     * tags:
     *   name: Periodos Escolares
     *   description: Gestión CRUD y control de vigencia de Periodos Escolares
     */

    /**
     * @swagger
     * /api/periodos:
     *   get:
     *     summary: Listar periodos escolares registrados con filtro opcional de activos y búsqueda
     *     tags: [Periodos Escolares]
     *     parameters:
     *       - in: query
     *         name: soloActivos
     *         schema:
     *           type: boolean
     *         description: Si es true, solo devuelve periodos con Activo=true
     *       - in: query
     *         name: busqueda
     *         schema:
     *           type: string
     *         description: Texto de búsqueda parcial sobre la nomenclatura
     *     responses:
     *       200:
     *         description: Lista de periodos escolares y el periodo vigente efectivo
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 periodos:
     *                   type: array
     *                   items:
     *                     $ref: '#/components/schemas/PeriodoEscolarDTO'
     *                 periodoVigente:
     *                   $ref: '#/components/schemas/PeriodoEscolarDTO'
     *                   nullable: true
     */
    router.get('/', controller.listar);

    /**
     * @swagger
     * /api/periodos/vigente:
     *   get:
     *     summary: Obtener el periodo escolar vigente efectivo y su origen de determinación
     *     tags: [Periodos Escolares]
     *     responses:
     *       200:
     *         description: Periodo escolar vigente y origen (RANGO_FECHAS, MAS_RECIENTE o null)
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 periodo:
     *                   $ref: '#/components/schemas/PeriodoEscolarDTO'
     *                   nullable: true
     *                 origen:
     *                   type: string
     *                   enum: [RANGO_FECHAS, MAS_RECIENTE]
     *                   nullable: true
     */
    router.get('/vigente', controller.obtenerVigente);

    /**
     * @swagger
     * /api/periodos/{id}:
     *   get:
     *     summary: Obtener el detalle de un periodo escolar por su ID
     *     tags: [Periodos Escolares]
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: integer
     *     responses:
     *       200:
     *         description: Periodo escolar encontrado
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/PeriodoEscolarDTO'
     *       400:
     *         description: ID inválido
     *       404:
     *         description: Periodo escolar no encontrado
     */
    router.get('/:id', validarParametrosEnteros('id'), controller.obtenerPorId);

    /**
     * @swagger
     * /api/periodos:
     *   post:
     *     summary: Crear un nuevo periodo escolar
     *     tags: [Periodos Escolares]
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/PeriodoEscolarInputDTO'
     *     responses:
     *       201:
     *         description: Periodo escolar creado con éxito
     *       400:
     *         description: Error de validación de reglas de dominio
     *       403:
     *         description: Acceso denegado por RBAC
     *       409:
     *         description: Nomenclatura duplicada
     */
    router.post(
        '/',
        rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_PERIODOS),
        validarCrearPeriodoBody,
        controller.crear
    );

    /**
     * @swagger
     * /api/periodos/{id}:
     *   put:
     *     summary: Actualizar un periodo escolar existente
     *     tags: [Periodos Escolares]
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: integer
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/PeriodoEscolarInputDTO'
     *     responses:
     *       200:
     *         description: Periodo escolar actualizado con éxito
     *       400:
     *         description: Error de validación
     *       403:
     *         description: Acceso denegado por RBAC
     *       404:
     *         description: Periodo escolar no encontrado
     *       409:
     *         description: Nomenclatura duplicada
     */
    router.put(
        '/:id',
        validarParametrosEnteros('id'),
        rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_PERIODOS),
        validarActualizarPeriodoBody,
        controller.actualizar
    );

    /**
     * @swagger
     * /api/periodos/{id}/estado:
     *   patch:
     *     summary: Activar o desactivar un periodo escolar
     *     tags: [Periodos Escolares]
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: integer
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [Activo]
     *             properties:
     *               Activo:
     *                 type: boolean
     *                 example: false
     *     responses:
     *       200:
     *         description: Estado del periodo escolar actualizado
     *       400:
     *         description: Datos inválidos
     *       403:
     *         description: Acceso denegado por RBAC
     *       404:
     *         description: Periodo escolar no encontrado
     */
    router.patch(
        '/:id/estado',
        validarParametrosEnteros('id'),
        rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_PERIODOS),
        validarCambiarEstadoBody,
        controller.cambiarEstado
    );

    /**
     * @swagger
     * /api/periodos/{id}:
     *   delete:
     *     summary: Eliminar físicamente un periodo escolar o desactivarlo si tiene referencias
     *     tags: [Periodos Escolares]
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: integer
     *       - in: query
     *         name: desactivarSiReferenciado
     *         schema:
     *           type: boolean
     *         description: Si es true y tiene referencias, lo desactiva en lugar de retornar 409
     *     responses:
     *       200:
     *         description: Periodo eliminado o desactivado con éxito
     *       400:
     *         description: ID inválido
     *       403:
     *         description: Acceso denegado por RBAC
     *       404:
     *         description: Periodo escolar no encontrado
     *       409:
     *         description: El periodo tiene cursos o asignaciones asociadas y no se indicó desactivarSiReferenciado=true
     */
    router.delete(
        '/:id',
        validarParametrosEnteros('id'),
        rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_PERIODOS),
        controller.eliminar
    );

    return router;
};

module.exports = createPeriodoRoutes;
