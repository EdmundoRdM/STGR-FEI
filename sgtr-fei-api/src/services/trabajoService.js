const { Op, fn, col } = require('sequelize');
const sequelize = require('../config/database');
const TrabajoRecepcional = require('../models/TrabajoRecepcional');
const EstadoLista = require('../models/EstadoLista');
const Carrera = require('../models/Carrera');
const Lugar = require('../models/Lugar');
const EstudianteTrabajo = require('../models/EstudianteTrabajo');
const Estudiante = require('../models/Estudiante');
const ParticipantesTrabajo = require('../models/ParticipantesTrabajo');
const Academico = require('../models/Academico');
const CursoEREstudiante = require('../models/CursoEREstudiante');
const AcademicoCursoER = require('../models/AcademicoCursoER');
const RolDeParticipacion = require('../models/Rol_de_participacion');
const EstudianteDocumento = require('../models/EstudianteDocumento');
const ParticipantesExternosTrabajo = require('../models/ParticipantesExternosTrabajo');
const ParticipanteExterno = require('../models/ParticipanteExterno');
const EstadoTrabajoRecepcional = require('../models/EstadoTrabajoRecepcional');
const TituloEstudio = require('../models/TituloEstudio');
const Notificacion = require('../models/Notificacion');
const bitacoraService = require('./bitacoraService');
const documentoService = require('./documentoService');
const estadoTrabajoService = require('./estadoTrabajoService');
const defensaService = require('./defensaService');
const notificacionService = require('./notificacionService');
const folioService = require('./folioService');
const periodoService = require('./periodoService');
const { ROLES } = require('../utils/roles');
const { AppError } = require('../utils/errorHandler');

const esRolPrivilegiadoAdmin = (usuario, Numero_Personal = null) => {
    if (usuario && usuario.rolNormalizado) {
        return usuario.rolNormalizado === ROLES.ADMIN || usuario.rolNormalizado === ROLES.SECRETARIA_ACADEMICA;
    }
    return false;
};

const esUsuarioAdministrador = async (Numero_Personal, usuario = null) => {
    if (usuario && usuario.rolNormalizado) {
        return usuario.rolNormalizado === ROLES.ADMIN;
    }
    if (!Numero_Personal) return false;
    const academico = await Academico.findByPk(String(Numero_Personal).trim(), {
        attributes: ['Numero_Personal', 'Id_Rol']
    });
    return Boolean(academico && academico.Id_Rol === 5);
};

/**
 * Verifica que un profesor cuente con al menos un grupo (CursoER) activo en el periodo vigente (RN-01).
 */
const verificarGrupoActivoProfesor = async (numeroPersonal, transaction = null) => {
    const opts = transaction ? { transaction } : {};
    const periodoActual = await periodoService.obtenerPeriodoActual();
    if (!periodoActual) {
        throw new AppError('No existe un periodo escolar vigente configurado en el sistema.', 400);
    }

    const grupoActivo = await AcademicoCursoER.findOne({
        where: {
            Numero_Personal: String(numeroPersonal).trim(),
            Id_Periodo: periodoActual.Id_Periodo
        },
        ...opts
    });

    if (!grupoActivo) {
        throw new AppError(
            `No tiene grupos de Experiencia Recepcional asignados en el periodo escolar vigente (${periodoActual.Nomenclatura}).`,
            403
        );
    }
    return periodoActual;
};

/**
 * Verifica si un profesor tiene vínculo con el trabajo (participante asignado o docente de alguno de sus estudiantes).
 */
const verificarVinculoProfesorConTrabajo = async (idTrabajoRecepcional, numeroPersonal, transaction = null) => {
    const opts = transaction ? { transaction } : {};
    const numLimpio = String(numeroPersonal).trim();

    const participacion = await ParticipantesTrabajo.findOne({
        where: { Id_TrabajoR: idTrabajoRecepcional, Numero_Personal: numLimpio },
        ...opts
    });
    if (participacion) return true;

    const estudiantesTrabajo = await EstudianteTrabajo.findAll({
        where: { Id_TrabajoR: idTrabajoRecepcional },
        attributes: ['Matricula'],
        ...opts
    });
    const matriculas = estudiantesTrabajo.map((e) => e.Matricula);
    if (matriculas.length === 0) {
        // Trabajo recién creado aún sin estudiantes vinculados
        return true;
    }

    const cursosProf = await AcademicoCursoER.findAll({
        where: { Numero_Personal: numLimpio },
        attributes: ['Id_Curso', 'Id_Periodo'],
        ...opts
    });
    if (cursosProf.length === 0) return false;

    const inscripcion = await CursoEREstudiante.findOne({
        where: {
            Matricula: { [Op.in]: matriculas },
            [Op.or]: cursosProf.map((c) => ({ Id_Curso: c.Id_Curso, Id_Periodo: c.Id_Periodo }))
        },
        ...opts
    });

    return Boolean(inscripcion);
};

const obtenerCatalogoEstados = async () => {
    return await EstadoLista.findAll({
        order: [['Id_Estado', 'ASC']]
    });
};

const crearTrabajoBorrador = async (datosNuevoTrabajo, numeroPersonalParam = null, usuario = null) => {
    const numeroPersonal = usuario?.numeroPersonal || numeroPersonalParam || null;

    if (usuario && [ROLES.PROFESOR, ROLES.JEFE_CARRERA].includes(usuario.rolNormalizado)) {
        await verificarGrupoActivoProfesor(numeroPersonal);
    }

    let horarioNormalizado = null;
    if (datosNuevoTrabajo.Fecha_defensa || (datosNuevoTrabajo.Fecha && datosNuevoTrabajo.Hora_inicio)) {
        horarioNormalizado = defensaService.normalizarHorariosDefensa(datosNuevoTrabajo);
    }

    const idTrabajoCreado = await sequelize.transaction(async (t) => {
        if (horarioNormalizado) {
            await defensaService.validarConflictoHorarioYEspacio({
                Id_TrabajoR: null,
                Id_Lugar: datosNuevoTrabajo.Id_Lugar || null,
                Id_Carrera: datosNuevoTrabajo.Id_Carrera,
                inicio: horarioNormalizado.inicio,
                fin: horarioNormalizado.fin,
                transaction: t
            });
        }

        const estadoBorrador = await EstadoLista.findOne({
            where: { EstadoNombre: 'Borrador' },
            transaction: t
        });
        const fechaRegistro = new Date();

        const nuevoTrabajoRecepcional = {
            Titulo: datosNuevoTrabajo.Titulo,
            Modalidad: datosNuevoTrabajo.Modalidad,
            Id_Carrera: datosNuevoTrabajo.Id_Carrera,
            Id_Lugar: datosNuevoTrabajo.Id_Lugar || null,
            Fecha_defensa: horarioNormalizado ? horarioNormalizado.inicio : (datosNuevoTrabajo.Fecha_defensa || null),
            Fecha_fin_defensa: horarioNormalizado ? horarioNormalizado.fin : (datosNuevoTrabajo.Fecha_fin_defensa || null),
            Id_Estado: estadoBorrador ? estadoBorrador.Id_Estado : 1,
            Fecha_Cambio_Estado: fechaRegistro,
            Tomo: null,
            Folio: null,
            Resultado: 'Pendiente'
        };

        const trabajoCreado = await TrabajoRecepcional.create(nuevoTrabajoRecepcional, { transaction: t });

        await estadoTrabajoService.registrarCambioEstado(trabajoCreado.Id_TrabajoR, trabajoCreado.Id_Estado, {
            Fecha: fechaRegistro,
            Numero_Personal: numeroPersonal,
            transaction: t
        });

        await bitacoraService.registrarAccion({
            Nombreaccion: 'Registro de borrador de trabajo recepcional',
            Numero_Personal: numeroPersonal,
            Id_TrabajoR: trabajoCreado.Id_TrabajoR,
            Detalles: `Se registró el trabajo "${trabajoCreado.Titulo}" en estado Borrador`
        }, { transaction: t });

        return trabajoCreado.Id_TrabajoR;
    });

    return await obtenerTrabajoPorId(idTrabajoCreado, usuario);
};

const resolverFiltroIdsTrabajo = async ({ Id_Curso, Id_Periodo, Numero_Personal_Profesor } = {}) => {
    const tieneCursoOPeriodo = Boolean(Id_Curso || Id_Periodo);
    const tieneProfesor = Boolean(Numero_Personal_Profesor);
    if (!tieneCursoOPeriodo && !tieneProfesor) return null;

    let conjuntoResultado = null;

    if (tieneCursoOPeriodo) {
        const whereCursoEst = {};
        if (Id_Curso) whereCursoEst.Id_Curso = Id_Curso;
        if (Id_Periodo) whereCursoEst.Id_Periodo = Id_Periodo;

        const inscripciones = await CursoEREstudiante.findAll({
            where: whereCursoEst,
            attributes: ['Matricula']
        });
        const matriculas = [...new Set(inscripciones.map((i) => i.Matricula))];
        if (matriculas.length === 0) return [];

        const trabajosEst = await EstudianteTrabajo.findAll({
            where: { Matricula: { [Op.in]: matriculas } },
            attributes: ['Id_TrabajoR']
        });
        conjuntoResultado = new Set(trabajosEst.map((t) => t.Id_TrabajoR));
    }

    if (tieneProfesor) {
        const participaciones = await ParticipantesTrabajo.findAll({
            where: { Numero_Personal: Numero_Personal_Profesor },
            attributes: ['Id_TrabajoR']
        });
        const setProfesor = new Set(participaciones.map((p) => p.Id_TrabajoR));

        const whereProfCurso = { Numero_Personal: Numero_Personal_Profesor };
        if (Id_Curso) whereProfCurso.Id_Curso = Id_Curso;
        if (Id_Periodo) whereProfCurso.Id_Periodo = Id_Periodo;

        const cursosProf = await AcademicoCursoER.findAll({
            where: whereProfCurso,
            attributes: ['Id_Curso', 'Id_Periodo']
        });

        if (cursosProf.length > 0) {
            const inscProf = await CursoEREstudiante.findAll({
                where: {
                    [Op.or]: cursosProf.map((c) => ({ Id_Curso: c.Id_Curso, Id_Periodo: c.Id_Periodo }))
                },
                attributes: ['Matricula']
            });
            const matriculasProf = [...new Set(inscProf.map((i) => i.Matricula))];
            if (matriculasProf.length > 0) {
                const trabajosProfEst = await EstudianteTrabajo.findAll({
                    where: { Matricula: { [Op.in]: matriculasProf } },
                    attributes: ['Id_TrabajoR']
                });
                trabajosProfEst.forEach((t) => setProfesor.add(t.Id_TrabajoR));
            }
        }

        if (conjuntoResultado === null) {
            conjuntoResultado = setProfesor;
        } else {
            conjuntoResultado = new Set([...conjuntoResultado].filter((id) => setProfesor.has(id)));
        }
    }

    return Array.from(conjuntoResultado);
};

const adjuntarMensajesRechazo = async (listaTrabajos, usuario = null) => {
    const idsVisibles = [];
    for (const trabajo of listaTrabajos) {
        const est = trabajo.EstadoLista || trabajo.EstadoListum;
        const estadoNombre = est ? est.EstadoNombre : '';
        if (notificacionService.puedeVerMensajeRechazo(estadoNombre, usuario)) {
            idsVisibles.push(trabajo.Id_TrabajoR);
        }
    }

    const mapaUltimoMensaje = {};
    if (idsVisibles.length > 0) {
        const notificacionesRecientes = await Notificacion.findAll({
            where: { Id_TrabajoER: { [Op.in]: idsVisibles } },
            order: [
                ['Fecha', 'DESC'],
                ['IdMensaje', 'DESC']
            ]
        });

        for (const notif of notificacionesRecientes) {
            if (!mapaUltimoMensaje[notif.Id_TrabajoER]) {
                mapaUltimoMensaje[notif.Id_TrabajoER] = notif;
            }
        }
    }

    const setVisibles = new Set(idsVisibles);
    listaTrabajos.forEach((trabajo) => {
        if (setVisibles.has(trabajo.Id_TrabajoR)) {
            trabajo.setDataValue('mensajeRechazo', mapaUltimoMensaje[trabajo.Id_TrabajoR] || null);
        } else {
            trabajo.setDataValue('mensajeRechazo', null);
        }
    });
};

const obtenerTrabajos = async (filtrosBusqueda = {}, usuario = null, paginacion = null) => {
    const condicionesBusqueda = {};
    if (filtrosBusqueda.Id_Carrera) condicionesBusqueda.Id_Carrera = filtrosBusqueda.Id_Carrera;
    if (filtrosBusqueda.Id_Estado) condicionesBusqueda.Id_Estado = filtrosBusqueda.Id_Estado;
    if (filtrosBusqueda.Modalidad) condicionesBusqueda.Modalidad = filtrosBusqueda.Modalidad;

    const idsTrabajoFiltro = await resolverFiltroIdsTrabajo(filtrosBusqueda);
    if (idsTrabajoFiltro !== null) {
        if (idsTrabajoFiltro.length === 0) {
            if (paginacion && paginacion.paginado) {
                return {
                    paginado: true,
                    trabajos: [],
                    pagination: { total: 0, page: paginacion.page, limit: paginacion.limit, totalPages: 1 }
                };
            }
            return { paginado: false, trabajos: [], total: 0 };
        }
        condicionesBusqueda.Id_TrabajoR = { [Op.in]: idsTrabajoFiltro };
    }

    const queryOpts = {
        where: condicionesBusqueda,
        include: [
            { model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] },
            { model: Lugar, attributes: ['Id_Lugar', 'Nombre', 'Edificio'] },
            { model: EstadoLista, attributes: ['Id_Estado', 'EstadoNombre'] }
        ],
        order: [['Id_TrabajoR', 'DESC']],
        distinct: true
    };

    if (paginacion && paginacion.paginado) {
        const { count, rows } = await TrabajoRecepcional.findAndCountAll({
            ...queryOpts,
            limit: paginacion.limit,
            offset: paginacion.offset
        });
        await adjuntarMensajesRechazo(rows, usuario);
        return {
            paginado: true,
            trabajos: rows,
            pagination: {
                total: count,
                page: paginacion.page,
                limit: paginacion.limit,
                totalPages: Math.max(1, Math.ceil(count / paginacion.limit))
            }
        };
    }

    const limiteSeguro = (paginacion && paginacion.limit) || 500;
    const { count, rows } = await TrabajoRecepcional.findAndCountAll({
        ...queryOpts,
        limit: limiteSeguro
    });
    await adjuntarMensajesRechazo(rows, usuario);

    return {
        paginado: false,
        trabajos: rows,
        total: count
    };
};

/**
 * Reporte estadístico agregado directamente en SQL para garantizar tiempos < 15s (RNF-06).
 */
const obtenerEstadisticasReportes = async (filtros = {}) => {
    const where = {};
    if (filtros.Id_Carrera) where.Id_Carrera = filtros.Id_Carrera;
    if (filtros.Id_Estado) where.Id_Estado = filtros.Id_Estado;

    const idsTrabajoFiltro = await resolverFiltroIdsTrabajo(filtros);
    if (idsTrabajoFiltro !== null) {
        if (idsTrabajoFiltro.length === 0) {
            return {
                totalTrabajos: 0,
                porEstado: [],
                porCarrera: [],
                porModalidad: [],
                porResultado: []
            };
        }
        where.Id_TrabajoR = { [Op.in]: idsTrabajoFiltro };
    }

    const [totalTrabajos, porEstadoRaw, porCarreraRaw, porModalidad, porResultado, catalogoEstados, catalogoCarreras] = await Promise.all([
        TrabajoRecepcional.count({ where }),
        TrabajoRecepcional.findAll({
            where,
            attributes: ['Id_Estado', [fn('COUNT', col('Id_TrabajoR')), 'total']],
            group: ['Id_Estado'],
            raw: true
        }),
        TrabajoRecepcional.findAll({
            where,
            attributes: ['Id_Carrera', [fn('COUNT', col('Id_TrabajoR')), 'total']],
            group: ['Id_Carrera'],
            raw: true
        }),
        TrabajoRecepcional.findAll({
            where,
            attributes: ['Modalidad', [fn('COUNT', col('Id_TrabajoR')), 'total']],
            group: ['Modalidad'],
            raw: true
        }),
        TrabajoRecepcional.findAll({
            where,
            attributes: ['Resultado', [fn('COUNT', col('Id_TrabajoR')), 'total']],
            group: ['Resultado'],
            raw: true
        }),
        EstadoLista.findAll({ attributes: ['Id_Estado', 'EstadoNombre'], raw: true }),
        Carrera.findAll({ attributes: ['Id_Carrera', 'NombreCarrera'], raw: true })
    ]);

    const mapaEstados = new Map(catalogoEstados.map((e) => [e.Id_Estado, e.EstadoNombre]));
    const mapaCarreras = new Map(catalogoCarreras.map((c) => [c.Id_Carrera, c.NombreCarrera]));

    const porEstado = porEstadoRaw.map((r) => ({
        Id_Estado: r.Id_Estado,
        EstadoNombre: mapaEstados.get(r.Id_Estado) || null,
        total: Number(r.total)
    }));

    const porCarrera = porCarreraRaw.map((r) => ({
        Id_Carrera: r.Id_Carrera,
        NombreCarrera: mapaCarreras.get(r.Id_Carrera) || null,
        total: Number(r.total)
    }));

    return {
        totalTrabajos,
        porEstado,
        porCarrera,
        porModalidad: porModalidad.map((r) => ({ Modalidad: r.Modalidad, total: Number(r.total) })),
        porResultado: porResultado.map((r) => ({ Resultado: r.Resultado, total: Number(r.total) }))
    };
};

const obtenerTrabajoPorId = async (idTrabajoRecepcional, usuario = null) => {
    const trabajoRecepcionalEncontrado = await TrabajoRecepcional.findByPk(idTrabajoRecepcional, {
        include: [
            { model: Carrera, attributes: ['Id_Carrera', 'NombreCarrera'] },
            { model: Lugar, attributes: ['Id_Lugar', 'Nombre', 'Edificio'] },
            { model: EstadoLista, attributes: ['Id_Estado', 'EstadoNombre'] },
            {
                model: EstudianteTrabajo,
                include: [
                    {
                        model: Estudiante,
                        attributes: ['Matricula', 'NombreCompleto', 'CorreoInstitucional', 'CorreoAlterno', 'Turno']
                    }
                ]
            },
            {
                model: ParticipantesTrabajo,
                include: [
                    {
                        model: Academico,
                        attributes: ['Numero_Personal', 'Nombre', 'ApellidoP', 'ApellidoM', 'CorreoInstitucional', 'Id_Titulo'],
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
        ]
    });
    if (!trabajoRecepcionalEncontrado) throw new AppError('Trabajo recepcional no encontrado', 404);

    const est = trabajoRecepcionalEncontrado.EstadoLista || trabajoRecepcionalEncontrado.EstadoListum;
    const estadoNombre = est ? est.EstadoNombre : '';
    let mensajeActivo = null;
    if (notificacionService.puedeVerMensajeRechazo(estadoNombre, usuario)) {
        mensajeActivo = await notificacionService.obtenerUltimoMensaje(idTrabajoRecepcional);
    }
    trabajoRecepcionalEncontrado.setDataValue('mensajeRechazo', mensajeActivo);

    const infoResponsableActual = trabajoRecepcionalEncontrado.Numero_Personal_Estado
        ? await estadoTrabajoService.obtenerInfoResponsablePorId(trabajoRecepcionalEncontrado.Numero_Personal_Estado)
        : null;
    trabajoRecepcionalEncontrado.setDataValue('responsableEstadoDetalle', infoResponsableActual);

    return trabajoRecepcionalEncontrado;
};

const validarPermisoEdicionPorEstadoYRol = async (trabajoRecepcional, estadoNombreActual, usuario, Numero_Personal, transaction) => {
    if (!usuario || !usuario.rolNormalizado) {
        return;
    }

    const rol = usuario.rolNormalizado;

    if (rol === ROLES.ADMIN || rol === ROLES.SECRETARIA_ACADEMICA) {
        return;
    }

    if (estadoNombreActual === 'Finalizado') {
        throw new AppError('Solo la Secretaría Académica o el Administrador pueden editar un trabajo en estado Finalizado.', 403);
    }

    if (['En recepción', 'Pendiente de validación', 'Validado'].includes(estadoNombreActual)) {
        if (rol !== ROLES.SECRETARIA_GRUPO) {
            throw new AppError(`El rol '${usuario.rol}' no tiene permisos para editar trabajos en estado '${estadoNombreActual}'.`, 403);
        }
        return;
    }

    // Estado Borrador
    if (rol === ROLES.SECRETARIA_GRUPO) {
        throw new AppError('La Secretaría de Grupo no puede editar trabajos en estado Borrador.', 403);
    }

    if (rol === ROLES.PROFESOR) {
        const vinculado = await verificarVinculoProfesorConTrabajo(trabajoRecepcional.Id_TrabajoR, Numero_Personal, transaction);
        if (!vinculado) {
            throw new AppError('Solo puede editar borradores vinculados a sus grupos o participantes.', 403);
        }
    } else if (rol === ROLES.COORDINADOR_ACADEMICO && usuario.idCarrera && trabajoRecepcional.Id_Carrera) {
        if (Number(usuario.idCarrera) !== Number(trabajoRecepcional.Id_Carrera)) {
            throw new AppError('Solo puede editar borradores pertenecientes a su licenciatura.', 403);
        }
    }
};

const actualizarTrabajo = async (idTrabajoRecepcional, datosActualizacion, Numero_Personal, usuario = null) => {
    await sequelize.transaction(async (t) => {
        const trabajoRecepcional = await TrabajoRecepcional.findByPk(idTrabajoRecepcional, {
            transaction: t,
            lock: t.LOCK.UPDATE
        });
        if (!trabajoRecepcional) throw new AppError('Trabajo recepcional no encontrado', 404);

        const registroEstado = await EstadoLista.findByPk(trabajoRecepcional.Id_Estado, { transaction: t });
        const estadoNombreActual = registroEstado ? registroEstado.EstadoNombre : '';

        await validarPermisoEdicionPorEstadoYRol(trabajoRecepcional, estadoNombreActual, usuario, Numero_Personal, t);

        const esAdmin = await esUsuarioAdministrador(Numero_Personal, usuario);

        // Restricción de negocio RN-05 / CU-06:
        // El Resultado permanece bloqueado hasta la finalización formal (solo editable en Finalizado por Secretaría Académica o Admin)
        if (!esAdmin && estadoNombreActual !== 'Finalizado') {
            if (datosActualizacion.Resultado !== undefined &&
                datosActualizacion.Resultado !== trabajoRecepcional.Resultado &&
                datosActualizacion.Resultado !== 'Pendiente') {
                throw new AppError(`El campo Resultado se encuentra bloqueado para trabajos en estado '${estadoNombreActual}'`, 400);
            }
        }

        if (datosActualizacion.Fecha_defensa !== undefined || datosActualizacion.Fecha_fin_defensa !== undefined || datosActualizacion.Id_Lugar !== undefined || (datosActualizacion.Fecha && datosActualizacion.Hora_inicio)) {
            const idLugar = datosActualizacion.Id_Lugar !== undefined ? datosActualizacion.Id_Lugar : trabajoRecepcional.Id_Lugar;
            const idCarrera = datosActualizacion.Id_Carrera !== undefined ? datosActualizacion.Id_Carrera : trabajoRecepcional.Id_Carrera;

            let horarioNormalizado = null;
            if (datosActualizacion.Fecha && datosActualizacion.Hora_inicio) {
                horarioNormalizado = defensaService.normalizarHorariosDefensa(datosActualizacion);
            } else if (datosActualizacion.Fecha_defensa || datosActualizacion.Fecha_fin_defensa) {
                const fechaIni = datosActualizacion.Fecha_defensa !== undefined ? datosActualizacion.Fecha_defensa : trabajoRecepcional.Fecha_defensa;
                const fechaFin = datosActualizacion.Fecha_fin_defensa !== undefined ? datosActualizacion.Fecha_fin_defensa : trabajoRecepcional.Fecha_fin_defensa;
                if (fechaIni) {
                    horarioNormalizado = defensaService.normalizarHorariosDefensa({
                        Fecha_defensa: fechaIni,
                        Fecha_fin_defensa: fechaFin
                    });
                }
            }

            if (horarioNormalizado) {
                await defensaService.validarConflictoHorarioYEspacio({
                    Id_TrabajoR: idTrabajoRecepcional,
                    Id_Lugar: idLugar,
                    Id_Carrera: idCarrera,
                    inicio: horarioNormalizado.inicio,
                    fin: horarioNormalizado.fin,
                    transaction: t
                });
                trabajoRecepcional.Fecha_defensa = horarioNormalizado.inicio;
                trabajoRecepcional.Fecha_fin_defensa = horarioNormalizado.fin;
            }
        }

        const camposPermitidosActualizacion = ['Titulo', 'Modalidad', 'Fecha_defensa', 'Fecha_fin_defensa', 'Id_Lugar', 'Id_Carrera', 'Tomo', 'Folio'];
        if (estadoNombreActual === 'Finalizado' || esAdmin) {
            camposPermitidosActualizacion.push('Resultado');
        }

        const payloadCopia = { ...datosActualizacion };
        const folioEntrada = folioService.extraerFolioEntrada(payloadCopia);
        if (folioEntrada !== undefined || payloadCopia.Tomo !== undefined) {
            const idCarreraTrabajo = payloadCopia.Id_Carrera || trabajoRecepcional.Id_Carrera;
            const tomoNum = payloadCopia.Tomo !== undefined ? payloadCopia.Tomo : (trabajoRecepcional.Tomo || 1);
            const folioNum = folioEntrada !== undefined ? folioEntrada : trabajoRecepcional.Folio;

            if (folioNum !== undefined && folioNum !== null && idCarreraTrabajo) {
                await Carrera.findByPk(idCarreraTrabajo, { transaction: t, lock: t.LOCK.UPDATE });
                const validado = await folioService.validarTomoYFolio({
                    Id_Carrera: idCarreraTrabajo,
                    Tomo: tomoNum || 1,
                    Folio: folioNum,
                    Id_TrabajoR: idTrabajoRecepcional,
                    transaction: t,
                    lock: t.LOCK.UPDATE
                });
                payloadCopia.Tomo = validado.tomo;
                payloadCopia.Folio = validado.folio;
            }
        }
        delete payloadCopia.Numero_Folio;

        camposPermitidosActualizacion.forEach((nombreCampo) => {
            if (payloadCopia[nombreCampo] !== undefined) {
                trabajoRecepcional[nombreCampo] = payloadCopia[nombreCampo];
            }
        });

        await trabajoRecepcional.save({ transaction: t });

        await bitacoraService.registrarAccion({
            Nombreaccion: 'Edición de trabajo recepcional',
            Numero_Personal: Numero_Personal || null,
            Id_TrabajoR: idTrabajoRecepcional,
            Detalles: `Se actualizó la información del trabajo "${trabajoRecepcional.Titulo}"`
        }, { transaction: t });
    });

    return await obtenerTrabajoPorId(idTrabajoRecepcional, usuario);
};

// Paso 2 del flujo (CU-02): "En recepción" cuando el profesor manda el trabajo recepcional
const enviarAValidacion = async (idTrabajoRecepcional, Numero_Personal = null, usuario = null) => {
    await sequelize.transaction(async (t) => {
        const trabajoRecepcional = await TrabajoRecepcional.findByPk(idTrabajoRecepcional, {
            transaction: t,
            lock: t.LOCK.UPDATE
        });
        if (!trabajoRecepcional) throw new AppError('Trabajo recepcional no encontrado', 404);

        if (usuario?.rolNormalizado === ROLES.PROFESOR) {
            const vinculado = await verificarVinculoProfesorConTrabajo(idTrabajoRecepcional, Numero_Personal, t);
            if (!vinculado) {
                throw new AppError('Solo puede enviar a recepción trabajos vinculados a sus grupos o participantes.', 403);
            }
        } else if (usuario?.rolNormalizado === ROLES.COORDINADOR_ACADEMICO && usuario.idCarrera && trabajoRecepcional.Id_Carrera) {
            if (Number(usuario.idCarrera) !== Number(trabajoRecepcional.Id_Carrera)) {
                throw new AppError('Solo puede enviar a recepción trabajos pertenecientes a su licenciatura.', 403);
            }
        }

        const registroEstado = await EstadoLista.findByPk(trabajoRecepcional.Id_Estado, { transaction: t });
        if (!registroEstado || registroEstado.EstadoNombre !== 'Borrador') {
            throw new AppError(`Solo los trabajos en estado 'Borrador' pueden enviarse a recepción. Estado actual: ${registroEstado ? registroEstado.EstadoNombre : 'Desconocido'}`, 400);
        }

        const estadoEnRecepcion = await EstadoLista.findOne({
            where: { EstadoNombre: 'En recepción' },
            transaction: t
        });
        if (!estadoEnRecepcion) throw new Error("Estado 'En recepción' no encontrado en el catálogo");

        await estadoTrabajoService.registrarCambioEstado(idTrabajoRecepcional, estadoEnRecepcion.Id_Estado, {
            Numero_Personal,
            transaction: t
        });

        await bitacoraService.registrarAccion({
            Nombreaccion: 'Envío de trabajo a recepción',
            Numero_Personal: Numero_Personal || null,
            Id_TrabajoR: idTrabajoRecepcional,
            Detalles: `El trabajo "${trabajoRecepcional.Titulo}" fue enviado a revisión documental (En recepción).`
        }, { transaction: t });
    });

    return await obtenerTrabajoPorId(idTrabajoRecepcional, usuario);
};

// Paso 4 del flujo (CU-04): "Validado" cuando la Secretaría Académica acepta el trabajo
const validarTrabajo = async (idTrabajoRecepcional, Numero_Personal = null, usuario = null) => {
    await sequelize.transaction(async (t) => {
        const trabajoRecepcional = await TrabajoRecepcional.findByPk(idTrabajoRecepcional, {
            transaction: t,
            lock: t.LOCK.UPDATE
        });
        if (!trabajoRecepcional) throw new AppError('Trabajo recepcional no encontrado', 404);

        const registroEstado = await EstadoLista.findByPk(trabajoRecepcional.Id_Estado, { transaction: t });
        if (!registroEstado || registroEstado.EstadoNombre !== 'Pendiente de validación') {
            throw new AppError(`Solo los trabajos en estado 'Pendiente de validación' pueden ser validados por la secretaría de la facultad. Estado actual: ${registroEstado ? registroEstado.EstadoNombre : 'Desconocido'}`, 400);
        }

        const estadoValidado = await EstadoLista.findOne({
            where: { EstadoNombre: 'Validado' },
            transaction: t
        });
        if (!estadoValidado) throw new Error("Estado 'Validado' no encontrado en el catálogo");

        await estadoTrabajoService.registrarCambioEstado(idTrabajoRecepcional, estadoValidado.Id_Estado, {
            Numero_Personal,
            transaction: t
        });

        await bitacoraService.registrarAccion({
            Nombreaccion: 'Validación de trabajo recepcional',
            Numero_Personal: Numero_Personal || null,
            Id_TrabajoR: idTrabajoRecepcional,
            Detalles: `Trabajo recepcional "${trabajoRecepcional.Titulo}" validado exitosamente por la secretaría de la facultad.`
        }, { transaction: t });
    });

    return await obtenerTrabajoPorId(idTrabajoRecepcional, usuario);
};

// CU-05 / RN-06: Rechazo con observaciones (mínimo 5 caracteres)
const rechazarTrabajo = async (idTrabajoRecepcional, motivoRechazo, Numero_Personal = null, usuario = null) => {
    if (!motivoRechazo || typeof motivoRechazo !== 'string' || motivoRechazo.trim().length < 5) {
        throw new AppError('Debe proporcionar las observaciones o motivo de rechazo (mínimo 5 caracteres).', 400);
    }

    const resultado = await sequelize.transaction(async (t) => {
        const trabajoRecepcional = await TrabajoRecepcional.findByPk(idTrabajoRecepcional, {
            transaction: t,
            lock: t.LOCK.UPDATE
        });
        if (!trabajoRecepcional) throw new AppError('Trabajo recepcional no encontrado', 404);

        const registroEstado = await EstadoLista.findByPk(trabajoRecepcional.Id_Estado, { transaction: t });
        const estadoActual = registroEstado ? registroEstado.EstadoNombre : 'Desconocido';
        const estadosRechazables = ['En recepción', 'Pendiente de validación'];
        if (!estadosRechazables.includes(estadoActual)) {
            throw new AppError(`Solo los trabajos en estado 'En recepción' o 'Pendiente de validación' pueden ser rechazados. Estado actual: ${estadoActual}`, 400);
        }

        let nombreEstadoDestino = 'Borrador';
        if (estadoActual === 'Pendiente de validación') {
            if (usuario && ![ROLES.SECRETARIA_ACADEMICA, ROLES.ADMIN].includes(usuario.rolNormalizado)) {
                throw new AppError('Solo la Secretaría Académica puede rechazar un expediente en Pendiente de validación.', 403);
            }
            nombreEstadoDestino = 'En recepción';
        } else if (estadoActual === 'En recepción') {
            if (usuario && ![ROLES.SECRETARIA_GRUPO, ROLES.SECRETARIA_ACADEMICA, ROLES.ADMIN].includes(usuario.rolNormalizado)) {
                throw new AppError('Solo la Secretaría de Grupo o Secretaría Académica pueden devolver un trabajo desde En recepción.', 403);
            }
            nombreEstadoDestino = 'Borrador';
        }

        const estadoDestino = await EstadoLista.findOne({
            where: { EstadoNombre: nombreEstadoDestino },
            transaction: t
        });
        if (!estadoDestino) throw new Error(`Estado '${nombreEstadoDestino}' no encontrado en el catálogo`);

        await estadoTrabajoService.registrarCambioEstado(idTrabajoRecepcional, estadoDestino.Id_Estado, {
            Numero_Personal,
            transaction: t
        });

        const notificacionRegistrada = await notificacionService.crearMensajeRechazo({
            Id_TrabajoR: idTrabajoRecepcional,
            Mensaje: motivoRechazo.trim()
        }, { transaction: t });

        await bitacoraService.registrarAccion({
            Nombreaccion: 'Rechazo de trabajo recepcional',
            Numero_Personal: Numero_Personal || null,
            Id_TrabajoR: idTrabajoRecepcional,
            Detalles: `Trabajo recepcional "${trabajoRecepcional.Titulo}" devuelto a '${nombreEstadoDestino}'. Motivo: ${motivoRechazo.trim()}`
        }, { transaction: t });

        return {
            mensaje: `Trabajo recepcional devuelto a '${nombreEstadoDestino}' para corrección`,
            estadoDestino: nombreEstadoDestino,
            motivo: motivoRechazo.trim(),
            notificacion: notificacionRegistrada
        };
    });

    return {
        mensaje: resultado.mensaje,
        motivo: resultado.motivo,
        notificacion: resultado.notificacion,
        trabajo: await obtenerTrabajoPorId(idTrabajoRecepcional, usuario)
    };
};

/**
 * Valida y aplica los valores separados de Tomo y Folio sobre una instancia de TrabajoRecepcional.
 */
const aplicarTomoYFolioATrabajo = async (trabajoRecepcional, { Tomo, Folio, Numero_Folio, folioPorDefecto = 0, transaction = null }) => {
    if (transaction && trabajoRecepcional.Id_Carrera) {
        await Carrera.findByPk(trabajoRecepcional.Id_Carrera, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
    }

    const folioEntrada = folioService.extraerFolioEntrada({ Folio, Numero_Folio });
    const tomoValor = Tomo !== undefined && Tomo !== null && Tomo !== '' ? Tomo : (trabajoRecepcional.Tomo || 1);
    const folioValor = folioEntrada !== undefined && folioEntrada !== null && folioEntrada !== ''
        ? folioEntrada
        : folioPorDefecto;

    const validado = await folioService.validarTomoYFolio({
        Id_Carrera: trabajoRecepcional.Id_Carrera,
        Tomo: tomoValor,
        Folio: folioValor,
        Id_TrabajoR: trabajoRecepcional.Id_TrabajoR,
        transaction,
        lock: transaction ? transaction.LOCK.UPDATE : null
    });

    trabajoRecepcional.Tomo = validado.tomo;
    trabajoRecepcional.Folio = validado.folio;
    return validado;
};

// Paso 3 del flujo (CU-03): "Pendiente de validación" cuando la secretaría de grupo tiene el 100% de documentos
const generarActa = async (idTrabajoRecepcional, opciones = {}, usuario = null) => {
    const { Tomo, Folio, Numero_Folio, Numero_Personal } =
        typeof opciones === 'object' && opciones !== null ? opciones : { Numero_Personal: opciones };

    await sequelize.transaction(async (t) => {
        const trabajoRecepcional = await TrabajoRecepcional.findByPk(idTrabajoRecepcional, {
            transaction: t,
            lock: t.LOCK.UPDATE
        });
        if (!trabajoRecepcional) throw new AppError('Trabajo recepcional no encontrado', 404);

        const registroEstado = await EstadoLista.findByPk(trabajoRecepcional.Id_Estado, { transaction: t });
        const estadoActual = registroEstado ? registroEstado.EstadoNombre : 'Desconocido';
        if (!['En recepción', 'Pendiente de validación'].includes(estadoActual)) {
            throw new AppError(`Solo los trabajos en estado 'En recepción' pueden pasar a 'Pendiente de validación'. Estado actual: ${estadoActual}`, 400);
        }

        const checklist = await documentoService.obtenerChecklistPorTrabajo(idTrabajoRecepcional);
        if (!checklist.checklistCompleto) {
            throw new AppError(`No se puede pasar a 'Pendiente de validación': faltan documentos por entregar (${checklist.totalEntregados}/${checklist.totalDocumentosRequeridos} entregados)`, 400);
        }

        const estadoPendiente = await EstadoLista.findOne({
            where: { EstadoNombre: 'Pendiente de validación' },
            transaction: t
        });
        if (!estadoPendiente) throw new Error("Estado 'Pendiente de validación' no encontrado en el catálogo");

        const folioEntrada = folioService.extraerFolioEntrada({ Folio, Numero_Folio });
        if (folioEntrada !== undefined && folioEntrada !== null && folioEntrada !== '') {
            await aplicarTomoYFolioATrabajo(trabajoRecepcional, {
                Tomo,
                Folio: folioEntrada,
                transaction: t
            });
        } else if (Tomo !== undefined && Tomo !== null && Tomo !== '') {
            const tomoNum = parseInt(Tomo, 10);
            if (!Number.isInteger(tomoNum) || tomoNum < 1) {
                throw new AppError('El Tomo del libro debe ser un número entero mayor o igual a 1.', 400);
            }
            trabajoRecepcional.Tomo = tomoNum;
        }

        const cambioDeEstado = trabajoRecepcional.Id_Estado !== estadoPendiente.Id_Estado;
        await trabajoRecepcional.save({ transaction: t });
        if (cambioDeEstado) {
            await estadoTrabajoService.registrarCambioEstado(idTrabajoRecepcional, estadoPendiente.Id_Estado, {
                Numero_Personal,
                transaction: t
            });
        } else if (Numero_Personal) {
            const idResp = await estadoTrabajoService.resolverIdResponsable({
                Numero_Personal,
                Id_TrabajoR: idTrabajoRecepcional,
                transaction: t
            });
            await TrabajoRecepcional.update(
                { Numero_Personal_Estado: idResp },
                { where: { Id_TrabajoR: idTrabajoRecepcional }, transaction: t }
            );
        }

        await bitacoraService.registrarAccion({
            Nombreaccion: 'Recepción completa de documentos (Pendiente de validación)',
            Numero_Personal: Numero_Personal || null,
            Id_TrabajoR: idTrabajoRecepcional,
            Detalles: `Se verificó el 100% de los documentos requeridos para el trabajo "${trabajoRecepcional.Titulo}". Estado: Pendiente de validación.`
        }, { transaction: t });

        await notificacionService.eliminarMensajesPorTrabajo(idTrabajoRecepcional, { transaction: t });
    });

    return await obtenerTrabajoPorId(idTrabajoRecepcional, usuario);
};

// Paso 5 del flujo (CU-07): "Finalizado" con transacción y bloqueo pesimista contra colisiones de Tomo/Folio
const finalizarTrabajo = async (idTrabajoRecepcional, { Tomo, Folio, Numero_Folio, Resultado, Numero_Personal } = {}, usuario = null) => {
    if (!Resultado || String(Resultado).trim() === '' || String(Resultado).trim() === 'Pendiente') {
        throw new AppError('Se requiere registrar el Resultado de la defensa para finalizar el trabajo recepcional', 400);
    }

    await sequelize.transaction(async (t) => {
        const trabajoRecepcional = await TrabajoRecepcional.findByPk(idTrabajoRecepcional, {
            transaction: t,
            lock: t.LOCK.UPDATE
        });
        if (!trabajoRecepcional) throw new AppError('Trabajo recepcional no encontrado', 404);

        const registroEstado = await EstadoLista.findByPk(trabajoRecepcional.Id_Estado, { transaction: t });
        const estadoNombre = registroEstado ? registroEstado.EstadoNombre : '';
        if (estadoNombre !== 'Validado') {
            throw new AppError(`Solo los trabajos en estado 'Validado' pueden ser finalizados. Estado actual: ${estadoNombre}`, 400);
        }

        const estadoFinalizado = await EstadoLista.findOne({
            where: { EstadoNombre: 'Finalizado' },
            transaction: t
        });
        if (!estadoFinalizado) throw new Error("Estado 'Finalizado' no encontrado en el catálogo");

        // Bloquea la carrera + verifica unicidad atómicamente para evitar race conditions en Tomo/Folio
        const validado = await aplicarTomoYFolioATrabajo(trabajoRecepcional, {
            Tomo,
            Folio,
            Numero_Folio,
            folioPorDefecto: trabajoRecepcional.Folio || 1,
            transaction: t
        });

        if (!validado.folio) {
            throw new AppError('Se requiere un Folio válido (del 1 al 100) para finalizar el trabajo recepcional', 400);
        }

        trabajoRecepcional.Resultado = String(Resultado).trim();
        await trabajoRecepcional.save({ transaction: t });
        await estadoTrabajoService.registrarCambioEstado(idTrabajoRecepcional, estadoFinalizado.Id_Estado, {
            Numero_Personal,
            transaction: t
        });

        await bitacoraService.registrarAccion({
            Nombreaccion: 'Finalización de trabajo recepcional',
            Numero_Personal: Numero_Personal || null,
            Id_TrabajoR: idTrabajoRecepcional,
            Detalles: `Trabajo finalizado con Tomo: ${trabajoRecepcional.Tomo ?? 'N/A'}, Folio: ${trabajoRecepcional.Folio ?? 'N/A'}, Resultado: ${trabajoRecepcional.Resultado}`
        }, { transaction: t });
    });

    return await obtenerTrabajoPorId(idTrabajoRecepcional, usuario);
};

const actualizarEstadoTrabajo = async (idTrabajoRecepcional, nombreEstadoDestino, Numero_Personal = null, usuario = null) => {
    await sequelize.transaction(async (t) => {
        const estadoDestino = await EstadoLista.findOne({
            where: { EstadoNombre: nombreEstadoDestino },
            transaction: t
        });
        if (!estadoDestino) throw new AppError('Estado no válido en el catálogo', 400);

        const trabajoRecepcional = await TrabajoRecepcional.findByPk(idTrabajoRecepcional, {
            transaction: t,
            lock: t.LOCK.UPDATE
        });
        if (!trabajoRecepcional) throw new AppError('Trabajo recepcional no encontrado', 404);

        await estadoTrabajoService.registrarCambioEstado(idTrabajoRecepcional, estadoDestino.Id_Estado, {
            Numero_Personal,
            transaction: t
        });

        await bitacoraService.registrarAccion({
            Nombreaccion: 'Cambio administrativo de estado',
            Numero_Personal: Numero_Personal || null,
            Id_TrabajoR: idTrabajoRecepcional,
            Detalles: `Estado cambiado manualmente a '${nombreEstadoDestino}' para el trabajo "${trabajoRecepcional.Titulo}".`
        }, { transaction: t });
    });

    return await obtenerTrabajoPorId(idTrabajoRecepcional, usuario);
};

const eliminarTrabajo = async (idTrabajoRecepcional, Numero_Personal, usuario = null) => {
    await sequelize.transaction(async (t) => {
        const trabajoRecepcional = await TrabajoRecepcional.findByPk(idTrabajoRecepcional, {
            transaction: t,
            lock: t.LOCK.UPDATE
        });
        if (!trabajoRecepcional) throw new AppError('Trabajo recepcional no encontrado', 404);

        const registroEstado = await EstadoLista.findByPk(trabajoRecepcional.Id_Estado, { transaction: t });
        const estadoNombre = registroEstado ? registroEstado.EstadoNombre : '';

        if (!esRolPrivilegiadoAdmin(usuario)) {
            if (estadoNombre !== 'Borrador') {
                throw new AppError(`Solo se pueden eliminar trabajos en estado 'Borrador'. Estado actual: ${estadoNombre}`, 403);
            }
            if (usuario?.rolNormalizado === ROLES.PROFESOR) {
                const vinculado = await verificarVinculoProfesorConTrabajo(idTrabajoRecepcional, Numero_Personal, t);
                if (!vinculado) {
                    throw new AppError('Solo puede eliminar borradores vinculados a sus grupos o participantes.', 403);
                }
            }
        }

        const titulo = trabajoRecepcional.Titulo;

        await notificacionService.eliminarMensajesPorTrabajo(idTrabajoRecepcional, { transaction: t });
        await EstadoTrabajoRecepcional.destroy({ where: { Id_TrabajoR: idTrabajoRecepcional }, transaction: t });
        await ParticipantesExternosTrabajo.destroy({ where: { Id_TrabajoR: idTrabajoRecepcional }, transaction: t });
        await EstudianteDocumento.destroy({ where: { Id_TrabajoR: idTrabajoRecepcional }, transaction: t });
        await ParticipantesTrabajo.destroy({ where: { Id_TrabajoR: idTrabajoRecepcional }, transaction: t });
        await EstudianteTrabajo.destroy({ where: { Id_TrabajoR: idTrabajoRecepcional }, transaction: t });

        await trabajoRecepcional.destroy({ transaction: t });

        await bitacoraService.registrarAccion({
            Nombreaccion: 'Eliminación de trabajo recepcional',
            Numero_Personal: Numero_Personal || null,
            Id_TrabajoR: null,
            Detalles: `Se eliminó el trabajo recepcional "${titulo}" (ID previo: ${idTrabajoRecepcional})`
        }, { transaction: t });
    });

    return { mensaje: 'Trabajo recepcional eliminado correctamente' };
};

const asignarFolio = async (idTrabajoRecepcional, { Tomo, Folio, Numero_Folio, Numero_Personal } = {}, usuario = null) => {
    await sequelize.transaction(async (t) => {
        const trabajoRecepcional = await TrabajoRecepcional.findByPk(idTrabajoRecepcional, {
            transaction: t,
            lock: t.LOCK.UPDATE
        });
        if (!trabajoRecepcional) throw new AppError('Trabajo recepcional no encontrado', 404);

        const validado = await aplicarTomoYFolioATrabajo(trabajoRecepcional, {
            Tomo,
            Folio,
            Numero_Folio,
            folioPorDefecto: 0,
            transaction: t
        });

        await trabajoRecepcional.save({ transaction: t });

        await bitacoraService.registrarAccion({
            Nombreaccion: validado.folio !== null ? 'Asignación de folio' : 'Remoción de folio',
            Numero_Personal: Numero_Personal || null,
            Id_TrabajoR: idTrabajoRecepcional,
            Detalles: validado.folio !== null
                ? `Se asignó Tomo ${validado.tomo}, Folio ${validado.folio} al trabajo "${trabajoRecepcional.Titulo}"`
                : `Se removió el folio del trabajo "${trabajoRecepcional.Titulo}" (regresó a Pendiente)`
        }, { transaction: t });
    });

    return await obtenerTrabajoPorId(idTrabajoRecepcional, usuario);
};

module.exports = {
    obtenerCatalogoEstados,
    crearTrabajoBorrador,
    obtenerTrabajos,
    obtenerEstadisticasReportes,
    obtenerTrabajoPorId,
    actualizarTrabajo,
    asignarFolio,
    enviarAValidacion,
    validarTrabajo,
    rechazarTrabajo,
    generarActa,
    pasarAPendienteValidacion: generarActa,
    finalizarTrabajo,
    actualizarEstadoTrabajo,
    eliminarTrabajo,
    obtenerMensajeRechazoActivo: notificacionService.obtenerMensajeRechazoActivo
};
