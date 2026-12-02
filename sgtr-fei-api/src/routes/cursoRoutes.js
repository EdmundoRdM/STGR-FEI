const express = require('express');
const router = express.Router();
const cursoController = require('../controllers/cursoController');
const authMiddleware = require('../middlewares/authMiddleware');
const rbacMiddleware = require('../middlewares/rbacMiddleware');
const { GRUPOS_ROLES } = require('../utils/roles');
const { validarParametrosEnteros } = require('../middlewares/validationMiddleware');

router.use(authMiddleware);

/**
 * @swagger
 * tags:
 *   name: Cursos ER
 *   description: Gestión de Cursos de Experiencia Recepcional (NRC), secciones, periodos escolares, grupos y asignaciones de profesores y alumnos
 */

/**
 * @swagger
 * /api/cursos/periodo-actual:
 *   get:
 *     summary: Obtener el periodo escolar actual
 *     tags: [Cursos ER]
 *     responses:
 *       200:
 *         description: Periodo escolar vigente
 */
router.get('/periodo-actual', cursoController.obtenerPeriodoActual);

/**
 * @swagger
 * /api/cursos/periodos:
 *   get:
 *     summary: Listar todos los periodos escolares registrados
 *     tags: [Cursos ER]
 *     responses:
 *       200:
 *         description: Lista de periodos escolares
 */
router.get('/periodos', cursoController.listarPeriodos);

/**
 * @swagger
 * /api/cursos/mis-grupos:
 *   get:
 *     summary: Obtener los grupos de ER asignados a un profesor con sus alumnos inscritos
 *     tags: [Cursos ER]
 *     parameters:
 *       - in: header
 *         name: x-numero-personal
 *         schema:
 *           type: string
 *         description: Número de personal del profesor
 *       - in: query
 *         name: soloActual
 *         schema:
 *           type: boolean
 *         description: Si es true, solo retorna los grupos del periodo escolar vigente
 *       - in: query
 *         name: Turno
 *         schema:
 *           type: string
 *           enum: [Matutino, Vespertino]
 *         description: Filtrar los alumnos de los grupos por turno escolar (Matutino o Vespertino)
 *     responses:
 *       200:
 *         description: Grupos asignados al profesor
 */
router.get('/mis-grupos', cursoController.misGrupos);

/**
 * @swagger
 * /api/cursos/carrera/{idCarrera}:
 *   get:
 *     summary: Obtener todos los grupos de Experiencia Recepcional de una carrera específica
 *     tags: [Cursos ER]
 *     parameters:
 *       - in: path
 *         name: idCarrera
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID de la carrera
 *       - in: query
 *         name: soloActual
 *         schema:
 *           type: boolean
 *         description: Si es true, solo retorna los grupos del periodo escolar vigente
 *       - in: query
 *         name: Turno
 *         schema:
 *           type: string
 *           enum: [Matutino, Vespertino]
 *         description: Filtrar los alumnos inscritos por turno escolar (Matutino o Vespertino)
 *     responses:
 *       200:
 *         description: Lista de grupos de la carrera con profesores y alumnos asignados
 */
router.get('/carrera/:idCarrera', cursoController.gruposPorCarrera);

/**
 * @swagger
 * /api/cursos/coordinador/grupos:
 *   get:
 *     summary: Obtener los grupos de la carrera del Coordinador Académico autenticado
 *     tags: [Cursos ER]
 *     parameters:
 *       - in: header
 *         name: x-numero-personal
 *         schema:
 *           type: string
 *         description: Número de personal del Coordinador Académico o Director de Carrera
 *       - in: query
 *         name: soloActual
 *         schema:
 *           type: boolean
 *         description: Si es true, solo retorna los grupos del periodo vigente
 *       - in: query
 *         name: Turno
 *         schema:
 *           type: string
 *           enum: [Matutino, Vespertino]
 *         description: Filtrar los alumnos por turno escolar (Matutino o Vespertino)
 *     responses:
 *       200:
 *         description: Grupos de la carrera del coordinador
 */
router.get('/coordinador/grupos', cursoController.gruposCoordinador);

/**
 * @swagger
 * /api/cursos:
 *   post:
 *     summary: Crear un nuevo curso/NRC de Experiencia Recepcional con su Sección (1-3) y Periodo Escolar
 *     tags: [Cursos ER]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - NRC
 *             properties:
 *               NRC:
 *                 type: string
 *                 example: "40211"
 *               Nombre:
 *                 type: string
 *                 example: "Experiencia Recepcional"
 *               Seccion:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 3
 *                 example: 1
 *                 description: "Número de sección o bloque del curso (del 1 al 3)"
 *               Id_Periodo:
 *                 type: integer
 *                 example: 2
 *                 description: "ID del periodo escolar registrado en la tabla Periodos_Escolares (si se omite, se asigna el periodo actual)"
 *               Id_Carrera:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       201:
 *         description: Curso creado con éxito
 *       400:
 *         description: Datos inválidos (Sección fuera de rango 1-3, NRC duplicado o periodo inexistente)
 */
router.post('/', rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_CURSOS), cursoController.crear);

/**
 * @swagger
 * /api/cursos:
 *   get:
 *     summary: Listar todos los cursos de Experiencia Recepcional (con filtros por carrera, sección y periodo)
 *     tags: [Cursos ER]
 *     parameters:
 *       - in: query
 *         name: Id_Carrera
 *         schema:
 *           type: integer
 *         description: Filtrar por ID de la carrera
 *       - in: query
 *         name: Seccion
 *         schema:
 *           type: integer
 *           enum: [1, 2, 3]
 *         description: Filtrar por sección del curso (1, 2 o 3)
 *       - in: query
 *         name: Id_Periodo
 *         schema:
 *           type: integer
 *         description: Filtrar por ID del periodo escolar
 *       - in: query
 *         name: soloActual
 *         schema:
 *           type: boolean
 *         description: Si es true, solo muestra los cursos del periodo escolar actual
 *     responses:
 *       200:
 *         description: Lista de cursos
 */
router.get('/', cursoController.listar);

/**
 * @swagger
 * /api/cursos/asignar-profesor:
 *   post:
 *     summary: Asignar un profesor como titular de un curso/NRC en un periodo escolar
 *     tags: [Cursos ER]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - Numero_Personal
 *             properties:
 *               NRC:
 *                 type: string
 *                 example: "40211"
 *               Id_Curso:
 *                 type: integer
 *                 example: 1
 *               Numero_Personal:
 *                 type: string
 *                 example: "0007"
 *               Id_Periodo:
 *                 type: integer
 *                 example: 1
 *                 description: Opcional. Si no se envía, se utiliza el periodo del curso o el periodo escolar actual.
 *     responses:
 *       201:
 *         description: Profesor asignado al curso
 */
router.post('/asignar-profesor', rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_CURSOS), cursoController.asignarProfesor);

/**
 * @swagger
 * /api/cursos/inscribir-estudiante:
 *   post:
 *     summary: Inscribir a un estudiante en un curso/NRC para un periodo escolar
 *     tags: [Cursos ER]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - Matricula
 *             properties:
 *               NRC:
 *                 type: string
 *                 example: "40211"
 *               Id_Curso:
 *                 type: integer
 *                 example: 1
 *               Matricula:
 *                 type: string
 *                 example: "zs21010001"
 *               Id_Periodo:
 *                 type: integer
 *                 example: 1
 *                 description: Opcional. Si no se envía, se utiliza el periodo del curso o el periodo escolar actual.
 *     responses:
 *       201:
 *         description: Estudiante inscrito al curso
 */
router.post('/inscribir-estudiante', rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_ESTUDIANTES), cursoController.inscribirEstudiante);

/**
 * @swagger
 * /api/cursos/inscribir-lote:
 *   post:
 *     summary: Inscribir un lote de estudiantes a un curso/NRC
 *     tags: [Cursos ER]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - Matriculas
 *             properties:
 *               NRC:
 *                 type: string
 *                 example: "40211"
 *               Id_Curso:
 *                 type: integer
 *                 example: 1
 *               Matriculas:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["zs21010001", "zs21010002"]
 *               Id_Periodo:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Resultados de inscripción por lote
 */
router.post('/inscribir-lote', rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_ESTUDIANTES), cursoController.inscribirLote);

/**
 * @swagger
 * /api/cursos/{id}:
 *   get:
 *     summary: Obtener el detalle de un curso con su sección, periodo escolar, profesores y estudiantes asignados
 *     tags: [Cursos ER]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Detalle del curso
 */
router.get('/:id', validarParametrosEnteros('id'), cursoController.obtenerPorId);

/**
 * @swagger
 * /api/cursos/{id}:
 *   put:
 *     summary: Actualizar la información de un curso de Experiencia Recepcional (NRC, Nombre, Sección, Periodo o Carrera)
 *     tags: [Cursos ER]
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
 *             properties:
 *               NRC:
 *                 type: string
 *                 example: "40211"
 *               Nombre:
 *                 type: string
 *                 example: "Experiencia Recepcional"
 *               Seccion:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 3
 *                 example: 2
 *               Id_Periodo:
 *                 type: integer
 *                 example: 2
 *               Id_Carrera:
 *                 type: integer
 *                 example: 1
 *               Numero_Personal:
 *                 type: string
 *                 nullable: true
 *                 example: "0007"
 *                 description: Opcional. Reemplaza al profesor titular asignado al curso en su periodo actual.
 *     responses:
 *       200:
 *         description: Curso actualizado con éxito
 *       400:
 *         description: Error de validación
 */
router.put('/:id', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_CURSOS), cursoController.actualizar);

/**
 * @swagger
 * /api/cursos/{id}:
 *   delete:
 *     summary: Eliminar un curso de Experiencia Recepcional y sus asignaciones asociadas
 *     tags: [Cursos ER]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Curso eliminado correctamente
 *       400:
 *         description: Curso no encontrado o error al eliminar
 */
router.delete('/:id', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_CURSOS), cursoController.eliminar);

/**
 * @swagger
 * /api/cursos/{id}/estudiantes/{matricula}:
 *   delete:
 *     summary: Desvincular a un estudiante inscrito en un curso de Experiencia Recepcional
 *     tags: [Cursos ER]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *       - in: path
 *         name: matricula
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Estudiante desvinculado del curso correctamente
 *       400:
 *         description: Curso o inscripción no encontrada
 */
router.delete('/:id/estudiantes/:matricula', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_ESTUDIANTES), cursoController.desvincularEstudiante);

/**
 * @swagger
 * /api/cursos/{id}/profesor/{numeroPersonal}:
 *   delete:
 *     summary: Desvincular a un profesor titular de un curso de Experiencia Recepcional
 *     tags: [Cursos ER]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *       - in: path
 *         name: numeroPersonal
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Profesor desvinculado del curso correctamente
 *       400:
 *         description: Curso o asignación no encontrada
 */
router.delete('/:id/profesor/:numeroPersonal', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.ADMINISTRACION_CURSOS), cursoController.removerProfesor);

/**
 * @swagger
 * /api/cursos/{id}/estudiantes:
 *   get:
 *     summary: Obtener la lista de estudiantes inscritos en un curso específico
 *     tags: [Cursos ER]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *       - in: query
 *         name: Id_Periodo
 *         schema:
 *           type: integer
 *       - in: query
 *         name: Turno
 *         schema:
 *           type: string
 *           enum: [Matutino, Vespertino]
 *         description: Filtrar por turno escolar del estudiante (Matutino o Vespertino)
 *     responses:
 *       200:
 *         description: Lista de estudiantes inscritos
 */
router.get('/:id/estudiantes', validarParametrosEnteros('id'), cursoController.obtenerEstudiantes);

module.exports = router;
