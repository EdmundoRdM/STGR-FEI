const express = require('express');
const router = express.Router();
const estudianteController = require('../controllers/estudianteController');
const authMiddleware = require('../middlewares/authMiddleware');
const rbacMiddleware = require('../middlewares/rbacMiddleware');
const { GRUPOS_ROLES } = require('../utils/roles');

router.use(authMiddleware);

/**
 * @swagger
 * tags:
 *   name: Estudiantes
 *   description: Catálogo y gestión de estudiantes de las licenciaturas de la FEI
 */

/**
 * @swagger
 * /api/estudiantes:
 *   post:
 *     summary: Registrar un nuevo estudiante
 *     tags: [Estudiantes]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [Matricula, NombreCompleto, CorreoInstitucional, Id_Carrera]
 *             properties:
 *               Matricula:
 *                 type: string
 *                 example: 's20014589'
 *               NombreCompleto:
 *                 type: string
 *                 example: 'Carlos Morales Delgado'
 *               CorreoInstitucional:
 *                 type: string
 *                 example: 'zs20014589@estudiantes.uv.mx'
 *               CorreoAlterno:
 *                 type: string
 *                 example: 'carlos.md@gmail.com'
 *               Turno:
 *                 type: string
 *                 enum: [Matutino, Vespertino]
 *                 example: 'Matutino'
 *               Id_Carrera:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       201:
 *         description: Estudiante registrado exitosamente
 *       400:
 *         description: Matrícula duplicada o datos inválidos
 */
router.post('/', rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_ESTUDIANTES), estudianteController.crear);

/**
 * @swagger
 * /api/estudiantes:
 *   get:
 *     summary: Listar todos los estudiantes registrados (con filtro opcional por turno y carrera)
 *     tags: [Estudiantes]
 *     parameters:
 *       - in: query
 *         name: Turno
 *         schema:
 *           type: string
 *           enum: [Matutino, Vespertino]
 *         description: Filtrar por turno escolar (Matutino o Vespertino)
 *       - in: query
 *         name: Id_Carrera
 *         schema:
 *           type: integer
 *         description: Filtrar por ID de la carrera
 *     responses:
 *       200:
 *         description: Lista de estudiantes obtenida exitosamente
 */
router.get('/', estudianteController.listar);

/**
 * @swagger
 * /api/estudiantes/{matricula}/turno:
 *   patch:
 *     summary: Actualizar el turno escolar (Matutino o Vespertino) de un estudiante
 *     tags: [Estudiantes]
 *     parameters:
 *       - in: path
 *         name: matricula
 *         required: true
 *         schema:
 *           type: string
 *         description: Matrícula del estudiante
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [Turno]
 *             properties:
 *               Turno:
 *                 type: string
 *                 enum: [Matutino, Vespertino]
 *                 example: 'Vespertino'
 *     responses:
 *       200:
 *         description: Turno actualizado exitosamente
 *       400:
 *         description: Turno inválido o estudiante no encontrado
 */
router.patch('/:matricula/turno', rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_ESTUDIANTES), estudianteController.actualizarTurno);

/**
 * @swagger
 * /api/estudiantes/{matricula}:
 *   put:
 *     summary: Actualizar información de un estudiante
 *     tags: [Estudiantes]
 *     parameters:
 *       - in: path
 *         name: matricula
 *         required: true
 *         schema:
 *           type: string
 *         description: Matrícula del estudiante
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               Matricula:
 *                 type: string
 *                 example: 's20014590'
 *               NombreCompleto:
 *                 type: string
 *                 example: 'Carlos Morales Delgado'
 *               CorreoInstitucional:
 *                 type: string
 *                 example: 'zs20014589@estudiantes.uv.mx'
 *               CorreoAlterno:
 *                 type: string
 *                 nullable: true
 *                 example: 'carlos.md@gmail.com'
 *               Turno:
 *                 type: string
 *                 enum: [Matutino, Vespertino]
 *               Id_Carrera:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Estudiante actualizado con éxito
 *       400:
 *         description: Error de validación o matrícula inexistente
 */
router.put('/:matricula', rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_ESTUDIANTES), estudianteController.actualizar);

/**
 * @swagger
 * /api/estudiantes/{matricula}:
 *   delete:
 *     summary: Eliminar un estudiante y sus inscripciones/documentos relacionados
 *     tags: [Estudiantes]
 *     parameters:
 *       - in: path
 *         name: matricula
 *         required: true
 *         schema:
 *           type: string
 *         description: Matrícula del estudiante
 *     responses:
 *       200:
 *         description: Estudiante eliminado correctamente
 *       400:
 *         description: Error al eliminar o matrícula inexistente
 */
router.delete('/:matricula', rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_USUARIOS), estudianteController.eliminar);

module.exports = router;
