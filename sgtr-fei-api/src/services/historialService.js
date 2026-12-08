const { Op } = require('sequelize');
const TrabajoRecepcional = require('../models/TrabajoRecepcional');
const EstadoLista = require('../models/EstadoLista');
const Carrera = require('../models/Carrera');
const Lugar = require('../models/Lugar');
const EstudianteTrabajo = require('../models/EstudianteTrabajo');
const Estudiante = require('../models/Estudiante');
const ParticipantesTrabajo = require('../models/ParticipantesTrabajo');
const Academico = require('../models/Academico');
const CursoER = require('../models/CursoER');
const CursoEREstudiante = require('../models/CursoEREstudiante');
const AcademicoCursoER = require('../models/AcademicoCursoER');
const RolDeParticipacion = require('../models/Rol_de_participacion');
const Documento = require('../models/Documento');
const EstudianteDocumento = require('../models/EstudianteDocumento');
const ParticipantesExternosTrabajo = require('../models/ParticipantesExternosTrabajo');
const ParticipanteExterno = require('../models/ParticipanteExterno');
const EstadoTrabajoRecepcional = require('../models/EstadoTrabajoRecepcional');
const TituloEstudio = require('../models/TituloEstudio');
const PeriodosEscolares = require('../models/Periodos_Escolares');
const Notificacion = require('../models/Notificacion');
const periodoService = require('./periodoService');
const notificacionService = require('./notificacionService');
const { ROLES } = require('../utils/roles');
const { AppError } = require('../utils/errorHandler');

const MODALIDADES_BASE = [
    'Monografía',
    'Práctico Técnico',
    'Reporte Técnico',
    'Tesis',
    'Tesina'
];

const ROLES_SIN_RESTRICCION = new Set([
    ROLES.ADMIN,
    ROLES.DIRECTOR_FACULTAD,
    ROLES.SECRETARIA_ACADEMICA,
    ROLES.SECRETARIA_GRUPO
]);

const normalizarTextoBusqueda = (valor) => {
    if (valor === undefined || valor === null) return '';
    return String(valor)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
};

const parsearListaEnteros = (valor) => {
    if (valor === undefined || valor === null || valor === '') return [];
    const crudos = Array.isArray(valor) ? valor : String(valor).split(',');
    const resultado = [];
    for (const item of crudos) {
        const limpio = String(item).trim();
        if (!limpio) continue;
        const num = Number(limpio);
        if (Number.isInteger(num) && num > 0) {
            resultado.push(num);
        }
    }
    return [...new Set(resultado)];
};

const parsearListaTextos = (valor) => {
    if (valor === undefined || valor === null || valor === '') return [];
    const crudos = Array.isArray(valor) ? valor : String(valor).split(',');
    return [...new Set(crudos.map((item) => String(item).trim()).filter(Boolean))];
};

const normalizarEstado = (estadoNombre) => {
    const raw = String(estadoNombre || '').trim();
    if (raw === 'En recepción' || raw === 'Registrado') return 'En recepción';
    if (raw === 'Pendiente de validación') return 'Pendiente de validación';
    if (raw === 'Validado' || raw === 'Aprobado' || raw === 'Generado') return 'Validado';
    if (raw === 'Finalizado') return 'Finalizado';
    return 'Borrador';
};

const resolverContextoRol = async (usuario) => {
    const rol = usuario?.rolNormalizado || ROLES.PROFESOR;
    const numeroPersonal = usuario?.numeroPersonal ? String(usuario.numeroPersonal).trim() : null;
    const periodoActual = await periodoService.obtenerPeriodoActual();

    if (ROLES_SIN_RESTRICCION.has(rol)) {
        return {
            rol,
            numeroPersonal,
            alcanceTipo: 'SIN_RESTRICCION',
            idCarrera: null,
            puedeVerBorradores: true,
            soloGruposPropios: false,
            periodoActual
        };
    }

    if (rol === ROLES.COORDINADOR_ACADEMICO || rol === ROLES.JEFE_CARRERA) {
        let idCarrera = usuario?.idCarrera ? Number(usuario.idCarrera) : null;

        if (!idCarrera && numeroPersonal) {
            const academico = await Academico.findByPk(numeroPersonal, {
                attributes: ['Id_Carrera']
            });
            if (academico?.Id_Carrera) {
                idCarrera = Number(academico.Id_Carrera);
            }
        }

        if (!idCarrera && numeroPersonal) {
            const asigConCurso = await AcademicoCursoER.findOne({
                where: { Numero_Personal: numeroPersonal },
                include: [{ model: CursoER, attributes: ['Id_Carrera'] }]
            });
            if (asigConCurso?.CursoER?.Id_Carrera) {
                idCarrera = Number(asigConCurso.CursoER.Id_Carrera);
            }
        }

        return {
            rol,
            numeroPersonal,
            alcanceTipo: 'CARRERA_GRUPOS',
            idCarrera: idCarrera || null,
            puedeVerBorradores: true,
            soloGruposPropios: false,
            periodoActual
        };
    }

    return {
        rol: ROLES.PROFESOR,
        numeroPersonal,
        alcanceTipo: 'PROFESOR',
        idCarrera: usuario?.idCarrera ? Number(usuario.idCarrera) : null,
        puedeVerBorradores: true,
        soloGruposPropios: true,
        periodoActual
    };
};

const cargarDatosBase = async () => {
    await periodoService.asegurarEsquema();
    const [
        trabajosRaw,
        cursosRaw,
        asignacionesProfRaw,
        inscripcionesEstRaw,
        periodosRaw,
        carrerasRaw,
        academicosRaw,
        rolesParticipacionRaw,
        estadosRaw
    ] = await Promise.all([
        TrabajoRecepcional.findAll({
            include: [
                { model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] },
                { model: Lugar, attributes: ['Id_Lugar', 'Nombre', 'Edificio'] },
                { model: EstadoLista, attributes: ['Id_Estado', 'EstadoNombre'] },
                {
                    model: EstudianteTrabajo,
                    include: [
                        {
                            model: Estudiante,
                            attributes: ['Matricula', 'NombreCompleto', 'CorreoInstitucional', 'CorreoAlterno', 'Turno', 'Id_Carrera']
                        }
                    ]
                },
                {
                    model: ParticipantesTrabajo,
                    include: [
                        {
                            model: Academico,
                            attributes: ['Numero_Personal', 'Nombre', 'ApellidoP', 'ApellidoM', 'CorreoInstitucional', 'Id_Titulo', 'Id_Carrera'],
                            include: [
                                {
                                    model: TituloEstudio,
                                    attributes: ['Id_Titulo', 'NombreTitulo', 'Abreviatura']
                                }
                            ]
                        },
                        {
                            model: RolDeParticipacion,
                            attributes: ['Id_rol', 'NombreRol']
                        }
                    ]
                },
                {
                    model: ParticipantesExternosTrabajo,
                    include: [
                        {
                            model: ParticipanteExterno,
                            attributes: ['Id_ParticipanteExt', 'Nombre', 'ApellidoP', 'ApellidoM', 'CorreoElectronico', 'Institucion']
                        },
                        {
                            model: RolDeParticipacion,
                            attributes: ['Id_rol', 'NombreRol']
                        }
                    ]
                },
                {
                    model: EstadoTrabajoRecepcional,
                    include: [
                        {
                            model: EstadoLista,
                            attributes: ['Id_Estado', 'EstadoNombre']
                        }
                    ]
                }
            ],
            order: [['Id_TrabajoR', 'DESC']]
        }),
        CursoER.findAll({
            include: [
                { model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] },
                { model: PeriodosEscolares, attributes: ['Id_Periodo', 'Nomenclatura', 'Fecha_inicio', 'Fecha_fin'] }
            ],
            order: [['Id_Periodo', 'DESC'], ['Id_Carrera', 'ASC'], ['Seccion', 'ASC'], ['NRC', 'ASC']]
        }),
        AcademicoCursoER.findAll({
            attributes: ['Id_AcademicoCursoER', 'Id_Curso', 'Numero_Personal', 'Id_Periodo']
        }),
        CursoEREstudiante.findAll({
            attributes: ['Id_Curso', 'Matricula', 'Id_Periodo']
        }),
        PeriodosEscolares.findAll({
            order: [['Fecha_inicio', 'DESC']]
        }),
        Carrera.findAll({
            order: [['Id_Carrera', 'ASC']]
        }),
        Academico.findAll({
            attributes: ['Numero_Personal', 'Nombre', 'ApellidoP', 'ApellidoM', 'CorreoInstitucional', 'Id_Carrera', 'Id_Rol', 'Id_Titulo'],
            include: [{ model: TituloEstudio, attributes: ['Id_Titulo', 'NombreTitulo', 'Abreviatura'] }],
            order: [['ApellidoP', 'ASC'], ['ApellidoM', 'ASC'], ['Nombre', 'ASC']]
        }),
        RolDeParticipacion.findAll({
            order: [['Id_rol', 'ASC']]
        }),
        EstadoLista.findAll({
            order: [['Id_Estado', 'ASC']]
        })
    ]);

    const mapaPeriodos = new Map(periodosRaw.map((p) => [Number(p.Id_Periodo), p]));
    const mapaCursos = new Map(cursosRaw.map((c) => [Number(c.Id_Curso), c]));

    const profesoresPorCursoPeriodo = new Map();
    const cursosIdsPorProfesor = new Map();
    const paresCursoPeriodoPorProfesor = new Map();

    for (const asig of asignacionesProfRaw) {
        const idCurso = Number(asig.Id_Curso);
        const idPeriodo = Number(asig.Id_Periodo);
        const numProf = String(asig.Numero_Personal || '').trim();
        if (!numProf) continue;

        const keyCP = `${idCurso}:${idPeriodo}`;
        if (!profesoresPorCursoPeriodo.has(keyCP)) {
            profesoresPorCursoPeriodo.set(keyCP, new Set());
        }
        profesoresPorCursoPeriodo.get(keyCP).add(numProf);

        if (!cursosIdsPorProfesor.has(numProf)) {
            cursosIdsPorProfesor.set(numProf, new Set());
        }
        cursosIdsPorProfesor.get(numProf).add(idCurso);

        if (!paresCursoPeriodoPorProfesor.has(numProf)) {
            paresCursoPeriodoPorProfesor.set(numProf, new Set());
        }
        paresCursoPeriodoPorProfesor.get(numProf).add(keyCP);
    }

    const matriculaToInscripciones = new Map();
    for (const ins of inscripcionesEstRaw) {
        const mat = String(ins.Matricula || '').trim().toUpperCase();
        if (!mat) continue;
        const idCurso = Number(ins.Id_Curso);
        const cursoModel = mapaCursos.get(idCurso);
        const idPeriodo = Number(ins.Id_Periodo || cursoModel?.Id_Periodo || 0) || null;
        const periodoModel = idPeriodo ? mapaPeriodos.get(idPeriodo) : null;
        const keyCP = `${idCurso}:${idPeriodo}`;
        const titularesSet = profesoresPorCursoPeriodo.get(keyCP) || new Set();

        const item = {
            Id_Curso: idCurso,
            NRC: cursoModel?.NRC || String(idCurso),
            Nombre: cursoModel?.Nombre || 'Experiencia Recepcional',
            Seccion: cursoModel?.Seccion || 1,
            Id_Periodo: idPeriodo,
            PeriodoNomenclatura: periodoModel?.Nomenclatura || null,
            Fecha_inicio_periodo: periodoModel?.Fecha_inicio || null,
            Fecha_fin_periodo: periodoModel?.Fecha_fin || null,
            Id_Carrera: cursoModel?.Id_Carrera ? Number(cursoModel.Id_Carrera) : null,
            NombreCarrera: cursoModel?.Carrera?.NombreCarrera || null,
            profesoresTitulares: [...titularesSet]
        };

        if (!matriculaToInscripciones.has(mat)) {
            matriculaToInscripciones.set(mat, []);
        }
        matriculaToInscripciones.get(mat).push(item);
    }

    return {
        trabajosRaw,
        cursosRaw,
        asignacionesProfRaw,
        periodosRaw,
        carrerasRaw,
        academicosRaw,
        rolesParticipacionRaw,
        estadosRaw,
        mapaPeriodos,
        profesoresPorCursoPeriodo,
        cursosIdsPorProfesor,
        paresCursoPeriodoPorProfesor,
        matriculaToInscripciones
    };
};

const obtenerFechaReferenciaIso = (trabajoJson) => {
    if (trabajoJson.Fecha_defensa) {
        return new Date(trabajoJson.Fecha_defensa).toISOString();
    }
    if (trabajoJson.Fecha_Cambio_Estado) {
        return new Date(trabajoJson.Fecha_Cambio_Estado).toISOString();
    }
    const historial = trabajoJson.Estado_TrabajoRecepcionals || trabajoJson.EstadoTrabajoRecepcionals || [];
    if (historial.length > 0 && historial[0].Fecha) {
        return new Date(historial[0].Fecha).toISOString();
    }
    return null;
};

const construirContextoTrabajo = (trabajoModel, base) => {
    const json = trabajoModel.toJSON();
    const estadoRaw = json.EstadoLista?.EstadoNombre || json.EstadoListum?.EstadoNombre || 'Borrador';
    const estadoNombre = normalizarEstado(estadoRaw);

    const estudiantesAsignados = json.EstudianteTrabajos || json.estudiantes || [];
    const participantesInternos = json.ParticipantesTrabajos || json.academicos || [];
    const participantesExternos = json.ParticipantesExternosTrabajos || json.participantesExternos || [];
    const historialEstados = json.EstadoTrabajoRecepcionals || json.Estado_TrabajoRecepcionals || [];

    const matriculas = estudiantesAsignados
        .map((e) => String(e.Estudiante?.Matricula || e.Matricula || '').trim().toUpperCase())
        .filter(Boolean);

    const cursosMap = new Map();
    const paresCursoPeriodoTrabajo = new Set();
    const periodosIdsSet = new Set();

    for (const mat of matriculas) {
        const inscs = base.matriculaToInscripciones.get(mat) || [];
        for (const info of inscs) {
            paresCursoPeriodoTrabajo.add(`${info.Id_Curso}:${info.Id_Periodo}`);
            if (info.Id_Periodo) periodosIdsSet.add(Number(info.Id_Periodo));
            if (!cursosMap.has(info.Id_Curso)) {
                cursosMap.set(info.Id_Curso, info);
            }
        }
    }

    const fechaReferenciaIso = obtenerFechaReferenciaIso(json);
    const fechaSoloDia = fechaReferenciaIso ? fechaReferenciaIso.split('T')[0] : null;

    if (fechaSoloDia) {
        for (const p of base.periodosRaw) {
            if (fechaSoloDia >= p.Fecha_inicio && fechaSoloDia <= p.Fecha_fin) {
                periodosIdsSet.add(Number(p.Id_Periodo));
            }
        }
    }

    const aniosAsociados = new Set();
    if (fechaSoloDia) {
        const anioFecha = Number(fechaSoloDia.slice(0, 4));
        if (!Number.isNaN(anioFecha)) {
            aniosAsociados.add(anioFecha);
        }
    } else {
        for (const idPer of periodosIdsSet) {
            const per = base.mapaPeriodos.get(idPer);
            if (per?.Fecha_inicio) aniosAsociados.add(Number(String(per.Fecha_inicio).slice(0, 4)));
            if (per?.Fecha_fin) aniosAsociados.add(Number(String(per.Fecha_fin).slice(0, 4)));
        }
    }

    const numerosPersonalComite = new Set();
    for (const p of participantesInternos) {
        const num = String(p.Academico?.Numero_Personal ?? p.Numero_Personal ?? '').trim();
        if (num) numerosPersonalComite.add(num);
    }

    return {
        model: trabajoModel,
        json,
        estadoNombre,
        estudiantesAsignados,
        participantesInternos,
        participantesExternos,
        historialEstados,
        cursosVinculados: [...cursosMap.values()],
        paresCursoPeriodoTrabajo,
        periodosIds: [...periodosIdsSet],
        fechaReferenciaIso,
        fechaSoloDia,
        aniosAsociados,
        numerosPersonalComite
    };
};

const resolverCursosPermitidosPorRol = (contextoRol, base) => {
    if (contextoRol.alcanceTipo === 'SIN_RESTRICCION') {
        return {
            sinRestriccion: true,
            cursosPermitidosModels: base.cursosRaw,
            cursosIdsPermitidos: new Set(base.cursosRaw.map((c) => Number(c.Id_Curso))),
            paresPermitidos: null
        };
    }

    if (contextoRol.alcanceTipo === 'CARRERA_GRUPOS') {
        if (!contextoRol.idCarrera) {
            return {
                sinRestriccion: false,
                cursosPermitidosModels: [],
                cursosIdsPermitidos: new Set(),
                paresPermitidos: null
            };
        }
        const cursosCarrera = base.cursosRaw.filter(
            (c) => Number(c.Id_Carrera) === Number(contextoRol.idCarrera)
        );
        return {
            sinRestriccion: false,
            cursosPermitidosModels: cursosCarrera,
            cursosIdsPermitidos: new Set(cursosCarrera.map((c) => Number(c.Id_Curso))),
            paresPermitidos: null
        };
    }

    const numProf = contextoRol.numeroPersonal || '';
    const misCursosIds = base.cursosIdsPorProfesor.get(numProf) || new Set();
    const misPares = base.paresCursoPeriodoPorProfesor.get(numProf) || new Set();
    const cursosProf = base.cursosRaw.filter((c) => misCursosIds.has(Number(c.Id_Curso)));

    return {
        sinRestriccion: false,
        esProfesor: true,
        numeroPersonalProfesor: numProf,
        cursosPermitidosModels: cursosProf,
        cursosIdsPermitidos: misCursosIds,
        paresPermitidos: misPares
    };
};

const trabajoPerteneceAGruposPermitidos = (ctxTrabajo, alcanceGrupos) => {
    if (alcanceGrupos.sinRestriccion) {
        return true;
    }

    if (alcanceGrupos.esProfesor) {
        if (
            alcanceGrupos.numeroPersonalProfesor &&
            ctxTrabajo.numerosPersonalComite.has(alcanceGrupos.numeroPersonalProfesor)
        ) {
            return true;
        }
        if (alcanceGrupos.paresPermitidos && alcanceGrupos.paresPermitidos.size > 0) {
            for (const par of ctxTrabajo.paresCursoPeriodoTrabajo) {
                if (alcanceGrupos.paresPermitidos.has(par)) {
                    return true;
                }
            }
        }
        return false;
    }

    if (alcanceGrupos.cursosIdsPermitidos.size === 0) {
        return false;
    }

    if (alcanceGrupos.paresPermitidos !== null) {
        for (const par of ctxTrabajo.paresCursoPeriodoTrabajo) {
            if (alcanceGrupos.paresPermitidos.has(par)) {
                return true;
            }
        }
        return false;
    }

    return ctxTrabajo.cursosVinculados.some((c) =>
        alcanceGrupos.cursosIdsPermitidos.has(Number(c.Id_Curso))
    );
};

const formatearCursoOpcion = (cursoModel, base) => {
    const json = cursoModel.toJSON ? cursoModel.toJSON() : cursoModel;
    const periodo =
        json.Periodos_Escolare ||
        json.PeriodosEscolare ||
        (json.Id_Periodo ? base.mapaPeriodos.get(Number(json.Id_Periodo)) : null);
    const idPeriodo = json.Id_Periodo
        ? Number(json.Id_Periodo)
        : (periodo?.Id_Periodo ? Number(periodo.Id_Periodo) : null);
    const titularesSet = idPeriodo
        ? (base.profesoresPorCursoPeriodo.get(`${json.Id_Curso}:${idPeriodo}`) || new Set())
        : new Set();

    return {
        Id_Curso: Number(json.Id_Curso),
        NRC: String(json.NRC),
        Nombre: json.Nombre || 'Experiencia Recepcional',
        Seccion: Number(json.Seccion || 1),
        Id_Periodo: idPeriodo,
        PeriodoNomenclatura: periodo?.Nomenclatura || null,
        Id_Carrera: json.Id_Carrera ? Number(json.Id_Carrera) : null,
        NombreCarrera: json.Carrera?.NombreCarrera || null,
        profesoresTitulares: [...titularesSet]
    };
};

const formatearAcademicoOpcion = (acModel) => {
    const json = acModel.toJSON ? acModel.toJSON() : acModel;
    const tituloObj = json.TituloEstudio || json.Titulo_Estudio || null;
    const abrev = tituloObj?.Abreviatura ? `${tituloObj.Abreviatura} ` : '';
    const nombreSimple = `${json.Nombre || ''} ${json.ApellidoP || ''} ${json.ApellidoM || ''}`
        .replace(/\s+/g, ' ')
        .trim();
    return {
        Numero_Personal: String(json.Numero_Personal).trim(),
        Nombre: json.Nombre,
        ApellidoP: json.ApellidoP,
        ApellidoM: json.ApellidoM || '',
        NombreCompleto: `${abrev}${nombreSimple}`.trim(),
        CorreoInstitucional: json.CorreoInstitucional || null,
        Id_Carrera: json.Id_Carrera ? Number(json.Id_Carrera) : null,
        Id_Rol: json.Id_Rol ? Number(json.Id_Rol) : null
    };
};

const obtenerOpcionesFiltrosHistorial = async (usuario) => {
    const [contextoRol, base] = await Promise.all([
        resolverContextoRol(usuario),
        cargarDatosBase()
    ]);

    const alcanceGrupos = resolverCursosPermitidosPorRol(contextoRol, base);

    const trabajosPermitidos = base.trabajosRaw
        .map((t) => construirContextoTrabajo(t, base))
        .filter((ctx) => trabajoPerteneceAGruposPermitidos(ctx, alcanceGrupos));

    const gruposOpciones = alcanceGrupos.cursosPermitidosModels.map((c) =>
        formatearCursoOpcion(c, base)
    );

    let carrerasOpciones = [];
    if (alcanceGrupos.sinRestriccion) {
        carrerasOpciones = base.carrerasRaw.map((c) => ({
            Id_Carrera: Number(c.Id_Carrera),
            NombreCarrera: c.NombreCarrera
        }));
    } else if (contextoRol.alcanceTipo === 'CARRERA_GRUPOS') {
        carrerasOpciones = base.carrerasRaw
            .filter((c) => Number(c.Id_Carrera) === Number(contextoRol.idCarrera))
            .map((c) => ({
                Id_Carrera: Number(c.Id_Carrera),
                NombreCarrera: c.NombreCarrera
            }));
    } else {
        const carrerasPermitidasIds = new Set();
        gruposOpciones.forEach((g) => {
            if (g.Id_Carrera) carrerasPermitidasIds.add(Number(g.Id_Carrera));
        });
        trabajosPermitidos.forEach((t) => {
            if (t.json.Id_Carrera) carrerasPermitidasIds.add(Number(t.json.Id_Carrera));
        });
        carrerasOpciones = base.carrerasRaw
            .filter((c) => carrerasPermitidasIds.has(Number(c.Id_Carrera)))
            .map((c) => ({
                Id_Carrera: Number(c.Id_Carrera),
                NombreCarrera: c.NombreCarrera
            }));
    }

    const numsParticipantesEnTrabajos = new Set();
    trabajosPermitidos.forEach((t) => {
        t.numerosPersonalComite.forEach((np) => numsParticipantesEnTrabajos.add(np));
    });

    let profesoresOpciones = [];
    if (contextoRol.alcanceTipo === 'PROFESOR') {
        profesoresOpciones = [];
    } else if (alcanceGrupos.sinRestriccion) {
        profesoresOpciones = base.academicosRaw
            .filter(
                (ac) =>
                    Number(ac.Id_Rol) !== 5 ||
                    numsParticipantesEnTrabajos.has(String(ac.Numero_Personal).trim())
            )
            .map(formatearAcademicoOpcion);
    } else {
        profesoresOpciones = base.academicosRaw
            .filter((ac) => numsParticipantesEnTrabajos.has(String(ac.Numero_Personal).trim()))
            .map(formatearAcademicoOpcion);
    }

    const modalidadesSet = new Set(MODALIDADES_BASE);
    trabajosPermitidos.forEach((t) => {
        if (t.json.Modalidad) {
            modalidadesSet.add(String(t.json.Modalidad).trim());
        }
    });

    const idPeriodoActual = contextoRol.periodoActual
        ? Number(contextoRol.periodoActual.Id_Periodo)
        : null;
    const periodosOpciones = base.periodosRaw.map((p) => ({
        Id_Periodo: Number(p.Id_Periodo),
        Nomenclatura: p.Nomenclatura,
        Fecha_inicio: p.Fecha_inicio,
        Fecha_fin: p.Fecha_fin,
        esActual: idPeriodoActual !== null && Number(p.Id_Periodo) === idPeriodoActual
    }));

    const carreraRestringidaObj =
        contextoRol.alcanceTipo === 'CARRERA_GRUPOS' && contextoRol.idCarrera
            ? base.carrerasRaw.find((c) => Number(c.Id_Carrera) === Number(contextoRol.idCarrera)) || null
            : null;

    return {
        alcanceRol: {
            rol: contextoRol.rol,
            alcanceTipo: contextoRol.alcanceTipo,
            idCarreraRestringida:
                contextoRol.alcanceTipo === 'CARRERA_GRUPOS' ? contextoRol.idCarrera : null,
            nombreCarreraRestringida: carreraRestringidaObj
                ? carreraRestringidaObj.NombreCarrera
                : null,
            soloGruposPropios: contextoRol.soloGruposPropios,
            puedeVerBorradores: contextoRol.puedeVerBorradores
        },
        periodoActual: contextoRol.periodoActual
            ? {
                Id_Periodo: Number(contextoRol.periodoActual.Id_Periodo),
                Nomenclatura: contextoRol.periodoActual.Nomenclatura,
                Fecha_inicio: contextoRol.periodoActual.Fecha_inicio,
                Fecha_fin: contextoRol.periodoActual.Fecha_fin
            }
            : null,
        periodos: periodosOpciones,
        carreras: carrerasOpciones,
        grupos: gruposOpciones,
        profesores: profesoresOpciones,
        rolesParticipacion: base.rolesParticipacionRaw.map((r) => ({
            Id_rol: Number(r.Id_rol),
            NombreRol: r.NombreRol
        })),
        modalidades: [...modalidadesSet],
        estados: base.estadosRaw.map((e) => ({
            Id_Estado: Number(e.Id_Estado),
            EstadoNombre: e.EstadoNombre
        }))
    };
};

const validarParametrosRangoAnios = (anioInicioRaw, anioFinRaw) => {
    let anioInicio = null;
    let anioFin = null;

    if (anioInicioRaw !== undefined && anioInicioRaw !== null && String(anioInicioRaw).trim() !== '') {
        const parsed = Number(String(anioInicioRaw).trim());
        if (!Number.isInteger(parsed) || parsed < 1950 || parsed > 2100) {
            throw new AppError('El año de inicio debe ser un año válido de cuatro dígitos (AAAA).', 400);
        }
        anioInicio = parsed;
    }

    if (anioFinRaw !== undefined && anioFinRaw !== null && String(anioFinRaw).trim() !== '') {
        const parsed = Number(String(anioFinRaw).trim());
        if (!Number.isInteger(parsed) || parsed < 1950 || parsed > 2100) {
            throw new AppError('El año de fin debe ser un año válido de cuatro dígitos (AAAA).', 400);
        }
        anioFin = parsed;
    }

    if (anioInicio !== null && anioFin !== null && anioInicio > anioFin) {
        throw new AppError('El año de inicio no puede ser mayor que el año de fin.', 400);
    }

    return { anioInicio, anioFin };
};

const coincideConBusquedaTexto = (ctxTrabajo, terminoNormalizado, incluirProfesores = true) => {
    if (!terminoNormalizado) return true;
    const { json, estudiantesAsignados, participantesInternos, participantesExternos, cursosVinculados } = ctxTrabajo;

    const camposDirectos = [
        json.Titulo,
        json.Modalidad,
        json.Resultado,
        json.Carrera?.NombreCarrera,
        json.Lugar?.Nombre,
        ctxTrabajo.estadoNombre
    ];

    if (json.Folio !== null && json.Folio !== undefined) {
        const folioPadded = String(json.Folio).padStart(3, '0');
        camposDirectos.push(
            String(json.Folio),
            folioPadded,
            `folio ${json.Folio}`,
            `folio ${folioPadded}`
        );
    }
    if (json.Tomo !== null && json.Tomo !== undefined) {
        camposDirectos.push(String(json.Tomo), `tomo ${json.Tomo}`);
    }
    if (json.Tomo && json.Folio) {
        camposDirectos.push(`tomo ${json.Tomo} - folio ${json.Folio}`);
    }

    for (const campo of camposDirectos) {
        if (normalizarTextoBusqueda(campo).includes(terminoNormalizado)) {
            return true;
        }
    }

    for (const e of estudiantesAsignados) {
        const est = e.Estudiante || e;
        if (
            normalizarTextoBusqueda(est.NombreCompleto).includes(terminoNormalizado) ||
            normalizarTextoBusqueda(est.Matricula).includes(terminoNormalizado)
        ) {
            return true;
        }
    }

    if (incluirProfesores) {
        for (const p of participantesInternos) {
            const ac = p.Academico || p;
            const nombreCompleto = `${ac.Nombre || ''} ${ac.ApellidoP || ''} ${ac.ApellidoM || ''}`;
            const rol = p.RolDeParticipacion?.NombreRol || p.Rol_de_participacion?.NombreRol || '';
            if (
                normalizarTextoBusqueda(nombreCompleto).includes(terminoNormalizado) ||
                normalizarTextoBusqueda(ac.Numero_Personal || p.Numero_Personal).includes(terminoNormalizado) ||
                normalizarTextoBusqueda(rol).includes(terminoNormalizado)
            ) {
                return true;
            }
        }

        for (const pe of participantesExternos) {
            const ext = pe.ParticipanteExterno || pe;
            const nombreExt = `${ext.Nombre || ''} ${ext.ApellidoP || ''} ${ext.ApellidoM || ''}`;
            const rol = pe.RolDeParticipacion?.NombreRol || pe.Rol_de_participacion?.NombreRol || '';
            if (
                normalizarTextoBusqueda(nombreExt).includes(terminoNormalizado) ||
                normalizarTextoBusqueda(ext.Institucion).includes(terminoNormalizado) ||
                normalizarTextoBusqueda(rol).includes(terminoNormalizado)
            ) {
                return true;
            }
        }
    }

    for (const c of cursosVinculados) {
        if (
            normalizarTextoBusqueda(c.NRC).includes(terminoNormalizado) ||
            normalizarTextoBusqueda(`nrc ${c.NRC}`).includes(terminoNormalizado) ||
            normalizarTextoBusqueda(c.PeriodoNomenclatura).includes(terminoNormalizado)
        ) {
            return true;
        }
    }

    return false;
};

const enriquecerTrabajosFiltrados = async (listaCtx, usuario) => {
    if (listaCtx.length === 0) return [];

    const idsEnRecepcion = listaCtx
        .filter((c) => c.estadoNombre === 'En recepción')
        .map((c) => Number(c.json.Id_TrabajoR));

    const idsConPosibleMensaje = listaCtx
        .filter((c) => notificacionService.puedeVerMensajeRechazo(c.estadoNombre, usuario))
        .map((c) => Number(c.json.Id_TrabajoR));

    const [totalDocumentosCatalogo, entregasEnRecepcion, notificaciones] = await Promise.all([
        idsEnRecepcion.length > 0 ? Documento.count() : Promise.resolve(0),
        idsEnRecepcion.length > 0
            ? EstudianteDocumento.findAll({
                where: {
                    Id_TrabajoR: { [Op.in]: idsEnRecepcion },
                    Entregado: true
                },
                attributes: ['Id_TrabajoR', 'Matricula', 'Id_Documento'],
                raw: true
            })
            : Promise.resolve([]),
        idsConPosibleMensaje.length > 0
            ? Notificacion.findAll({
                where: { Id_TrabajoER: { [Op.in]: idsConPosibleMensaje } },
                order: [['Fecha', 'DESC'], ['IdMensaje', 'DESC']],
                raw: true
            })
            : Promise.resolve([])
    ]);

    const entregasPorTrabajoEst = new Map();
    for (const ent of entregasEnRecepcion) {
        const key = `${ent.Id_TrabajoR}:${String(ent.Matricula).trim().toUpperCase()}`;
        if (!entregasPorTrabajoEst.has(key)) {
            entregasPorTrabajoEst.set(key, new Set());
        }
        entregasPorTrabajoEst.get(key).add(Number(ent.Id_Documento));
    }

    const ultimoMensajePorTrabajo = new Map();
    for (const notif of notificaciones) {
        const idT = Number(notif.Id_TrabajoER);
        if (!ultimoMensajePorTrabajo.has(idT)) {
            ultimoMensajePorTrabajo.set(idT, notif);
        }
    }

    return listaCtx.map((ctx) => {
        const idT = Number(ctx.json.Id_TrabajoR);
        let checklistCompleto = false;

        if (
            ctx.estadoNombre === 'Pendiente de validación' ||
            ctx.estadoNombre === 'Validado' ||
            ctx.estadoNombre === 'Finalizado'
        ) {
            checklistCompleto = true;
        } else if (ctx.estadoNombre === 'En recepción' && totalDocumentosCatalogo > 0) {
            const mats = ctx.estudiantesAsignados
                .map((e) => String(e.Estudiante?.Matricula || e.Matricula || '').trim().toUpperCase())
                .filter(Boolean);
            checklistCompleto =
                mats.length > 0 &&
                mats.every((m) => (entregasPorTrabajoEst.get(`${idT}:${m}`)?.size || 0) >= totalDocumentosCatalogo);
        }

        let mensajeRechazo = ultimoMensajePorTrabajo.get(idT) || null;
        let registradoPorNumeroPersonal = null;
        if (ctx.historialEstados.length > 0) {
            const ordenadosAsc = [...ctx.historialEstados].sort(
                (a, b) => new Date(a.Fecha || 0).getTime() - new Date(b.Fecha || 0).getTime()
            );
            const creador = ordenadosAsc.find((h) => {
                const np = String(h.Numero_Personal || '').trim().toUpperCase();
                return np !== '' && !np.startsWith('SEC') && !np.startsWith('S');
            });
            if (creador?.Numero_Personal) {
                registradoPorNumeroPersonal = String(creador.Numero_Personal).trim();
            }
        }

        if (mensajeRechazo) {
            mensajeRechazo = {
                ...mensajeRechazo,
                origenRechazo: ctx.estadoNombre === 'En recepción' ? 'secretaria_facultad' : 'secretaria_grupo',
                registradoPorNumeroPersonal
            };
        }

        return {
            ...ctx.json,
            EstadoListum: ctx.json.EstadoLista || ctx.json.EstadoListum,
            Estado_TrabajoRecepcionals: ctx.historialEstados,
            academicos: ctx.participantesInternos,
            estudiantes: ctx.estudiantesAsignados,
            participantesExternos: ctx.participantesExternos,
            cursosVinculados: ctx.cursosVinculados,
            periodosIds: ctx.periodosIds,
            checklistCompleto,
            registradoPorNumeroPersonal,
            mensajeRechazo
        };
    });
};

const consultarHistorialTrabajos = async (query = {}, usuario = null, paginacion = null) => {
    const { anioInicio, anioFin } = validarParametrosRangoAnios(query.anioInicio, query.anioFin);

    let rangoMeses = null;
    if (query.rangoMeses !== undefined && query.rangoMeses !== null && String(query.rangoMeses).trim() !== '') {
        const parsedMeses = Number(query.rangoMeses);
        if (![6, 12, 24].includes(parsedMeses)) {
            throw new AppError('El parámetro rangoMeses solo admite los valores 6, 12 o 24.', 400);
        }
        rangoMeses = parsedMeses;
    }

    const carrerasFiltro = parsearListaEnteros(query.Id_Carreras ?? query.Id_Carrera);
    const cursosFiltro = parsearListaEnteros(query.Id_Cursos ?? query.Id_Curso);
    const periodosFiltro = parsearListaEnteros(query.Id_Periodos ?? query.Id_Periodo);
    const modalidadesFiltro = parsearListaTextos(query.Modalidades ?? query.Modalidad).map(normalizarTextoBusqueda);
    const profesorFiltro = query.Numero_Personal_Profesor ? String(query.Numero_Personal_Profesor).trim() : null;
    const rolParticipacionFiltro = query.Id_Rol_Participacion ? Number(query.Id_Rol_Participacion) : null;
    const idEstadoFiltro = query.Id_Estado ? Number(query.Id_Estado) : null;
    const estadoTextoFiltro = query.Estado ? normalizarEstado(query.Estado) : null;
    const soloOtrosPeriodos = query.soloOtrosPeriodos === 'true' || query.soloOtrosPeriodos === true;
    const terminoBusqueda = normalizarTextoBusqueda(query.busqueda ?? query.q ?? '');

    const [contextoRol, base] = await Promise.all([
        resolverContextoRol(usuario),
        cargarDatosBase()
    ]);

    const alcanceGrupos = resolverCursosPermitidosPorRol(contextoRol, base);

    let fechaLimiteInferiorMeses = null;
    let fechaLimiteSuperiorMeses = null;
    if (rangoMeses !== null) {
        const ahora = new Date();
        fechaLimiteSuperiorMeses = new Date(ahora);
        fechaLimiteSuperiorMeses.setHours(23, 59, 59, 999);
        fechaLimiteInferiorMeses = new Date(ahora);
        fechaLimiteInferiorMeses.setMonth(fechaLimiteInferiorMeses.getMonth() - rangoMeses);
        fechaLimiteInferiorMeses.setHours(0, 0, 0, 0);
    }

    const idPeriodoActual = contextoRol.periodoActual ? Number(contextoRol.periodoActual.Id_Periodo) : null;

    const filtradosCtx = base.trabajosRaw
        .map((t) => construirContextoTrabajo(t, base))
        .filter((ctx) => {
            if (!trabajoPerteneceAGruposPermitidos(ctx, alcanceGrupos)) {
                return false;
            }

            if (carrerasFiltro.length > 0) {
                const cId = ctx.json.Id_Carrera
                    ? Number(ctx.json.Id_Carrera)
                    : (ctx.json.Carrera?.Id_Carrera ? Number(ctx.json.Carrera.Id_Carrera) : null);
                if (!cId || !carrerasFiltro.includes(cId)) {
                    return false;
                }
            }

            if (cursosFiltro.length > 0) {
                const cursosValidos = alcanceGrupos.sinRestriccion
                    ? cursosFiltro
                    : cursosFiltro.filter((idC) => alcanceGrupos.cursosIdsPermitidos.has(idC));
                if (cursosValidos.length === 0) return false;
                const matchCurso = ctx.cursosVinculados.some(
                    (c) =>
                        cursosValidos.includes(Number(c.Id_Curso)) &&
                        (!alcanceGrupos.paresPermitidos ||
                            alcanceGrupos.paresPermitidos.has(`${c.Id_Curso}:${c.Id_Periodo}`))
                );
                if (!matchCurso) return false;
            }

            if (periodosFiltro.length > 0) {
                const matchPeriodo = ctx.periodosIds.some((idP) => periodosFiltro.includes(Number(idP)));
                if (!matchPeriodo) return false;
            }

            if (soloOtrosPeriodos && idPeriodoActual !== null) {
                const tienePeriodoDistinto = ctx.periodosIds.some((idP) => Number(idP) !== idPeriodoActual);
                const sinPeriodoPeroFueraDeActual =
                    ctx.periodosIds.length === 0 &&
                    ctx.fechaSoloDia &&
                    (ctx.fechaSoloDia < contextoRol.periodoActual.Fecha_inicio ||
                        ctx.fechaSoloDia > contextoRol.periodoActual.Fecha_fin);

                if (!tienePeriodoDistinto && !sinPeriodoPeroFueraDeActual) {
                    return false;
                }
            }

            if (contextoRol.alcanceTipo !== 'PROFESOR' && profesorFiltro) {
                const enComiteConRol = ctx.participantesInternos.some((p) => {
                    const num = String(p.Academico?.Numero_Personal ?? p.Numero_Personal ?? '').trim();
                    if (num !== profesorFiltro) return false;
                    if (rolParticipacionFiltro) {
                        const idRolPart = Number(
                            p.Id_rol ??
                                p.RolDeParticipacion?.Id_rol ??
                                p.Rol_de_participacion?.Id_rol ??
                                0
                        );
                        return idRolPart === rolParticipacionFiltro;
                    }
                    return true;
                });

                if (!enComiteConRol) {
                    return false;
                }
            }

            if (modalidadesFiltro.length > 0) {
                const modNorm = normalizarTextoBusqueda(ctx.json.Modalidad);
                if (!modalidadesFiltro.includes(modNorm)) {
                    return false;
                }
            }

            if (idEstadoFiltro) {
                if (Number(ctx.json.Id_Estado) !== idEstadoFiltro) {
                    return false;
                }
            } else if (estadoTextoFiltro) {
                if (ctx.estadoNombre !== estadoTextoFiltro) {
                    return false;
                }
            }

            if (fechaLimiteInferiorMeses && fechaLimiteSuperiorMeses) {
                if (!ctx.fechaReferenciaIso) return false;
                const fechaObj = new Date(ctx.fechaReferenciaIso);
                if (
                    Number.isNaN(fechaObj.getTime()) ||
                    fechaObj < fechaLimiteInferiorMeses ||
                    fechaObj > fechaLimiteSuperiorMeses
                ) {
                    return false;
                }
            }

            if (anioInicio !== null || anioFin !== null) {
                const anios = [...ctx.aniosAsociados];
                if (anios.length === 0) return false;
                const cumpleRangoAnios = anios.some((anio) => {
                    if (anioInicio !== null && anio < anioInicio) return false;
                    if (anioFin !== null && anio > anioFin) return false;
                    return true;
                });
                if (!cumpleRangoAnios) {
                    return false;
                }
            }

            if (
                terminoBusqueda &&
                !coincideConBusquedaTexto(
                    ctx,
                    terminoBusqueda,
                    contextoRol.alcanceTipo !== 'PROFESOR'
                )
            ) {
                return false;
            }

            return true;
        });

    const total = filtradosCtx.length;
    if (paginacion && paginacion.paginado) {
        const recorte = filtradosCtx.slice(paginacion.offset, paginacion.offset + paginacion.limit);
        const enriquecidos = await enriquecerTrabajosFiltrados(recorte, usuario);
        return {
            paginado: true,
            trabajos: enriquecidos,
            pagination: {
                total,
                page: paginacion.page,
                limit: paginacion.limit,
                totalPages: Math.max(1, Math.ceil(total / paginacion.limit))
            }
        };
    }

    const limiteSeguro = (paginacion && paginacion.limit) || 500;
    const enriquecidos = await enriquecerTrabajosFiltrados(filtradosCtx.slice(0, limiteSeguro), usuario);
    return {
        paginado: false,
        trabajos: enriquecidos,
        total
    };
};

module.exports = {
    obtenerOpcionesFiltrosHistorial,
    consultarHistorialTrabajos
};
