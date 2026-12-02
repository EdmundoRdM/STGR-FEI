const trabajoService = require('../services/trabajoService');
const folioService = require('../services/folioService');
const estadoTrabajoService = require('../services/estadoTrabajoService');
const defensaService = require('../services/defensaService');
const { obtenerNumeroPersonalAutenticado, extraerPaginacion } = require('../utils/requestHelpers');
const { responderError } = require('../utils/errorHandler');

const crear = async (req, res) => {
    try {
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const nuevoTrabajoCreado = await trabajoService.crearTrabajoBorrador(req.body, numeroPersonal, req.user);
        res.status(201).json(nuevoTrabajoCreado);
    } catch (error) {
        responderError(res, error, 'Error al registrar el trabajo recepcional', 400);
    }
};

const listar = async (req, res) => {
    try {
        const filtrosBusqueda = {
            Id_Carrera: req.query.Id_Carrera,
            Id_Estado: req.query.Id_Estado,
            Modalidad: req.query.Modalidad,
            Id_Curso: req.query.Id_Curso,
            Id_Periodo: req.query.Id_Periodo,
            Numero_Personal_Profesor: req.query.Numero_Personal_Profesor
        };
        const paginacion = extraerPaginacion(req.query, { defaultLimit: 50, maxLimit: 500 });
        const resultado = await trabajoService.obtenerTrabajos(filtrosBusqueda, req.user, paginacion);

        if (resultado.paginado) {
            res.setHeader('X-Total-Count', resultado.pagination.total);
            return res.status(200).json({
                trabajos: resultado.trabajos,
                pagination: resultado.pagination
            });
        }

        res.setHeader('X-Total-Count', resultado.total ?? resultado.trabajos.length);
        return res.status(200).json(resultado.trabajos);
    } catch (error) {
        return responderError(res, error, 'Error al consultar los trabajos recepcionales', 500);
    }
};

const obtenerEstadisticas = async (req, res) => {
    try {
        const filtros = {
            Id_Carrera: req.query.Id_Carrera,
            Id_Estado: req.query.Id_Estado,
            Id_Curso: req.query.Id_Curso,
            Id_Periodo: req.query.Id_Periodo,
            Numero_Personal_Profesor: req.query.Numero_Personal_Profesor
        };
        const estadisticas = await trabajoService.obtenerEstadisticasReportes(filtros);
        return res.status(200).json(estadisticas);
    } catch (error) {
        return responderError(res, error, 'Error al generar estadísticas de trabajos recepcionales', 500);
    }
};

const obtenerPorId = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const trabajoRecepcional = await trabajoService.obtenerTrabajoPorId(idTrabajoRecepcional, req.user);
        res.status(200).json(trabajoRecepcional);
    } catch (error) {
        responderError(res, error, 'No se pudo encontrar el registro', 404);
    }
};

const actualizar = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const trabajoActualizado = await trabajoService.actualizarTrabajo(idTrabajoRecepcional, req.body, numeroPersonal, req.user);
        res.status(200).json({ mensaje: 'Trabajo recepcional actualizado con éxito', trabajo: trabajoActualizado });
    } catch (error) {
        responderError(res, error, 'Error al actualizar el trabajo recepcional', 400);
    }
};

const listarEstados = async (req, res) => {
    try {
        const estados = await trabajoService.obtenerCatalogoEstados();
        res.status(200).json(estados);
    } catch (error) {
        responderError(res, error, 'Error al consultar el catálogo de estados', 500);
    }
};

const enviarAValidacion = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const trabajoEnviado = await trabajoService.enviarAValidacion(idTrabajoRecepcional, numeroPersonal, req.user);
        res.status(200).json({ mensaje: "Trabajo recepcional enviado a 'En recepción' con éxito", trabajo: trabajoEnviado });
    } catch (error) {
        responderError(res, error, 'Error al enviar el trabajo recepcional', 400);
    }
};

const validar = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const trabajoValidado = await trabajoService.validarTrabajo(idTrabajoRecepcional, numeroPersonal, req.user);
        res.status(200).json({ mensaje: "Trabajo recepcional aceptado y cambiado a 'Validado' con éxito", trabajo: trabajoValidado });
    } catch (error) {
        responderError(res, error, 'Error al validar el trabajo recepcional', 400);
    }
};

const rechazar = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const motivoRechazo = req.body?.motivo || req.body?.Mensaje || req.body?.mensaje;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const resultadoRechazo = await trabajoService.rechazarTrabajo(idTrabajoRecepcional, motivoRechazo, numeroPersonal, req.user);
        res.status(200).json(resultadoRechazo);
    } catch (error) {
        responderError(res, error, 'Error al rechazar el trabajo recepcional', 400);
    }
};

const obtenerMensajeRechazo = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const mensaje = await trabajoService.obtenerMensajeRechazoActivo(idTrabajoRecepcional, req.user);
        res.status(200).json({
            Id_TrabajoR: parseInt(idTrabajoRecepcional, 10),
            tieneMensajeActivo: !!mensaje,
            mensajeRechazo: mensaje
        });
    } catch (error) {
        responderError(res, error, 'Error al consultar el mensaje de rechazo', 404);
    }
};

// Paso 3: Pasar a 'Pendiente de validación' tras completar checklist de documentos
const generarActa = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const { Tomo, Folio, Numero_Folio } = req.body || {};
        const trabajoActualizado = await trabajoService.generarActa(idTrabajoRecepcional, {
            Tomo,
            Folio,
            Numero_Folio,
            Numero_Personal: numeroPersonal
        }, req.user);
        res.status(200).json({ mensaje: "Documentos completos verificados. Trabajo en estado 'Pendiente de validación'.", trabajo: trabajoActualizado });
    } catch (error) {
        responderError(res, error, "Error al pasar el trabajo a 'Pendiente de validación'", 400);
    }
};

const asignarFolio = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const { Tomo, Folio, Numero_Folio } = req.body || {};
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const trabajoActualizado = await trabajoService.asignarFolio(idTrabajoRecepcional, {
            Tomo,
            Folio,
            Numero_Folio,
            Numero_Personal: numeroPersonal
        }, req.user);
        res.status(200).json({
            mensaje: trabajoActualizado.Folio
                ? `Tomo ${trabajoActualizado.Tomo}, Folio ${trabajoActualizado.Folio} asignado exitosamente.`
                : 'Folio desasignado exitosamente (regresó a Pendiente).',
            trabajo: trabajoActualizado
        });
    } catch (error) {
        responderError(res, error, 'Error al asignar el folio al trabajo recepcional', 400);
    }
};

const finalizar = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const { Tomo, Folio, Numero_Folio, Resultado } = req.body || {};
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const trabajoFinalizado = await trabajoService.finalizarTrabajo(idTrabajoRecepcional, {
            Tomo,
            Folio,
            Numero_Folio,
            Resultado,
            Numero_Personal: numeroPersonal
        }, req.user);
        res.status(200).json({ mensaje: 'Trabajo recepcional finalizado con éxito', trabajo: trabajoFinalizado });
    } catch (error) {
        responderError(res, error, 'Error al finalizar el trabajo recepcional', 400);
    }
};

const obtenerUltimoFolio = async (req, res) => {
    try {
        const { Id_Carrera, Tomo } = req.query;
        const resultado = await folioService.obtenerUltimoFolioGuardado({
            Id_Carrera: Id_Carrera || null,
            Tomo: Tomo || null
        });
        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al obtener el último folio guardado', 400);
    }
};

const verificarFolio = async (req, res) => {
    try {
        const { Id_Carrera, Tomo, Folio, Numero_Folio, Id_TrabajoR } = req.query;
        const folioParam = folioService.extraerFolioEntrada({ Folio, Numero_Folio });
        if (!Tomo || folioParam === undefined || folioParam === '') {
            return res.status(400).json({ error: 'Los parámetros Tomo y Folio son requeridos' });
        }
        const verificacion = await folioService.verificarFolioRegistrado({
            Id_Carrera: Id_Carrera || null,
            Tomo,
            Folio: folioParam,
            Id_TrabajoR: Id_TrabajoR || null
        });
        res.status(200).json(verificacion);
    } catch (error) {
        responderError(res, error, 'Error al verificar la disponibilidad del folio', 400);
    }
};

const sugerirFolio = async (req, res) => {
    try {
        const { Id_Carrera, Tomo } = req.query;
        if (!Id_Carrera) {
            return res.status(400).json({ error: 'El parámetro Id_Carrera es requerido' });
        }
        const sugerencia = await folioService.sugerirSiguienteFolio(
            parseInt(Id_Carrera, 10),
            Tomo ? parseInt(Tomo, 10) : null
        );
        res.status(200).json(sugerencia);
    } catch (error) {
        responderError(res, error, 'Error al sugerir el siguiente folio', 400);
    }
};

const consultarEstadoTomo = async (req, res) => {
    try {
        const { Id_Carrera, Tomo } = req.query;
        if (!Id_Carrera || !Tomo) {
            return res.status(400).json({ error: 'Los parámetros Id_Carrera y Tomo son requeridos' });
        }
        const estadoTomo = await folioService.consultarEstadoTomo(
            parseInt(Id_Carrera, 10),
            parseInt(Tomo, 10)
        );
        res.status(200).json(estadoTomo);
    } catch (error) {
        responderError(res, error, 'Error al consultar el estado del tomo', 400);
    }
};

const listarTomos = async (req, res) => {
    try {
        const { Id_Carrera } = req.query;
        if (!Id_Carrera) {
            return res.status(400).json({ error: 'El parámetro Id_Carrera es requerido' });
        }
        const tomos = await folioService.listarTomosPorCarrera(parseInt(Id_Carrera, 10));
        res.status(200).json(tomos);
    } catch (error) {
        responderError(res, error, 'Error al listar los tomos de la carrera', 400);
    }
};

const cambiarEstado = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const { nuevoEstado } = req.body || {};
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const trabajoActualizado = await trabajoService.actualizarEstadoTrabajo(idTrabajoRecepcional, nuevoEstado, numeroPersonal, req.user);
        res.status(200).json({ mensaje: 'Estado actualizado con éxito', trabajo: trabajoActualizado });
    } catch (error) {
        responderError(res, error, 'No se pudo actualizar el estado', 400);
    }
};

const eliminar = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const resultadoEliminacion = await trabajoService.eliminarTrabajo(idTrabajoRecepcional, numeroPersonal, req.user);
        res.status(200).json(resultadoEliminacion);
    } catch (error) {
        responderError(res, error, 'No se pudo eliminar el registro', 400);
    }
};

const obtenerHistorialEstados = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const historial = await estadoTrabajoService.obtenerHistorialPorTrabajo(idTrabajoRecepcional);
        res.status(200).json(historial);
    } catch (error) {
        responderError(res, error, 'Error al consultar historial de estados', 404);
    }
};

const programarDefensa = async (req, res) => {
    try {
        const { id: idTrabajoRecepcional } = req.params;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);
        const trabajoActualizado = await defensaService.programarDefensa(idTrabajoRecepcional, req.body, numeroPersonal);
        res.status(200).json({
            mensaje: 'Defensa de trabajo recepcional programada exitosamente',
            trabajo: trabajoActualizado
        });
    } catch (error) {
        responderError(res, error, 'Error al programar la defensa', 400);
    }
};

const consultarDisponibilidadAgenda = async (req, res) => {
    try {
        const disponibilidad = await defensaService.consultarDisponibilidad(req.query);
        res.status(200).json(disponibilidad);
    } catch (error) {
        responderError(res, error, 'Error al consultar disponibilidad de horario y lugares', 400);
    }
};

const consultarAgendaDefensas = async (req, res) => {
    try {
        const defensas = await defensaService.obtenerAgendaDefensas(req.query);
        res.status(200).json(defensas);
    } catch (error) {
        responderError(res, error, 'Error al consultar la agenda de defensas', 500);
    }
};

module.exports = {
    listarEstados,
    crear,
    listar,
    obtenerEstadisticas,
    obtenerPorId,
    actualizar,
    enviarAValidacion,
    validar,
    rechazar,
    generarActa,
    pasarAPendienteValidacion: generarActa,
    asignarFolio,
    obtenerUltimoFolio,
    verificarFolio,
    finalizar,
    sugerirFolio,
    consultarEstadoTomo,
    listarTomos,
    cambiarEstado,
    eliminar,
    obtenerHistorialEstados,
    programarDefensa,
    consultarDisponibilidadAgenda,
    consultarAgendaDefensas,
    obtenerMensajeRechazo
};
