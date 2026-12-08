const express = require('express');
const router = express.Router();
const academicoController = require('../controllers/academicoController');
const directorTurnoController = require('../controllers/directorTurnoController');
const participanteExternoController = require('../controllers/participanteExternoController');
const authMiddleware = require('../middlewares/authMiddleware');
const rbacMiddleware = require('../middlewares/rbacMiddleware');
const { GRUPOS_ROLES } = require('../utils/roles');

router.use(authMiddleware);

/**
 * @swagger
 * tags:
 *   name: Académicos
 *   description: Catálogo y gestión de profesores, directivos y títulos de estudio de la FEI
 */

/**
 * @swagger
 * /api/academicos/titulos:
 *   get:
 *     summary: Obtener el catálogo de títulos de estudio para académicos y directivos (Licenciado, Maestro, Doctor)
 *     tags: [Académicos]
 *     responses:
 *       200:
 *         description: Lista de títulos de estudio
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
 * /api/academicos:
 *   post:
 *     summary: Registrar un nuevo académico (profesor o directivo)
 *     tags: [Académicos]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [Numero_Personal, Nombre, ApellidoP, ApellidoM, CorreoInstitucional, Contrasenia]
 *             properties:
 *               Numero_Personal:
 *                 type: string
 *                 example: '24589'
 *               Nombre:
 *                 type: string
 *                 example: 'María'
 *               ApellidoP:
 *                 type: string
 *                 example: 'González'
 *               ApellidoM:
 *                 type: string
 *                 example: 'Pérez'
 *               CorreoInstitucional:
 *                 type: string
 *                 example: 'mgonzalez@uv.mx'
 *               Contrasenia:
 *                 type: string
 *                 example: 'temporal123'
 *               Id_Carrera:
 *                 type: integer
 *                 example: 1
 *               Id_Rol:
 *                 type: integer
 *                 example: 1
 *               Id_Titulo:
 *                 type: integer
 *                 example: 3
 *                 description: 'ID del título de estudio (1: Licenciado, 2: Maestro, 3: Doctor)'
 *     responses:
 *       201:
 *         description: Académico registrado exitosamente
 *       400:
 *         description: Error en los datos proporcionados
 */
router.post('/', rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_USUARIOS), academicoController.crear);

/**
 * @swagger
 * /api/academicos:
 *   get:
 *     summary: Listar todos los académicos registrados (incluyendo su título de estudio, carrera y rol directivo)
 *     tags: [Académicos]
 *     parameters:
 *       - in: query
 *         name: Id_Carrera
 *         schema:
 *           type: integer
 *       - in: query
 *         name: Id_Rol
 *         schema:
 *           type: integer
 *       - in: query
 *         name: Id_Titulo
 *         schema:
 *           type: integer
 *         description: Filtrar por título de estudio (1:Licenciado, 2:Maestro, 3:Doctor)
 *     responses:
 *       200:
 *         description: Lista de académicos obtenida exitosamente
 */
router.get('/', academicoController.listar);

/**
 * @swagger
 * /api/academicos/{numeroPersonal}:
 *   put:
 *     summary: Actualizar datos o título de estudio de un académico o directivo
 *     tags: [Académicos]
 *     parameters:
 *       - in: path
 *         name: numeroPersonal
 *         required: true
 *         schema:
 *           type: string
 *         description: Número de personal del académico
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               Numero_Personal:
 *                 type: string
 *                 example: '24590'
 *               Nombre:
 *                 type: string
 *               ApellidoP:
 *                 type: string
 *               ApellidoM:
 *                 type: string
 *               CorreoInstitucional:
 *                 type: string
 *               Contrasenia:
 *                 type: string
 *                 description: Opcional. Solo se actualiza si se envía una nueva contraseña
 *               Id_Carrera:
 *                 type: integer
 *                 nullable: true
 *               Id_Rol:
 *                 type: integer
 *                 nullable: true
 *               Id_Titulo:
 *                 type: integer
 *                 nullable: true
 *                 example: 2
 *                 description: '1: Licenciado, 2: Maestro, 3: Doctor'
 *     responses:
 *       200:
 *         description: Académico actualizado exitosamente
 *       400:
 *         description: Error al actualizar
 */
router.put('/:numeroPersonal', rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_USUARIOS), academicoController.actualizar);

/**
 * @swagger
 * /api/academicos/externos:
 *   get:
 *     summary: Listar participantes y académicos externos (alias de /api/participantes-externos)
 *     tags: [Académicos, Participantes Externos]
 *     parameters:
 *       - in: query
 *         name: Institucion
 *         schema:
 *           type: string
 *         description: Filtrar por institución de procedencia
 *       - in: query
 *         name: busqueda
 *         schema:
 *           type: string
 *         description: Búsqueda general por nombre, apellido, correo o institución
 *     responses:
 *       200:
 *         description: Lista de académicos y participantes externos
 */
router.get('/externos', participanteExternoController.listar);

/**
 * @swagger
 * /api/academicos/externos/{id}:
 *   get:
 *     summary: Obtener el detalle de un académico externo por ID (alias de /api/participantes-externos/{id})
 *     tags: [Académicos, Participantes Externos]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Detalle del académico externo
 *       404:
 *         description: No encontrado
 */
router.get('/externos/:id', participanteExternoController.obtenerPorId);

/**
 * @swagger
 * /api/academicos/{numeroPersonal}:
 *   delete:
 *     summary: Eliminar un académico por su número de personal
 *     tags: [Académicos]
 *     parameters:
 *       - in: path
 *         name: numeroPersonal
 *         required: true
 *         schema:
 *           type: string
 *         description: Número de personal del académico
 *     responses:
 *       200:
 *         description: Académico eliminado correctamente
 *       400:
 *         description: Académico no encontrado o error de integridad
 */
router.delete('/:numeroPersonal', rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_USUARIOS), academicoController.eliminar);

module.exports = router;
