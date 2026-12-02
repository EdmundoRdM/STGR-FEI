const Documento = require('../models/Documento');
const EstudianteDocumento = require('../models/EstudianteDocumento');
const EstudianteTrabajo = require('../models/EstudianteTrabajo');
const Estudiante = require('../models/Estudiante');
const TrabajoRecepcional = require('../models/TrabajoRecepcional');
const EstadoLista = require('../models/EstadoLista');
const bitacoraService = require('./bitacoraService');
const estadoTrabajoService = require('./estadoTrabajoService');

const sincronizarEstadoPorChecklist = async (Id_TrabajoR, Numero_Personal = null) => {
    const trabajo = await TrabajoRecepcional.findByPk(Id_TrabajoR, {
        include: [{ model: EstadoLista, attributes: ['Id_Estado', 'EstadoNombre'] }]
    });
    if (!trabajo) return null;

    const est = trabajo.EstadoLista || trabajo.EstadoListum;
    const estadoActual = est ? est.EstadoNombre : '';
    const checklist = await obtenerChecklistPorTrabajo(Id_TrabajoR);

    if (estadoActual === 'En recepción' && checklist.checklistCompleto) {
        const estadoPendiente = await EstadoLista.findOne({ where: { EstadoNombre: 'Pendiente de validación' } });
        if (estadoPendiente) {
            const cambio = await estadoTrabajoService.registrarCambioEstado(Id_TrabajoR, estadoPendiente.Id_Estado, {
                Numero_Personal
            });
            await bitacoraService.registrarAccion({
                Nombreaccion: 'Recepción completa de documentos',
                Numero_Personal: Numero_Personal || null,
                Id_TrabajoR,
                Detalles: `La secretaría de grupo completó el 100% de documentos para el trabajo "${trabajo.Titulo}". Estado actualizado a 'Pendiente de validación'.`
            });
            return {
                estadoActual: estadoPendiente.EstadoNombre,
                Id_Estado: estadoPendiente.Id_Estado,
                Fecha_Cambio_Estado: cambio.Fecha,
                Numero_Personal_Estado: cambio.Numero_Personal,
                checklistCompleto: true,
                cambioAutomatico: true
            };
        }
    } else if (estadoActual === 'Pendiente de validación' && !checklist.checklistCompleto) {
        const estadoEnRecepcion = await EstadoLista.findOne({ where: { EstadoNombre: 'En recepción' } });
        if (estadoEnRecepcion) {
            const cambio = await estadoTrabajoService.registrarCambioEstado(Id_TrabajoR, estadoEnRecepcion.Id_Estado, {
                Numero_Personal
            });
            await bitacoraService.registrarAccion({
                Nombreaccion: 'Documentación incompleta',
                Numero_Personal: Numero_Personal || null,
                Id_TrabajoR,
                Detalles: `Se revocó la entrega de un documento para el trabajo "${trabajo.Titulo}". Estado devuelto a 'En recepción'.`
            });
            return {
                estadoActual: estadoEnRecepcion.EstadoNombre,
                Id_Estado: estadoEnRecepcion.Id_Estado,
                Fecha_Cambio_Estado: cambio.Fecha,
                Numero_Personal_Estado: cambio.Numero_Personal,
                checklistCompleto: false,
                cambioAutomatico: true
            };
        }
    }

    return {
        estadoActual,
        Id_Estado: trabajo.Id_Estado,
        checklistCompleto: checklist.checklistCompleto,
        cambioAutomatico: false
    };
};

const obtenerCatalogoDocumentos = async () => {
    return await Documento.findAll({
        order: [['Id_Documento', 'ASC']]
    });
};

const obtenerChecklistPorTrabajo = async (idTrabajoR) => {
    const trabajo = await TrabajoRecepcional.findByPk(idTrabajoR, {
        include: [{ model: EstadoLista, attributes: ['Id_Estado', 'EstadoNombre'] }]
    });

    if (!trabajo) {
        throw new Error(`Trabajo recepcional con ID ${idTrabajoR} no encontrado`);
    }

    const asignacionesEstudiantes = await EstudianteTrabajo.findAll({
        where: { Id_TrabajoR: idTrabajoR },
        include: [{ model: Estudiante }]
    });

    const catalogoDocumentos = await Documento.findAll({
        order: [['Id_Documento', 'ASC']]
    });

    const entregasExistentes = await EstudianteDocumento.findAll({
        where: { Id_TrabajoR: idTrabajoR }
    });

    const mapaEntregas = new Map();
    entregasExistentes.forEach(entrega => {
        const key = `${entrega.Matricula}_${entrega.Id_Documento}`;
        mapaEntregas.set(key, entrega);
    });

    let totalDocumentosRequeridos = 0;
    let totalEntregados = 0;

    const checklistEstudiantes = asignacionesEstudiantes.map(asig => {
        const est = asig.Estudiante;
        const documentosEstudiante = catalogoDocumentos.map(doc => {
            totalDocumentosRequeridos++;
            const key = `${est.Matricula}_${doc.Id_Documento}`;
            const entrega = mapaEntregas.get(key);

            const estaEntregado = entrega ? entrega.Entregado : false;
            if (estaEntregado) totalEntregados++;

            return {
                Id_Documento: doc.Id_Documento,
                NombreDocumento: doc.NombreDocumento,
                Entregado: estaEntregado,
                FechaEntrega: entrega ? entrega.FechaEntrega : null,
                Id_Estudiante_Documento: entrega ? entrega.Id_Estudiante_Documento : null
            };
        });

        const entregadosEstudiante = documentosEstudiante.filter(d => d.Entregado).length;

        return {
            Matricula: est.Matricula,
            NombreCompleto: est.NombreCompleto,
            CorreoInstitucional: est.CorreoInstitucional,
            totalRequeridos: catalogoDocumentos.length,
            totalEntregados: entregadosEstudiante,
            completo: entregadosEstudiante === catalogoDocumentos.length && catalogoDocumentos.length > 0,
            documentos: documentosEstudiante
        };
    });

    const checklistCompleto = totalDocumentosRequeridos > 0 && totalEntregados === totalDocumentosRequeridos;
    const porcentajeAvance = totalDocumentosRequeridos > 0 ? Math.round((totalEntregados / totalDocumentosRequeridos) * 100) : 0;

    return {
        Id_TrabajoR: trabajo.Id_TrabajoR,
        Titulo: trabajo.Titulo,
        Estado: trabajo.EstadoLista ? trabajo.EstadoLista.EstadoNombre : 'Desconocido',
        totalDocumentosRequeridos,
        totalEntregados,
        porcentajeAvance,
        checklistCompleto,
        estudiantes: checklistEstudiantes
    };
};

const registrarEntregaDocumento = async ({ Id_TrabajoR, Matricula, Id_Documento, Entregado = true, Numero_Personal }) => {
    if (!Id_TrabajoR || !Matricula || !Id_Documento) {
        throw new Error('Id_TrabajoR, Matricula e Id_Documento son campos obligatorios');
    }

    const trabajo = await TrabajoRecepcional.findByPk(Id_TrabajoR);
    if (!trabajo) {
        throw new Error(`Trabajo recepcional con ID ${Id_TrabajoR} no existe`);
    }

    const estudiante = await Estudiante.findByPk(Matricula);
    if (!estudiante) {
        throw new Error(`Estudiante con matrícula ${Matricula} no existe`);
    }

    const documento = await Documento.findByPk(Id_Documento);
    if (!documento) {
        throw new Error(`Documento con ID ${Id_Documento} no existe en el catálogo`);
    }

    const [registro, creado] = await EstudianteDocumento.findOrCreate({
        where: {
            Id_TrabajoR,
            Matricula,
            Id_Documento
        },
        defaults: {
            Entregado,
            FechaEntrega: new Date()
        }
    });

    if (!creado) {
        registro.Entregado = Entregado;
        registro.FechaEntrega = Entregado ? new Date() : null;
        await registro.save();
    }

    const nombreAccion = Entregado ? 'Aceptó el documento' : 'Eliminó el documento';
    const detalleAccion = Entregado
        ? `Aceptó el documento "${documento.NombreDocumento}" del estudiante ${estudiante.NombreCompleto} (${Matricula}) para el trabajo "${trabajo.Titulo}" (ID: ${Id_TrabajoR})`
        : `Eliminó el documento "${documento.NombreDocumento}" del estudiante ${estudiante.NombreCompleto} (${Matricula}) para el trabajo "${trabajo.Titulo}" (ID: ${Id_TrabajoR})`;

    await bitacoraService.registrarAccion({
        Nombreaccion: nombreAccion,
        Numero_Personal: Numero_Personal || null,
        Id_TrabajoR,
        Detalles: detalleAccion
    });

    const estadoSincronizado = await sincronizarEstadoPorChecklist(Id_TrabajoR, Numero_Personal);

    return {
        mensaje: Entregado ? 'Documento marcado como entregado exitosamente' : 'Entrega de documento revocada exitosamente',
        documento: {
            Id_Estudiante_Documento: registro.Id_Estudiante_Documento,
            Id_TrabajoR: registro.Id_TrabajoR,
            Matricula: registro.Matricula,
            Id_Documento: registro.Id_Documento,
            NombreDocumento: documento.NombreDocumento,
            Entregado: registro.Entregado,
            FechaEntrega: registro.FechaEntrega
        },
        estadoTrabajo: estadoSincronizado
    };
};

const eliminarEntregaDocumento = async ({ Id_TrabajoR, Matricula, Id_Documento, Numero_Personal }) => {
    const registro = await EstudianteDocumento.findOne({
        where: { Id_TrabajoR, Matricula, Id_Documento }
    });

    if (!registro) {
        throw new Error('El documento no se encuentra registrado como entregado');
    }

    const documento = await Documento.findByPk(Id_Documento);
    const nombreDoc = documento ? documento.NombreDocumento : `ID ${Id_Documento}`;

    await registro.destroy();

    await bitacoraService.registrarAccion({
        Nombreaccion: 'Eliminó el documento',
        Numero_Personal: Numero_Personal || null,
        Id_TrabajoR,
        Detalles: `Eliminó el documento "${nombreDoc}" del estudiante con matrícula ${Matricula} para el trabajo ${Id_TrabajoR}`
    });

    const estadoSincronizado = await sincronizarEstadoPorChecklist(Id_TrabajoR, Numero_Personal);

    return {
        mensaje: `Documento "${nombreDoc}" eliminado de las entregas del estudiante ${Matricula}`,
        estadoTrabajo: estadoSincronizado
    };
};

const registrarEntregasLote = async ({ Id_TrabajoR, entregas, Numero_Personal }) => {
    if (!Id_TrabajoR || !Array.isArray(entregas) || entregas.length === 0) {
        throw new Error('Se requiere Id_TrabajoR y un arreglo no vacío de entregas');
    }

    const resultados = [];
    for (const item of entregas) {
        const res = await registrarEntregaDocumento({
            Id_TrabajoR,
            Matricula: item.Matricula,
            Id_Documento: item.Id_Documento,
            Entregado: item.Entregado !== undefined ? item.Entregado : true,
            Numero_Personal
        });
        resultados.push(res);
    }

    return {
        mensaje: `${resultados.length} entregas de documentos procesadas correctamente`,
        entregas: resultados
    };
};

module.exports = {
    obtenerCatalogoDocumentos,
    obtenerChecklistPorTrabajo,
    registrarEntregaDocumento,
    eliminarEntregaDocumento,
    registrarEntregasLote,
    sincronizarEstadoPorChecklist
};
