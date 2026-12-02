const express = require('express');
const router = express.Router();
const directorTurnoController = require('../controllers/directorTurnoController');
const authMiddleware = require('../middlewares/authMiddleware');
const rbacMiddleware = require('../middlewares/rbacMiddleware');
const { GRUPOS_ROLES } = require('../utils/roles');
const { validarParametrosEnteros } = require('../middlewares/validationMiddleware');

router.use(authMiddleware);

/**
 * @swagger
 * tags:
 *   name: Director en Turno
 *   description: Gestión del Director de la Facultad en turno y catálogo de Títulos de Estudio
 */

/**
 * @swagger
 * /api/directores-turno/titulos:
 *   get:
 *     summary: Obtener el catálogo de títulos de estudio (Licenciado, Maestro, Doctor)
 *     tags: [Director en Turno]
 *     responses:
 *       200:
 *         description: Catálogo de títulos de estudio obtenido correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/TituloEstudio'
 */
router.get('/titulos', directorTurnoController.listarTitulos);

/**
 * @swagger
 * /api/directores-turno/vigente:
 *   get:
 *     summary: Obtener el Director en Turno vigente a la fecha actual o en una fecha específica
 *     tags: [Director en Turno]
 *     parameters:
 *       - in: query
 *         name: fecha
 *         schema:
 *           type: string
 *           format: date
 *         description: Fecha opcional para consultar qué director estaba en turno (YYYY-MM-DD)
 *     responses:
 *       200:
 *         description: Director en turno vigente encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DirectorEnTurno'
 *       404:
 *         description: No se encontró registro de director en turno
 */
router.get('/vigente', directorTurnoController.obtenerVigente);

/**
 * @swagger
 * /api/directores-turno:
 *   get:
 *     summary: Listar todos los directores en turno registrados
 *     tags: [Director en Turno]
 *     responses:
 *       200:
 *         description: Lista histórica de directores en turno
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/DirectorEnTurno'
 */
router.get('/', directorTurnoController.listar);

/**
 * @swagger
 * /api/directores-turno:
 *   post:
 *     summary: Registrar un nuevo Director en Turno
 *     tags: [Director en Turno]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CrearDirectorEnTurnoDTO'
 *     responses:
 *       201:
 *         description: Director en turno registrado con éxito
 *       400:
 *         description: Datos inválidos o fechas inconsistentes
 */
router.post('/', rbacMiddleware(GRUPOS_ROLES.GESTION_DIRECTOR_TURNO), directorTurnoController.crear);

/**
 * @swagger
 * /api/directores-turno/{id}:
 *   get:
 *     summary: Obtener el detalle de un Director en Turno por su ID
 *     tags: [Director en Turno]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Detalle del director en turno
 *       404:
 *         description: Registro no encontrado
 */
router.get('/:id', validarParametrosEnteros('id'), directorTurnoController.obtenerPorId);

/**
 * @swagger
 * /api/directores-turno/{id}:
 *   put:
 *     summary: Actualizar la información de un Director en Turno
 *     tags: [Director en Turno]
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
 *             $ref: '#/components/schemas/CrearDirectorEnTurnoDTO'
 *     responses:
 *       200:
 *         description: Registro actualizado con éxito
 *       400:
 *         description: Error de validación
 */
router.put('/:id', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.GESTION_DIRECTOR_TURNO), directorTurnoController.actualizar);

/**
 * @swagger
 * /api/directores-turno/{id}:
 *   delete:
 *     summary: Eliminar un registro de Director en Turno
 *     tags: [Director en Turno]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Registro eliminado correctamente
 *       400:
 *         description: Error al eliminar
 */
router.delete('/:id', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.GESTION_DIRECTOR_TURNO), directorTurnoController.eliminar);

module.exports = router;

