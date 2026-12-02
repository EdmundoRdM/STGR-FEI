const express = require('express');
const router = express.Router();
const trabajoController = require('../controllers/trabajoController');
const authMiddleware = require('../middlewares/authMiddleware');
const rbacMiddleware = require('../middlewares/rbacMiddleware');
const { ROLES, GRUPOS_ROLES } = require('../utils/roles');
const {
    validarParametrosEnteros,
    validarCrearTrabajoBody,
    validarRechazoBody,
    validarFinalizarBody
} = require('../middlewares/validationMiddleware');

router.use(authMiddleware);

/**
 * @swagger
 * tags:
 *   name: Trabajos Recepcionales
 *   description: Gestión del ciclo de vida de los trabajos recepcionales (Casos de uso CU-01 al CU-08)
 */

/**
 * @swagger
 * /api/trabajos:
 *   post:
 *     summary: Crear un nuevo trabajo recepcional en estado Borrador (CU-01)
 *     tags: [Trabajos Recepcionales]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CrearTrabajoDTO'
 *     responses:
 *       201:
 *         description: Trabajo recepcional creado exitosamente como borrador
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TrabajoRecepcional'
 *       500:
 *         description: Error interno del servidor
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorRespuesta'
 */
router.post(
    '/',
    rbacMiddleware(GRUPOS_ROLES.GESTORES_BORRADOR),
    validarCrearTrabajoBody,
    trabajoController.crear
);

/**
 * @swagger
 * /api/trabajos:
 *   get:
 *     summary: Listar trabajos recepcionales con filtros opcionales
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: query
 *         name: Id_Carrera
 *         schema:
 *           type: integer
 *         description: Filtrar por identificador de la carrera
 *       - in: query
 *         name: Id_Estado
 *         schema:
 *           type: integer
 *         description: "Filtrar por identificador del estado (1:Borrador, 2:En recepción, 3:Pendiente de validación, 4:Validado, 5:Finalizado)"
 *       - in: query
 *         name: Modalidad
 *         schema:
 *           type: string
 *         description: Filtrar por modalidad (Tesis, Tesina, Monografía, etc.)
 *       - in: query
 *         name: Id_Curso
 *         schema:
 *           type: integer
 *         description: Opcional. Filtrar trabajos asociados a estudiantes inscritos en un curso ER específico
 *       - in: query
 *         name: Id_Periodo
 *         schema:
 *           type: integer
 *         description: Opcional. Filtrar trabajos asociados a cursos de un periodo escolar
 *       - in: query
 *         name: Numero_Personal_Profesor
 *         schema:
 *           type: string
 *         description: Opcional. Filtrar trabajos vinculados a un profesor o sus grupos
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Opcional. Número de página (>= 1) para respuesta paginada
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Opcional. Límite de registros por página (máx 500)
 *     responses:
 *       200:
 *         description: Lista de trabajos recepcionales obtenida correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/TrabajoRecepcional'
 *       500:
 *         description: Error al consultar los registros
 */
router.get('/', trabajoController.listar);

/**
 * @swagger
 * /api/trabajos/estados:
 *   get:
 *     summary: Obtener el catálogo oficial de estados de un trabajo recepcional (EstadoLista)
 *     description: "1: Borrador, 2: En recepción, 3: Pendiente de validación, 4: Validado, 5: Finalizado"
 *     tags: [Trabajos Recepcionales]
 *     responses:
 *       200:
 *         description: Catálogo de estados obtenido correctamente
 */
router.get('/estados', trabajoController.listarEstados);

/**
 * @swagger
 * /api/trabajos/ultimo-folio:
 *   get:
 *     summary: Obtener el último folio guardado (en orden del 1 al 100) y el siguiente sugerido
 *     description: Consulta el último registro con Tomo y Folio asignados (ordenado por Tomo DESC, Folio DESC) para tomarlo como indicación al asignar un nuevo folio.
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: query
 *         name: Id_Carrera
 *         required: false
 *         schema:
 *           type: integer
 *         description: Opcional. Filtra por identificador de la carrera.
 *       - in: query
 *         name: Tomo
 *         required: false
 *         schema:
 *           type: integer
 *         description: Opcional. Filtra el último folio guardado dentro de un Tomo específico.
 *     responses:
 *       200:
 *         description: Último folio guardado y siguiente Tomo/Folio sugerido
 *       400:
 *         description: Parámetros inválidos
 */
router.get('/ultimo-folio', trabajoController.obtenerUltimoFolio);

/**
 * @swagger
 * /api/trabajos/verificar-folio:
 *   get:
 *     summary: Verificar si un Tomo y Folio ya se encuentra registrado
 *     description: Revisa si la combinación de Tomo y Folio (1 al 100) ya está ocupada por otro trabajo recepcional.
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: query
 *         name: Tomo
 *         required: true
 *         schema:
 *           type: integer
 *         description: Número de Tomo (>= 1)
 *       - in: query
 *         name: Folio
 *         required: true
 *         schema:
 *           type: integer
 *         description: Número de Folio (1 al 100)
 *       - in: query
 *         name: Id_Carrera
 *         required: false
 *         schema:
 *           type: integer
 *         description: Opcional. Identificador de la carrera.
 *       - in: query
 *         name: Id_TrabajoR
 *         required: false
 *         schema:
 *           type: integer
 *         description: Opcional. ID del trabajo recepcional a excluir en ediciones.
 *     responses:
 *       200:
 *         description: Resultado de la verificación (disponible, yaRegistrado, trabajoExistente)
 *       400:
 *         description: Parámetros faltantes o fuera de rango
 */
router.get('/verificar-folio', trabajoController.verificarFolio);

/**
 * @swagger
 * /api/trabajos/siguiente-folio:
 *   get:
 *     summary: Sugerir el siguiente Tomo y Folio disponible para una carrera
 *     description: Calcula de forma automática el siguiente folio (1 al 100) en el tomo activo o sugiere el siguiente tomo si ya se completaron los 100 folios.
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: query
 *         name: Id_Carrera
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identificador de la carrera
 *       - in: query
 *         name: Tomo
 *         schema:
 *           type: integer
 *         description: Opcional. Tomo específico a consultar para buscar el primer folio libre.
 *     responses:
 *       200:
 *         description: Sugerencia de tomo y folio disponible
 *       400:
 *         description: Parámetros inválidos
 */
router.get('/siguiente-folio', trabajoController.sugerirFolio);

/**
 * @swagger
 * /api/trabajos/tomo-estado:
 *   get:
 *     summary: Consultar el estado y ocupación de folios de un tomo específico de una carrera
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: query
 *         name: Id_Carrera
 *         required: true
 *         schema:
 *           type: integer
 *       - in: query
 *         name: Tomo
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Detalle de ocupación del tomo (folios ocupados, disponibles, total)
 */
router.get('/tomo-estado', trabajoController.consultarEstadoTomo);

/**
 * @swagger
 * /api/trabajos/tomos:
 *   get:
 *     summary: Listar todos los tomos registrados de una carrera con sus totales
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: query
 *         name: Id_Carrera
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Lista de tomos de la carrera
 */
router.get('/tomos', trabajoController.listarTomos);

/**
 * @swagger
 * /api/trabajos/agenda/disponibilidad:
 *   get:
 *     summary: Consultar disponibilidad de lugares y si la carrera está libre para un horario
 *     description: 'Valida la Regla 1 (espacios no ocupados) y la Regla 2 (no más de una defensa simultánea de la misma carrera).'
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: query
 *         name: Fecha
 *         required: false
 *         schema:
 *           type: string
 *           format: date
 *         example: '2026-07-15'
 *       - in: query
 *         name: Hora_inicio
 *         required: false
 *         schema:
 *           type: string
 *         example: '10:00'
 *       - in: query
 *         name: Hora_fin
 *         required: false
 *         schema:
 *           type: string
 *         example: '12:00'
 *       - in: query
 *         name: Fecha_defensa
 *         required: false
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: Fecha_fin_defensa
 *         required: false
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: Id_Carrera
 *         required: false
 *         schema:
 *           type: integer
 *         description: Identificador de la carrera a consultar
 *       - in: query
 *         name: Id_TrabajoR
 *         required: false
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional (para excluirlo al reprogramar)
 *     responses:
 *       200:
 *         description: Diagnóstico de disponibilidad (carrera libre, lista de lugares disponibles y ocupados)
 *       400:
 *         description: Horario o parámetros inválidos
 */
router.get('/agenda/disponibilidad', trabajoController.consultarDisponibilidadAgenda);

/**
 * @swagger
 * /api/trabajos/agenda/defensas:
 *   get:
 *     summary: Consultar la agenda o calendario de defensas programadas
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: query
 *         name: fecha
 *         schema:
 *           type: string
 *           format: date
 *         description: Consultar un día específico (YYYY-MM-DD)
 *       - in: query
 *         name: fechaInicio
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: fechaFin
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: Id_Carrera
 *         schema:
 *           type: integer
 *       - in: query
 *         name: Id_Lugar
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Lista de defensas programadas ordenadas cronológicamente
 */
/**
 * @swagger
 * /api/trabajos/reportes/estadisticas:
 *   get:
 *     summary: Obtener estadísticas agregadas de trabajos recepcionales (RNF-06)
 *     tags: [Trabajos Recepcionales]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: Id_Carrera
 *         schema:
 *           type: integer
 *       - in: query
 *         name: Id_Estado
 *         schema:
 *           type: integer
 *       - in: query
 *         name: Id_Curso
 *         schema:
 *           type: integer
 *       - in: query
 *         name: Id_Periodo
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Conteos agregados por estado, carrera, modalidad y resultado
 */
router.get('/reportes/estadisticas', trabajoController.obtenerEstadisticas);

router.get('/agenda/defensas', trabajoController.consultarAgendaDefensas);

/**
 * @swagger
 * /api/trabajos/{id}:
 *   get:
 *     summary: Obtener el detalle completo de un trabajo recepcional por su ID
 *     description: Incluye carrera, lugar, estado, estudiantes vinculados y académicos con sus roles de participación.
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     responses:
 *       200:
 *         description: Registro encontrado con detalle completo
 *       404:
 *         description: Trabajo recepcional no encontrado
 */
router.get('/:id', validarParametrosEnteros('id'), trabajoController.obtenerPorId);

/**
 * @swagger
 * /api/trabajos/{id}:
 *   put:
 *     summary: Editar información de un trabajo recepcional (CU-05)
 *     description: "En estados En recepción, Pendiente de validación o Validado los campos Folio y Resultado están bloqueados. En estado Finalizado todos los campos son editables."
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ActualizarTrabajoDTO'
 *     responses:
 *       200:
 *         description: Trabajo recepcional actualizado con éxito
 *       400:
 *         description: Error de validación o campo bloqueado según el estado
 */
router.put(
    '/:id',
    validarParametrosEnteros('id'),
    rbacMiddleware(GRUPOS_ROLES.EDICION_TRABAJO),
    trabajoController.actualizar
);

/**
 * @swagger
 * /api/trabajos/{id}/enviar:
 *   post:
 *     summary: Enviar trabajo recepcional a recepción de documentos (Paso 2)
 *     description: "Cambia el estado del trabajo de 'Borrador' (1) a 'En recepción' (2) cuando el profesor lo manda."
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     responses:
 *       200:
 *         description: Trabajo recepcional cambiado a 'En recepción' con éxito
 *       400:
 *         description: El trabajo no se encuentra en estado Borrador
 */
router.post(
    '/:id/enviar',
    validarParametrosEnteros('id'),
    rbacMiddleware(GRUPOS_ROLES.GESTORES_BORRADOR),
    trabajoController.enviarAValidacion
);

/**
 * @swagger
 * /api/trabajos/{id}/validar:
 *   post:
 *     summary: Aceptar/validar trabajo recepcional por Secretaría de Facultad (Paso 4)
 *     description: "Cambia el estado del trabajo de 'Pendiente de validación' (3) a 'Validado' (4) cuando la secretaria de la facultad lo acepta."
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     responses:
 *       200:
 *         description: Trabajo recepcional validado con éxito
 *       400:
 *         description: El trabajo no se encuentra en estado Pendiente de validación
 */
router.post(
    '/:id/validar',
    validarParametrosEnteros('id'),
    rbacMiddleware(GRUPOS_ROLES.VALIDACION_ACADEMICA),
    trabajoController.validar
);

/**
 * @swagger
 * /api/trabajos/{id}/rechazar:
 *   post:
 *     summary: Rechazar trabajo recepcional y devolver a borrador (CU-04)
 *     description: "Regresa el estado del trabajo (desde 'En recepción' o 'Pendiente de validación') a 'Borrador' (1) para correcciones del profesor responsable."
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RechazarTrabajoDTO'
 *     responses:
 *       200:
 *         description: Trabajo recepcional devuelto a borrador
 *       400:
 *         description: El trabajo no se encuentra en estado En recepción o Pendiente de validación
 */
router.post(
    '/:id/rechazar',
    validarParametrosEnteros('id'),
    rbacMiddleware([ROLES.SECRETARIA_GRUPO, ROLES.SECRETARIA_ACADEMICA, ROLES.ADMIN]),
    validarRechazoBody,
    trabajoController.rechazar
);

/**
 * @swagger
 * /api/trabajos/{id}/mensaje:
 *   get:
 *     summary: Obtener el mensaje de rechazo más actual para un trabajo recepcional
 *     description: 'Retorna el mensaje de rechazo más reciente. Regla institucional: el mensaje solo es visible si el trabajo fue devuelto al profesor y actualmente tiene estado Borrador.'
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     responses:
 *       200:
 *         description: Notificación de rechazo más reciente encontrada (o null si no aplica o no está en Borrador)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 Id_TrabajoR:
 *                   type: integer
 *                   example: 1
 *                 tieneMensajeActivo:
 *                   type: boolean
 *                   example: true
 *                 mensajeRechazo:
 *                   $ref: '#/components/schemas/Notificacion'
 *       404:
 *         description: Trabajo recepcional no encontrado
 */
router.get('/:id/mensaje', validarParametrosEnteros('id'), trabajoController.obtenerMensajeRechazo);

/**
 * @swagger
 * /api/trabajos/{id}/finalizar:
 *   post:
 *     summary: Finalizar trabajo recepcional con asignación de Folio y Resultado formal (Paso 5)
 *     description: "Registra el Folio oficial y el Resultado de la defensa para un trabajo en estado 'Validado' (4), cambiando su estado a 'Finalizado' (5)."
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/FinalizarTrabajoDTO'
 *     responses:
 *       200:
 *         description: Trabajo recepcional finalizado con éxito
 *       400:
 *         description: El trabajo no está en estado Validado o Folio/Resultado inválidos
 */
router.post(
    '/:id/finalizar',
    validarParametrosEnteros('id'),
    rbacMiddleware(GRUPOS_ROLES.FINALIZACION),
    validarFinalizarBody,
    trabajoController.finalizar
);

/**
 * @swagger
 * /api/trabajos/{id}/estado:
 *   patch:
 *     summary: Cambio manual de estado (mantenimiento administrativo)
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nuevoEstado]
 *             properties:
 *               nuevoEstado:
 *                 type: string
 *                 example: 'Validado'
 *     responses:
 *       200:
 *         description: Estado actualizado con éxito
 *       400:
 *         description: Estado no válido
 */
router.patch(
    '/:id/estado',
    validarParametrosEnteros('id'),
    rbacMiddleware(GRUPOS_ROLES.VALIDACION_ACADEMICA),
    trabajoController.cambiarEstado
);

/**
 * @swagger
 * /api/trabajos/{id}:
 *   delete:
 *     summary: Eliminar registro de trabajo recepcional
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     responses:
 *       200:
 *         description: Registro eliminado correctamente
 *       400:
 *         description: Error al eliminar el registro
 */
/**
 * @swagger
 * /api/trabajos/{id}/generar-acta:
 *   post:
 *     summary: Pasar a 'Pendiente de validación' tras verificar el checklist completo de documentos (Paso 3)
 *     description: "Verifica que la secretaria de grupo tenga todos los documentos (100% del checklist) y cambia el estado del trabajo de 'En recepción' (2) a 'Pendiente de validación' (3)."
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               Numero_Personal:
 *                 type: string
 *                 example: 'S001'
 *     responses:
 *       200:
 *         description: Estado cambiado a Pendiente de validación
 *       400:
 *         description: El trabajo no está en estado En recepción o faltan documentos en el checklist
 */
router.post(
    '/:id/generar-acta',
    validarParametrosEnteros('id'),
    rbacMiddleware(GRUPOS_ROLES.RECEPCION_DOCUMENTAL),
    trabajoController.generarActa
);

/**
 * @swagger
 * /api/trabajos/{id}/folio:
 *   patch:
 *     summary: Asignar o remover el Tomo y Folio de un trabajo recepcional
 *     description: Permite registrar Tomo y Folio como columnas numéricas separadas (Folio del 1 al 100), o remover el folio enviando Folio=0 para dejarlo pendiente.
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               Tomo:
 *                 type: integer
 *                 example: 1
 *               Folio:
 *                 type: integer
 *                 example: 3
 *                 description: Número de folio del 1 al 100 (o 0 para dejar pendiente)
 *     responses:
 *       200:
 *         description: Folio asignado o removido con éxito
 *       400:
 *         description: Error de validación o folio ocupado
 */
router.patch('/:id/folio', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.RECEPCION_DOCUMENTAL), trabajoController.asignarFolio);
router.post('/:id/folio', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.RECEPCION_DOCUMENTAL), trabajoController.asignarFolio);
router.put('/:id/folio', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.RECEPCION_DOCUMENTAL), trabajoController.asignarFolio);

/**
 * @swagger
 * /api/trabajos/{id}/pendiente-validacion:
 *   post:
 *     summary: Pasar el trabajo a 'Pendiente de validación' cuando la secretaria de grupo tiene todos los documentos (Paso 3)
 *     description: "Alias semántico de /generar-acta. Verifica el 100% de documentos entregados y actualiza el estado de 'En recepción' (2) a 'Pendiente de validación' (3)."
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     responses:
 *       200:
 *         description: Trabajo actualizado a Pendiente de validación
 *       400:
 *         description: Faltan documentos por entregar o estado incompatible
 */
router.post(
    '/:id/pendiente-validacion',
    validarParametrosEnteros('id'),
    rbacMiddleware(GRUPOS_ROLES.RECEPCION_DOCUMENTAL),
    trabajoController.pasarAPendienteValidacion
);

const documentoController = require('../controllers/documentoController');

/**
 * @swagger
 * /api/trabajos/{id}/documentos:
 *   get:
 *     summary: Obtener el checklist de documentos requeridos y entregados para este trabajo
 *     tags: [Documentos]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     responses:
 *       200:
 *         description: Checklist de documentos por estudiante
 */
router.get('/:id/documentos', validarParametrosEnteros('id'), documentoController.obtenerChecklist);

/**
 * @swagger
 * /api/trabajos/{id}/documentos:
 *   post:
 *     summary: Registrar entrega de un documento para este trabajo recepcional
 *     tags: [Documentos]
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
 *             required: [Matricula, Id_Documento]
 *             properties:
 *               Matricula:
 *                 type: string
 *               Id_Documento:
 *                 type: integer
 *               Entregado:
 *                 type: boolean
 *               Numero_Personal:
 *                 type: string
 *     responses:
 *       200:
 *         description: Entrega registrada exitosamente
 */
router.post('/:id/documentos', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.RECEPCION_DOCUMENTAL), documentoController.registrarEntrega);

/**
 * @swagger
 * /api/trabajos/{id}/documentos:
 *   delete:
 *     summary: Revocar la entrega de un documento para este trabajo recepcional
 *     tags: [Documentos]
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
 *             required: [Matricula, Id_Documento]
 *             properties:
 *               Matricula:
 *                 type: string
 *               Id_Documento:
 *                 type: integer
 *               Numero_Personal:
 *                 type: string
 *     responses:
 *       200:
 *         description: Entrega revocada exitosamente
 */
router.delete('/:id/documentos', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.RECEPCION_DOCUMENTAL), documentoController.eliminarEntrega);

/**
 * @swagger
 * /api/trabajos/{id}/documentos/lote:
 *   post:
 *     summary: Registrar entregas de documentos en lote para este trabajo recepcional
 *     tags: [Documentos]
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
 *             required: [entregas]
 *             properties:
 *               Numero_Personal:
 *                 type: string
 *               entregas:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [Matricula, Id_Documento]
 *                   properties:
 *                     Matricula:
 *                       type: string
 *                     Id_Documento:
 *                       type: integer
 *                     Entregado:
 *                       type: boolean
 *     responses:
 *       200:
 *         description: Entregas procesadas exitosamente
 */
router.post('/:id/documentos/lote', validarParametrosEnteros('id'), rbacMiddleware(GRUPOS_ROLES.RECEPCION_DOCUMENTAL), documentoController.registrarLote);

/**
 * @swagger
 * /api/trabajos/{id}/historial-estados:
 *   get:
 *     summary: Obtener el historial cronológico de cambios de estado del trabajo recepcional
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     responses:
 *       200:
 *         description: Historial de transiciones de estado con fechas
 *       404:
 *         description: Trabajo no encontrado
 */
router.get('/:id/historial-estados', validarParametrosEnteros('id'), trabajoController.obtenerHistorialEstados);

/**
 * @swagger
 * /api/trabajos/{id}/programar-defensa:
 *   post:
 *     summary: Programar o reprogramar el horario y lugar de la defensa recepcional
 *     description: 'Aplica las reglas institucionales de validación de conflictos (Regla 1: espacio físico ocupado, Regla 2: no defensas simultáneas de la misma carrera).'
 *     tags: [Trabajos Recepcionales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID del trabajo recepcional
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               Fecha:
 *                 type: string
 *                 format: date
 *                 example: '2026-07-15'
 *               Hora_inicio:
 *                 type: string
 *                 example: '10:00'
 *               Hora_fin:
 *                 type: string
 *                 example: '12:00'
 *               Fecha_defensa:
 *                 type: string
 *                 format: date-time
 *                 example: '2026-07-15T10:00:00.000Z'
 *               Fecha_fin_defensa:
 *                 type: string
 *                 format: date-time
 *                 example: '2026-07-15T12:00:00.000Z'
 *               Id_Lugar:
 *                 type: integer
 *                 example: 1
 *                 description: ID del salón o aula del catálogo Lugar
 *     responses:
 *       200:
 *         description: Horario y lugar programados exitosamente
 *       400:
 *         description: Conflicto de horario o espacio físico detectado
 */
router.post(
    '/:id/programar-defensa',
    validarParametrosEnteros('id'),
    rbacMiddleware(GRUPOS_ROLES.EDICION_TRABAJO),
    trabajoController.programarDefensa
);

router.delete(
    '/:id',
    validarParametrosEnteros('id'),
    rbacMiddleware([
        ROLES.PROFESOR,
        ROLES.COORDINADOR_ACADEMICO,
        ROLES.JEFE_CARRERA,
        ROLES.SECRETARIA_ACADEMICA,
        ROLES.ADMIN
    ]),
    trabajoController.eliminar
);

module.exports = router;