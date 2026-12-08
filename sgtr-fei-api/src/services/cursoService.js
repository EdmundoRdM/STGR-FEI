const { Op } = require('sequelize');
const sequelize = require('../config/database');
const CursoER = require('../models/CursoER');
const AcademicoCursoER = require('../models/AcademicoCursoER');
const CursoEREstudiante = require('../models/CursoEREstudiante');
const Academico = require('../models/Academico');
const Estudiante = require('../models/Estudiante');
const Carrera = require('../models/Carrera');
const TituloEstudio = require('../models/TituloEstudio');
const PeriodosEscolares = require('../models/Periodos_Escolares');
const periodoService = require('./periodoService');
const { normalizarTurno } = require('./estudianteService');

/**
 * Valida que la Sección sea un número entero entre 1 y 3.
 */
const validarSeccion = (seccion) => {
    const num = Number(seccion);
    if (!Number.isInteger(num) || num < 1 || num > 3) {
        throw new Error('La Sección del curso debe ser un número entero del 1 al 3');
    }
    return num;
};

/**
 * Resuelve y valida un periodo escolar a partir de Id_Periodo o Periodo (ID o Nomenclatura).
 */
const resolverPeriodoEscolar = async (valorPeriodo, usarActualPorDefecto = false) => {
    await periodoService.asegurarEsquema();
    if (valorPeriodo === undefined || valorPeriodo === null || valorPeriodo === '') {
        if (!usarActualPorDefecto) return null;
        const actual = await periodoService.obtenerPeriodoActual();
        if (!actual) {
            throw new Error('No se pudo determinar el periodo escolar actual en la tabla Periodos_Escolares');
        }
        return actual.Id_Periodo;
    }

    if (!isNaN(Number(valorPeriodo))) {
        const idNum = parseInt(valorPeriodo, 10);
        const periodo = await PeriodosEscolares.findByPk(idNum);
        if (!periodo) {
            throw new Error(`El periodo escolar con ID ${idNum} no está registrado en la tabla Periodos_Escolares`);
        }
        return periodo.Id_Periodo;
    }

    const periodoPorNombre = await PeriodosEscolares.findOne({
        where: { Nomenclatura: String(valorPeriodo).trim() }
    });
    if (!periodoPorNombre) {
        throw new Error(`El periodo escolar "${valorPeriodo}" no está registrado en la tabla Periodos_Escolares`);
    }
    return periodoPorNombre.Id_Periodo;
};

const crearCurso = async (datosCurso) => {
    const { NRC, Nombre, Seccion, Id_Periodo, Periodo, Id_Carrera } = datosCurso;
    if (!NRC) throw new Error('El campo NRC es obligatorio');

    const cursoExistente = await CursoER.findOne({ where: { NRC } });
    if (cursoExistente) throw new Error(`Ya existe un curso registrado con el NRC ${NRC}`);

    const seccionFinal = Seccion !== undefined && Seccion !== null ? validarSeccion(Seccion) : 1;
    const idPeriodoFinal = await resolverPeriodoEscolar(Id_Periodo !== undefined ? Id_Periodo : Periodo, true);

    if (Id_Carrera) {
        const carreraExiste = await Carrera.findByPk(Id_Carrera);
        if (!carreraExiste) {
            throw new Error(`La carrera con ID ${Id_Carrera} no existe`);
        }
    }

    const nuevoCurso = await CursoER.create({
        NRC,
        Nombre: Nombre || 'Experiencia Recepcional',
        Seccion: seccionFinal,
        Id_Periodo: idPeriodoFinal,
        Id_Carrera: Id_Carrera || null
    });

    return await CursoER.findByPk(nuevoCurso.Id_Curso, {
        include: [
            { model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] },
            { model: PeriodosEscolares, attributes: ['Id_Periodo', 'Nomenclatura', 'Fecha_inicio', 'Fecha_fin'] }
        ]
    });
};

/**
 * Sincroniza o reemplaza al profesor titular asignado a un curso en un periodo escolar,
 * evitando duplicidades o errores cuando se reasigna el mismo profesor.
 */
const sincronizarProfesorTitular = async ({ idCurso, numeroPersonal, idPeriodo, transaction = null }) => {
    const opts = transaction ? { transaction } : {};

    if (numeroPersonal === null || numeroPersonal === '') {
        await AcademicoCursoER.destroy({
            where: { Id_Curso: idCurso, Id_Periodo: idPeriodo },
            ...opts
        });
        return null;
    }

    const academico = await Academico.findByPk(numeroPersonal, opts);
    if (!academico) throw new Error('Académico no encontrado');

    await AcademicoCursoER.destroy({
        where: {
            Id_Curso: idCurso,
            Id_Periodo: idPeriodo,
            Numero_Personal: { [Op.ne]: numeroPersonal }
        },
        ...opts
    });

    const [asignacion] = await AcademicoCursoER.findOrCreate({
        where: {
            Id_Curso: idCurso,
            Numero_Personal: numeroPersonal,
            Id_Periodo: idPeriodo
        },
        defaults: {
            Id_Curso: idCurso,
            Numero_Personal: numeroPersonal,
            Id_Periodo: idPeriodo
        },
        ...opts
    });

    return asignacion;
};

const actualizarCurso = async (idCurso, datosActualizacion) => {
    const curso = await CursoER.findByPk(idCurso);
    if (!curso) throw new Error('Curso de Experiencia Recepcional no encontrado');

    const periodoPrevio = curso.Id_Periodo;

    if (datosActualizacion.NRC && datosActualizacion.NRC !== curso.NRC) {
        const duplicado = await CursoER.findOne({ where: { NRC: datosActualizacion.NRC } });
        if (duplicado) throw new Error(`Ya existe otro curso con el NRC ${datosActualizacion.NRC}`);
        curso.NRC = datosActualizacion.NRC;
    }

    if (datosActualizacion.Nombre !== undefined) {
        curso.Nombre = datosActualizacion.Nombre;
    }

    if (datosActualizacion.Seccion !== undefined) {
        curso.Seccion = validarSeccion(datosActualizacion.Seccion);
    }

    const inputPeriodo = datosActualizacion.Id_Periodo !== undefined
        ? datosActualizacion.Id_Periodo
        : datosActualizacion.Periodo;
    if (inputPeriodo !== undefined) {
        curso.Id_Periodo = await resolverPeriodoEscolar(inputPeriodo, false);
    }

    if (datosActualizacion.Id_Carrera !== undefined) {
        if (datosActualizacion.Id_Carrera !== null && datosActualizacion.Id_Carrera !== '') {
            const carreraExiste = await Carrera.findByPk(datosActualizacion.Id_Carrera);
            if (!carreraExiste) throw new Error(`La carrera con ID ${datosActualizacion.Id_Carrera} no existe`);
            curso.Id_Carrera = carreraExiste.Id_Carrera;
        } else {
            curso.Id_Carrera = null;
        }
    }

    await sequelize.transaction(async (t) => {
        await curso.save({ transaction: t });

        if (datosActualizacion.Numero_Personal !== undefined) {
            let idPeriodoTitular = curso.Id_Periodo;
            if (!idPeriodoTitular) {
                const periodoActual = await periodoService.obtenerPeriodoActual();
                if (!periodoActual) throw new Error('No se pudo determinar el periodo escolar actual');
                idPeriodoTitular = periodoActual.Id_Periodo;
            }
            if (periodoPrevio && periodoPrevio !== idPeriodoTitular) {
                await AcademicoCursoER.destroy({
                    where: { Id_Curso: curso.Id_Curso, Id_Periodo: periodoPrevio },
                    transaction: t
                });
            }
            await sincronizarProfesorTitular({
                idCurso: curso.Id_Curso,
                numeroPersonal: datosActualizacion.Numero_Personal,
                idPeriodo: idPeriodoTitular,
                transaction: t
            });
        }
    });

    return await obtenerCursoPorId(idCurso);
};

const listarCursos = async (filtros = {}) => {
    const condiciones = {};
    if (filtros.Id_Carrera) {
        condiciones.Id_Carrera = filtros.Id_Carrera;
    }
    if (filtros.Seccion !== undefined && filtros.Seccion !== '') {
        condiciones.Seccion = validarSeccion(filtros.Seccion);
    }

    const inputPeriodo = filtros.Id_Periodo !== undefined ? filtros.Id_Periodo : filtros.Periodo;
    if (inputPeriodo !== undefined && inputPeriodo !== '') {
        condiciones.Id_Periodo = await resolverPeriodoEscolar(inputPeriodo, false);
    } else if (filtros.soloActual === 'true' || filtros.soloActual === true || filtros.actual === '1') {
        const periodoActual = await periodoService.obtenerPeriodoActual();
        if (periodoActual) {
            condiciones.Id_Periodo = periodoActual.Id_Periodo;
        }
    }

    return await CursoER.findAll({
        where: condiciones,
        include: [
            { model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] },
            { model: PeriodosEscolares, attributes: ['Id_Periodo', 'Nomenclatura', 'Fecha_inicio', 'Fecha_fin'] }
        ],
        order: [['Id_Periodo', 'DESC'], ['Id_Carrera', 'ASC'], ['Seccion', 'ASC'], ['NRC', 'ASC']]
    });
};

const obtenerCursoPorId = async (idCurso) => {
    const curso = await CursoER.findByPk(idCurso, {
        include: [
            { model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] },
            { model: PeriodosEscolares, attributes: ['Id_Periodo', 'Nomenclatura', 'Fecha_inicio', 'Fecha_fin'] },
            {
                model: AcademicoCursoER,
                include: [
                    {
                        model: Academico,
                        attributes: ['Numero_Personal', 'Nombre', 'ApellidoP', 'ApellidoM', 'CorreoInstitucional', 'Id_Titulo'],
                        include: [{ model: TituloEstudio, attributes: ['Id_Titulo', 'NombreTitulo', 'Abreviatura'] }]
                    },
                    {
                        model: PeriodosEscolares,
                        attributes: ['Id_Periodo', 'Nomenclatura', 'Fecha_inicio', 'Fecha_fin']
                    }
                ]
            },
            {
                model: CursoEREstudiante,
                include: [
                    {
                        model: Estudiante,
                        attributes: ['Matricula', 'NombreCompleto', 'CorreoInstitucional', 'Turno', 'Id_Carrera'],
                        include: [{ model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] }]
                    },
                    {
                        model: PeriodosEscolares,
                        attributes: ['Id_Periodo', 'Nomenclatura']
                    }
                ]
            }
        ]
    });
    if (!curso) throw new Error('Curso de Experiencia Recepcional no encontrado');
    return curso;
};

const resolverCurso = async ({ Id_Curso, NRC }) => {
    if (Id_Curso) {
        const curso = await CursoER.findByPk(Id_Curso);
        if (!curso) throw new Error(`No se encontró ningún curso con el ID ${Id_Curso}`);
        return curso;
    }
    if (NRC) {
        const curso = await CursoER.findOne({ where: { NRC } });
        if (!curso) throw new Error(`No se encontró ningún curso con el NRC ${NRC}`);
        return curso;
    }
    throw new Error('Debe proporcionar el Id_Curso o el NRC');
};

const resolverIdCurso = async ({ Id_Curso, NRC }) => {
    const curso = await resolverCurso({ Id_Curso, NRC });
    return curso.Id_Curso;
};

const asignarProfesorACurso = async ({ Id_Curso, NRC, Numero_Personal, Id_Periodo }) => {
    const curso = await resolverCurso({ Id_Curso, NRC });
    const idCursoFinal = curso.Id_Curso;

    if (!Numero_Personal) throw new Error('El campo Numero_Personal es obligatorio');

    let idPeriodoFinal = Id_Periodo || curso.Id_Periodo;
    if (!idPeriodoFinal) {
        const periodoActual = await periodoService.obtenerPeriodoActual();
        if (!periodoActual) throw new Error('No se pudo determinar el periodo escolar actual');
        idPeriodoFinal = periodoActual.Id_Periodo;
    } else {
        idPeriodoFinal = await resolverPeriodoEscolar(idPeriodoFinal, false);
    }

    return await sequelize.transaction(async (t) => {
        return await sincronizarProfesorTitular({
            idCurso: idCursoFinal,
            numeroPersonal: Numero_Personal,
            idPeriodo: idPeriodoFinal,
            transaction: t
        });
    });
};

const removerProfesorDeCurso = async (idCurso, numeroPersonal) => {
    const curso = await CursoER.findByPk(idCurso);
    if (!curso) throw new Error('Curso de Experiencia Recepcional no encontrado');
    if (!numeroPersonal) throw new Error('El Numero_Personal es obligatorio');

    const eliminados = await AcademicoCursoER.destroy({
        where: {
            Id_Curso: idCurso,
            Numero_Personal: numeroPersonal
        }
    });

    if (eliminados === 0) {
        throw new Error(`El académico ${numeroPersonal} no se encuentra asignado a este curso`);
    }

    return { mensaje: `Profesor ${numeroPersonal} desvinculado del curso correctamente` };
};

const desvincularEstudianteDeCurso = async (idCurso, matricula) => {
    const curso = await CursoER.findByPk(idCurso);
    if (!curso) throw new Error('Curso de Experiencia Recepcional no encontrado');
    if (!matricula) throw new Error('La Matricula es obligatoria');

    const eliminados = await CursoEREstudiante.destroy({
        where: {
            Id_Curso: idCurso,
            Matricula: matricula
        }
    });

    if (eliminados === 0) {
        throw new Error(`El estudiante con matrícula ${matricula} no se encuentra inscrito en este curso`);
    }

    return { mensaje: `Estudiante ${matricula} desvinculado del curso correctamente` };
};

const eliminarCurso = async (idCurso) => {
    const curso = await CursoER.findByPk(idCurso);
    if (!curso) throw new Error('Curso de Experiencia Recepcional no encontrado');

    await sequelize.transaction(async (t) => {
        await AcademicoCursoER.destroy({
            where: { Id_Curso: idCurso },
            transaction: t
        });
        await CursoEREstudiante.destroy({
            where: { Id_Curso: idCurso },
            transaction: t
        });
        await curso.destroy({ transaction: t });
    });

    return { mensaje: `Curso de Experiencia Recepcional con ID ${idCurso} eliminado correctamente` };
};

const inscribirEstudianteACurso = async ({ Id_Curso, NRC, Matricula, Id_Periodo }) => {
    const curso = await resolverCurso({ Id_Curso, NRC });
    const idCursoFinal = curso.Id_Curso;

    if (!Matricula) throw new Error('El campo Matricula es obligatorio');
    const estudiante = await Estudiante.findByPk(Matricula);
    if (!estudiante) throw new Error('Estudiante no encontrado');

    if (curso.Id_Carrera && Number(estudiante.Id_Carrera) !== Number(curso.Id_Carrera)) {
        throw new Error('No se permite vincular estudiantes de una carrera distinta a la del grupo');
    }

    let idPeriodoFinal = Id_Periodo || curso.Id_Periodo;
    if (!idPeriodoFinal) {
        const periodoActual = await periodoService.obtenerPeriodoActual();
        if (!periodoActual) throw new Error('No se pudo determinar el periodo escolar actual');
        idPeriodoFinal = periodoActual.Id_Periodo;
    } else {
        idPeriodoFinal = await resolverPeriodoEscolar(idPeriodoFinal, false);
    }

    const inscripcionExistente = await CursoEREstudiante.findOne({
        where: {
            Id_Curso: idCursoFinal,
            Matricula,
            Id_Periodo: idPeriodoFinal
        }
    });

    if (inscripcionExistente) {
        throw new Error('El estudiante ya se encuentra inscrito en este curso en el periodo especificado');
    }

    return await CursoEREstudiante.create({
        Id_Curso: idCursoFinal,
        Matricula,
        Id_Periodo: idPeriodoFinal
    });
};

const inscribirEstudiantesLote = async ({ Id_Curso, NRC, Matriculas, Id_Periodo }) => {
    if (!Array.isArray(Matriculas) || Matriculas.length === 0) {
        throw new Error('Debe proporcionar un arreglo de matrículas no vacío');
    }

    const resultados = [];
    for (const matricula of Matriculas) {
        try {
            const inscripcion = await inscribirEstudianteACurso({
                Id_Curso,
                NRC,
                Matricula: matricula,
                Id_Periodo
            });
            resultados.push({ matricula, exito: true, inscripcion });
        } catch (error) {
            resultados.push({ matricula, exito: false, error: error.message });
        }
    }
    return resultados;
};

const obtenerGruposProfesor = async (Numero_Personal, soloPeriodoActual = false, Turno = null) => {
    if (!Numero_Personal) throw new Error('El Numero_Personal es obligatorio');

    const turnoFiltro = Turno ? normalizarTurno(Turno) : null;

    const condiciones = { Numero_Personal };
    if (soloPeriodoActual) {
        const periodoActual = await periodoService.obtenerPeriodoActual();
        if (periodoActual) {
            condiciones.Id_Periodo = periodoActual.Id_Periodo;
        }
    }

    const asignaciones = await AcademicoCursoER.findAll({
        where: condiciones,
        include: [
            {
                model: CursoER,
                attributes: ['Id_Curso', 'NRC', 'Nombre', 'Seccion', 'Id_Periodo', 'Id_Carrera'],
                include: [
                    { model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] },
                    { model: PeriodosEscolares, attributes: ['Id_Periodo', 'Nomenclatura', 'Fecha_inicio', 'Fecha_fin'] }
                ]
            },
            {
                model: PeriodosEscolares,
                attributes: ['Id_Periodo', 'Nomenclatura', 'Fecha_inicio', 'Fecha_fin']
            }
        ],
        order: [[PeriodosEscolares, 'Fecha_inicio', 'DESC'], [CursoER, 'Seccion', 'ASC']]
    });

    // Cargar todos los estudiantes inscritos en lote (evita consultas N+1)
    const mapaEstudiantesPorGrupo = await obtenerMapaEstudiantesEnLote(asignaciones, turnoFiltro);

    return asignaciones.map((asig) => {
        const clave = `${asig.Id_Curso}:${asig.Id_Periodo}`;
        return {
            idAsignacion: asig.Id_AcademicoCursoER,
            curso: asig.CursoER,
            periodo: asig.Periodos_Escolare || asig.PeriodosEscolare || asig.CursoER?.Periodos_Escolare || asig.CursoER?.PeriodosEscolare,
            filtroTurno: turnoFiltro || 'Todos',
            estudiantes: mapaEstudiantesPorGrupo.get(clave) || []
        };
    });
};

const obtenerMapaEstudiantesEnLote = async (asignaciones = [], turnoFiltro = null) => {
    const mapa = new Map();
    if (!asignaciones || asignaciones.length === 0) return mapa;

    const paresUnicos = [];
    const vistos = new Set();
    for (const asig of asignaciones) {
        const key = `${asig.Id_Curso}:${asig.Id_Periodo}`;
        if (!vistos.has(key)) {
            vistos.add(key);
            paresUnicos.push({ Id_Curso: asig.Id_Curso, Id_Periodo: asig.Id_Periodo });
        }
    }

    const inscritos = await CursoEREstudiante.findAll({
        where: { [Op.or]: paresUnicos },
        include: [
            {
                model: Estudiante,
                where: turnoFiltro ? { Turno: turnoFiltro } : undefined,
                required: !!turnoFiltro,
                attributes: ['Matricula', 'NombreCompleto', 'CorreoInstitucional', 'Turno', 'Id_Carrera'],
                include: [{ model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] }]
            }
        ]
    });

    for (const ins of inscritos) {
        const key = `${ins.Id_Curso}:${ins.Id_Periodo}`;
        if (!mapa.has(key)) mapa.set(key, []);
        if (ins.Estudiante) mapa.get(key).push(ins.Estudiante);
    }

    return mapa;
};

const obtenerEstudiantesGrupo = async (Id_Curso, Id_Periodo, Turno = null) => {
    const curso = await resolverCurso({ Id_Curso });
    const idCursoFinal = curso.Id_Curso;
    const turnoFiltro = Turno ? normalizarTurno(Turno) : null;

    let idPeriodoFinal = Id_Periodo || curso.Id_Periodo;
    if (!idPeriodoFinal) {
        const periodoActual = await periodoService.obtenerPeriodoActual();
        if (periodoActual) idPeriodoFinal = periodoActual.Id_Periodo;
    }

    const inscritos = await CursoEREstudiante.findAll({
        where: {
            Id_Curso: idCursoFinal,
            ...(idPeriodoFinal ? { Id_Periodo: idPeriodoFinal } : {})
        },
        include: [
            {
                model: Estudiante,
                where: turnoFiltro ? { Turno: turnoFiltro } : undefined,
                required: !!turnoFiltro,
                attributes: ['Matricula', 'NombreCompleto', 'CorreoInstitucional', 'Turno'],
                include: [{ model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] }]
            },
            {
                model: PeriodosEscolares,
                attributes: ['Id_Periodo', 'Nomenclatura']
            }
        ]
    });

    return inscritos;
};

/**
 * Valida si un alumno está inscrito en el grupo de ER del profesor en el periodo actual.
 * (Regla de negocio: para registrar, solo se puede con alumnos que estén en el grupo del periodo actual)
 */
const esEstudianteDeProfesorEnPeriodoActual = async (Numero_Personal, Matricula) => {
    const periodoActual = await periodoService.obtenerPeriodoActual();
    if (!periodoActual) {
        throw new Error('No se encontró un periodo escolar vigente en el sistema');
    }

    const cursosProfesor = await AcademicoCursoER.findAll({
        where: {
            Numero_Personal,
            Id_Periodo: periodoActual.Id_Periodo
        },
        attributes: ['Id_Curso']
    });

    if (!cursosProfesor || cursosProfesor.length === 0) {
        return {
            valido: false,
            razon: 'El profesor no cuenta con grupos de Experiencia Recepcional asignados en el periodo escolar vigente',
            periodoActual
        };
    }

    const listaIdCursos = cursosProfesor.map(c => c.Id_Curso);

    const inscripcion = await CursoEREstudiante.findOne({
        where: {
            Id_Curso: listaIdCursos,
            Matricula,
            Id_Periodo: periodoActual.Id_Periodo
        }
    });

    if (!inscripcion) {
        return {
            valido: false,
            razon: `El estudiante con matrícula ${Matricula} no se encuentra inscrito en el grupo de Experiencia Recepcional del profesor para el periodo escolar actual (${periodoActual.Nomenclatura})`,
            periodoActual
        };
    }

    return {
        valido: true,
        periodoActual,
        idCurso: inscripcion.Id_Curso
    };
};

/**
 * Obtiene todas las matrículas históricas asociadas a los grupos de un profesor (todos los periodos)
 */
const obtenerMatriculasEstudiantesDeProfesor = async (Numero_Personal) => {
    const cursosProfesor = await AcademicoCursoER.findAll({
        where: { Numero_Personal },
        attributes: ['Id_Curso', 'Id_Periodo']
    });

    if (!cursosProfesor || cursosProfesor.length === 0) {
        return [];
    }

    const condicionesOr = cursosProfesor.map(c => ({
        Id_Curso: c.Id_Curso,
        Id_Periodo: c.Id_Periodo
    }));

    const { Op } = require('sequelize');
    const inscripciones = await CursoEREstudiante.findAll({
        where: { [Op.or]: condicionesOr },
        attributes: ['Matricula']
    });

    return [...new Set(inscripciones.map(i => i.Matricula))];
};

/**
 * Obtiene todos los grupos de Experiencia Recepcional pertenecientes a una carrera específica,
 * incluyendo el profesor titular asignado, periodo escolar y estudiantes inscritos.
 */
const obtenerGruposPorCarrera = async (Id_Carrera, soloPeriodoActual = false, Turno = null) => {
    if (!Id_Carrera) throw new Error('El Id_Carrera es obligatorio');

    const turnoFiltro = Turno ? normalizarTurno(Turno) : null;

    const carrera = await Carrera.findByPk(Id_Carrera);
    if (!carrera) throw new Error(`Carrera con ID ${Id_Carrera} no encontrada`);

    const cursosCarrera = await CursoER.findAll({
        where: { Id_Carrera },
        include: [
            { model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] },
            { model: PeriodosEscolares, attributes: ['Id_Periodo', 'Nomenclatura', 'Fecha_inicio', 'Fecha_fin'] }
        ]
    });

    if (!cursosCarrera || cursosCarrera.length === 0) {
        return [];
    }

    const idsCursos = cursosCarrera.map(c => c.Id_Curso);

    const condicionesAsignacion = {
        Id_Curso: idsCursos
    };

    if (soloPeriodoActual) {
        const periodoActual = await periodoService.obtenerPeriodoActual();
        if (periodoActual) {
            condicionesAsignacion.Id_Periodo = periodoActual.Id_Periodo;
        }
    }

    const asignaciones = await AcademicoCursoER.findAll({
        where: condicionesAsignacion,
        include: [
            {
                model: CursoER,
                attributes: ['Id_Curso', 'NRC', 'Nombre', 'Seccion', 'Id_Periodo', 'Id_Carrera'],
                include: [
                    { model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] },
                    { model: PeriodosEscolares, attributes: ['Id_Periodo', 'Nomenclatura', 'Fecha_inicio', 'Fecha_fin'] }
                ]
            },
            {
                model: Academico,
                attributes: ['Numero_Personal', 'Nombre', 'ApellidoP', 'ApellidoM', 'CorreoInstitucional', 'Id_Titulo'],
                include: [{ model: TituloEstudio, attributes: ['Id_Titulo', 'NombreTitulo', 'Abreviatura'] }]
            },
            {
                model: PeriodosEscolares,
                attributes: ['Id_Periodo', 'Nomenclatura', 'Fecha_inicio', 'Fecha_fin']
            }
        ],
        order: [[PeriodosEscolares, 'Fecha_inicio', 'DESC'], [CursoER, 'Seccion', 'ASC'], [CursoER, 'NRC', 'ASC']]
    });

    const mapaEstudiantesPorGrupo = await obtenerMapaEstudiantesEnLote(asignaciones, turnoFiltro);

    return asignaciones.map((asig) => {
        const clave = `${asig.Id_Curso}:${asig.Id_Periodo}`;
        const estudiantes = mapaEstudiantesPorGrupo.get(clave) || [];
        return {
            idAsignacion: asig.Id_AcademicoCursoER,
            curso: asig.CursoER,
            carrera: asig.CursoER?.Carrera || carrera,
            profesor: asig.Academico,
            periodo: asig.Periodos_Escolare || asig.PeriodosEscolare || asig.CursoER?.Periodos_Escolare || asig.CursoER?.PeriodosEscolare,
            filtroTurno: turnoFiltro || 'Todos',
            totalEstudiantes: estudiantes.length,
            estudiantes
        };
    });
};

/**
 * Obtiene los grupos de la carrera asignada al Coordinador Académico o Director de Carrera
 * a partir de su Numero_Personal.
 */
const obtenerGruposCoordinador = async (Numero_Personal, soloPeriodoActual = false, Turno = null) => {
    if (!Numero_Personal) throw new Error('El Numero_Personal es obligatorio');

    const academico = await Academico.findByPk(Numero_Personal, {
        attributes: ['Numero_Personal', 'Nombre', 'ApellidoP', 'Id_Carrera']
    });

    if (!academico) throw new Error(`Académico con número de personal ${Numero_Personal} no encontrado`);
    if (!academico.Id_Carrera) {
        throw new Error(`El académico ${academico.Nombre} ${academico.ApellidoP} no tiene una carrera asignada`);
    }

    return await obtenerGruposPorCarrera(academico.Id_Carrera, soloPeriodoActual, Turno);
};

module.exports = {
    validarSeccion,
    resolverPeriodoEscolar,
    crearCurso,
    actualizarCurso,
    eliminarCurso,
    listarCursos,
    obtenerCursoPorId,
    asignarProfesorACurso,
    removerProfesorDeCurso,
    inscribirEstudianteACurso,
    inscribirEstudiantesLote,
    desvincularEstudianteDeCurso,
    obtenerGruposProfesor,
    obtenerEstudiantesGrupo,
    esEstudianteDeProfesorEnPeriodoActual,
    obtenerMatriculasEstudiantesDeProfesor,
    obtenerGruposPorCarrera,
    obtenerGruposCoordinador
};
