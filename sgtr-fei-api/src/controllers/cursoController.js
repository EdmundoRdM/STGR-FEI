const cursoService = require('../services/cursoService');
const periodoService = require('../services/periodoService');
const { obtenerNumeroPersonalAutenticado } = require('../utils/requestHelpers');
const { responderError } = require('../utils/errorHandler');

const crear = async (req, res) => {
    try {
        const nuevoCurso = await cursoService.crearCurso(req.body);
        res.status(201).json({ mensaje: 'Curso de Experiencia Recepcional creado con éxito', curso: nuevoCurso });
    } catch (error) {
        responderError(res, error, 'Error al crear el curso', 400);
    }
};

const actualizar = async (req, res) => {
    try {
        const { id } = req.params;
        const cursoActualizado = await cursoService.actualizarCurso(id, req.body);
        res.status(200).json({ mensaje: 'Curso de Experiencia Recepcional actualizado con éxito', curso: cursoActualizado });
    } catch (error) {
        responderError(res, error, 'Error al actualizar el curso', 400);
    }
};

const listar = async (req, res) => {
    try {
        const cursos = await cursoService.listarCursos(req.query);
        res.status(200).json(cursos);
    } catch (error) {
        responderError(res, error, 'Error al listar los cursos', 400);
    }
};

const obtenerPorId = async (req, res) => {
    try {
        const { id } = req.params;
        const curso = await cursoService.obtenerCursoPorId(id);
        res.status(200).json(curso);
    } catch (error) {
        responderError(res, error, 'Curso no encontrado', 404);
    }
};

const asignarProfesor = async (req, res) => {
    try {
        const asignacion = await cursoService.asignarProfesorACurso(req.body);
        res.status(201).json({ mensaje: 'Profesor asignado al curso con éxito', asignacion });
    } catch (error) {
        responderError(res, error, 'Error al asignar profesor al curso', 400);
    }
};

const inscribirEstudiante = async (req, res) => {
    try {
        const inscripcion = await cursoService.inscribirEstudianteACurso(req.body);
        res.status(201).json({ mensaje: 'Estudiante inscrito al curso con éxito', inscripcion });
    } catch (error) {
        responderError(res, error, 'Error al inscribir estudiante', 400);
    }
};

const inscribirLote = async (req, res) => {
    try {
        const resultados = await cursoService.inscribirEstudiantesLote(req.body);
        res.status(200).json({ mensaje: 'Proceso de inscripción por lote completado', resultados });
    } catch (error) {
        responderError(res, error, 'Error al procesar inscripción por lote', 400);
    }
};

const misGrupos = async (req, res) => {
    try {
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        if (!numeroPersonal) {
            return res.status(401).json({ error: 'No autorizado' });
        }
        const soloActual = req.query.soloActual === 'true' || req.query.actual === '1';
        const turno = req.query.Turno || req.query.turno || null;
        const grupos = await cursoService.obtenerGruposProfesor(numeroPersonal, soloActual, turno);
        res.status(200).json(grupos);
    } catch (error) {
        responderError(res, error, 'Error al obtener los grupos del profesor', 400);
    }
};

const obtenerEstudiantes = async (req, res) => {
    try {
        const { id } = req.params;
        const idPeriodo = req.query.Id_Periodo || null;
        const turno = req.query.Turno || req.query.turno || null;
        const estudiantes = await cursoService.obtenerEstudiantesGrupo(id, idPeriodo, turno);
        res.status(200).json(estudiantes);
    } catch (error) {
        responderError(res, error, 'Error al obtener estudiantes del curso', 400);
    }
};

const obtenerPeriodoActual = async (req, res) => {
    try {
        const periodo = await periodoService.obtenerPeriodoActual();
        res.status(200).json(periodo);
    } catch (error) {
        responderError(res, error, 'Error al obtener el periodo actual', 500);
    }
};

const listarPeriodos = async (req, res) => {
    try {
        const periodos = await periodoService.listarPeriodos();
        res.status(200).json(periodos);
    } catch (error) {
        responderError(res, error, 'Error al listar periodos escolares', 500);
    }
};

const gruposPorCarrera = async (req, res) => {
    try {
        const { idCarrera } = req.params;
        const soloActual = req.query.soloActual === 'true' || req.query.actual === '1';
        const turno = req.query.Turno || req.query.turno || null;
        const grupos = await cursoService.obtenerGruposPorCarrera(idCarrera, soloActual, turno);
        res.status(200).json(grupos);
    } catch (error) {
        responderError(res, error, 'Error al obtener grupos de la carrera', 400);
    }
};

const gruposCoordinador = async (req, res) => {
    try {
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        if (!numeroPersonal) {
            return res.status(401).json({ error: 'No autorizado' });
        }
        const soloActual = req.query.soloActual === 'true' || req.query.actual === '1';
        const turno = req.query.Turno || req.query.turno || null;
        const grupos = await cursoService.obtenerGruposCoordinador(numeroPersonal, soloActual, turno);
        res.status(200).json(grupos);
    } catch (error) {
        responderError(res, error, 'Error al obtener grupos del coordinador', 400);
    }
};

const eliminar = async (req, res) => {
    try {
        const { id } = req.params;
        const resultado = await cursoService.eliminarCurso(id);
        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al eliminar el curso', 400);
    }
};

const desvincularEstudiante = async (req, res) => {
    try {
        const { id, matricula } = req.params;
        const resultado = await cursoService.desvincularEstudianteDeCurso(id, matricula);
        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al desvincular estudiante del curso', 400);
    }
};

const removerProfesor = async (req, res) => {
    try {
        const { id, numeroPersonal } = req.params;
        const resultado = await cursoService.removerProfesorDeCurso(id, numeroPersonal);
        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al desvincular profesor del curso', 400);
    }
};

module.exports = {
    crear,
    actualizar,
    eliminar,
    listar,
    obtenerPorId,
    asignarProfesor,
    removerProfesor,
    inscribirEstudiante,
    inscribirLote,
    desvincularEstudiante,
    misGrupos,
    obtenerEstudiantes,
    obtenerPeriodoActual,
    listarPeriodos,
    gruposPorCarrera,
    gruposCoordinador
};
