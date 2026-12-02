const express = require('express');
const router = express.Router();
const participanteController = require('../controllers/participanteController');
const authMiddleware = require('../middlewares/authMiddleware');
const rbacMiddleware = require('../middlewares/rbacMiddleware');
const { GRUPOS_ROLES } = require('../utils/roles');
const { validarParametrosEnteros } = require('../middlewares/validationMiddleware');

router.use(authMiddleware);

/**
 * @swagger
 * tags:
 *   name: Participantes
 *   description: Gestión unificada de participantes asignados a trabajos recepcionales (académicos y estudiantes)
 */

/**
 * @swagger
 * /api/participantes/trabajo/{idTrabajo}:
 *   get:
 *     summary: Obtener el resumen completo de participantes (académicos y estudiantes) de un trabajo recepcional
 *     tags: [Participantes]
 *     parameters:
 *       - in: path
 *         name: idTrabajo
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     responses:
 *       200:
 *         description: Listado con arreglos de académicos y estudiantes asignados
 *       500:
 *         description: Error en la consulta
 */
router.get('/trabajo/:idTrabajo', validarParametrosEnteros('idTrabajo'), participanteController.listarTodosPorTrabajo);

/**
 * @swagger
 * /api/participantes/academico:
 *   post:
 *     summary: Asignar un académico con rol (director, codirector, sinodal) a un trabajo recepcional
 *     tags: [Participantes]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AsignarAcademicoDTO'
 *     responses:
 *       201:
 *         description: Académico asignado exitosamente
 *       400:
 *         description: Parámetros inválidos o asignación duplicada
 */
router.post('/academico', rbacMiddleware(GRUPOS_ROLES.GESTION_PARTICIPANTES), participanteController.asignarAcademico);

/**
 * @swagger
 * /api/participantes/academico/trabajo/{idTrabajo}:
 *   get:
 *     summary: Listar únicamente los académicos participantes de un trabajo recepcional
 *     tags: [Participantes]
 *     parameters:
 *       - in: path
 *         name: idTrabajo
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     responses:
 *       200:
 *         description: Lista de académicos participantes
 */
router.get('/academico/trabajo/:idTrabajo', participanteController.listarAcademicosPorTrabajo);

/**
 * @swagger
 * /api/participantes/academico/{id}:
 *   delete:
 *     summary: Remover la asignación de un académico de un trabajo recepcional
 *     tags: [Participantes]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID de la participación (Id_Participacion)
 *     responses:
 *       200:
 *         description: Académico removido exitosamente
 *       400:
 *         description: Asignación no encontrada
 */
router.delete('/academico/:id', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.GESTION_PARTICIPANTES), participanteController.eliminarAcademico);

/**
 * @swagger
 * /api/participantes/estudiante:
 *   post:
 *     summary: Asignar un estudiante a un trabajo recepcional
 *     tags: [Participantes]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AsignarEstudianteDTO'
 *     responses:
 *       201:
 *         description: Estudiante asignado exitosamente
 *       400:
 *         description: Parámetros inválidos o estudiante ya asignado al trabajo
 */
router.post('/estudiante', rbacMiddleware(GRUPOS_ROLES.GESTION_PARTICIPANTES), participanteController.asignarEstudiante);

/**
 * @swagger
 * /api/participantes/estudiante/trabajo/{idTrabajo}:
 *   get:
 *     summary: Listar los estudiantes asignados a un trabajo recepcional
 *     tags: [Participantes]
 *     parameters:
 *       - in: path
 *         name: idTrabajo
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     responses:
 *       200:
 *         description: Lista de estudiantes asignados
 */
router.get('/estudiante/trabajo/:idTrabajo', participanteController.listarEstudiantesPorTrabajo);

/**
 * @swagger
 * /api/participantes/estudiante/{id}:
 *   delete:
 *     summary: Remover la asignación de un estudiante de un trabajo recepcional
 *     tags: [Participantes]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID de la asignación del estudiante (Id_EstudianteTrabajo)
 *     responses:
 *       200:
 *         description: Estudiante desvinculado exitosamente
 *       400:
 *         description: Asignación no encontrada
 */
router.delete('/estudiante/:id', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.GESTION_PARTICIPANTES), participanteController.eliminarEstudiante);

/**
 * @swagger
 * /api/participantes/externo:
 *   post:
 *     summary: Asignar un participante externo a un trabajo recepcional
 *     tags: [Participantes]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [Id_TrabajoR, Id_ParticipanteExt, Id_rol]
 *             properties:
 *               Id_TrabajoR:
 *                 type: integer
 *               Id_ParticipanteExt:
 *                 type: integer
 *               Id_rol:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Participante externo asignado correctamente
 */
router.post('/externo', rbacMiddleware(GRUPOS_ROLES.GESTION_PARTICIPANTES), participanteController.asignarExterno);

/**
 * @swagger
 * /api/participantes/externo/trabajo/{idTrabajo}:
 *   get:
 *     summary: Listar los participantes externos de un trabajo recepcional
 *     tags: [Participantes]
 *     parameters:
 *       - in: path
 *         name: idTrabajo
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Lista de participantes externos asignados
 */
router.get('/externo/trabajo/:idTrabajo', participanteController.listarExternosPorTrabajo);

/**
 * @swagger
 * /api/participantes/externo/{id}:
 *   delete:
 *     summary: Desvincular un participante externo de un trabajo recepcional
 *     tags: [Participantes]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Participante externo removido exitosamente
 */
router.delete('/externo/:id', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.GESTION_PARTICIPANTES), participanteController.eliminarExterno);

// Compatibilidad previa
router.post('/', rbacMiddleware(GRUPOS_ROLES.GESTION_PARTICIPANTES), participanteController.asignarAcademico);
router.delete('/:id', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.GESTION_PARTICIPANTES), participanteController.eliminarAcademico);

module.exports = router;