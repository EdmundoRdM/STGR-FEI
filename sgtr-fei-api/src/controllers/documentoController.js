const documentoService = require('../services/documentoService');
const { obtenerNumeroPersonalAutenticado } = require('../utils/requestHelpers');
const { responderError } = require('../utils/errorHandler');

const obtenerCatalogo = async (req, res) => {
    try {
        const catalogo = await documentoService.obtenerCatalogoDocumentos();
        res.status(200).json(catalogo);
    } catch (error) {
        responderError(res, error, 'Error al consultar catálogo de documentos', 500);
    }
};

const obtenerChecklist = async (req, res) => {
    try {
        const { id: idTrabajoR } = req.params;
        const checklist = await documentoService.obtenerChecklistPorTrabajo(idTrabajoR);
        res.status(200).json(checklist);
    } catch (error) {
        responderError(res, error, 'Error al obtener checklist de documentos', 404);
    }
};

const registrarEntrega = async (req, res) => {
    try {
        const idTrabajoR = req.params.id || req.body.Id_TrabajoR;
        const { Matricula, Id_Documento, Entregado } = req.body;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);

        const resultado = await documentoService.registrarEntregaDocumento({
            Id_TrabajoR: idTrabajoR,
            Matricula,
            Id_Documento,
            Entregado,
            Numero_Personal: numeroPersonal
        });

        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al registrar entrega de documento', 400);
    }
};

const eliminarEntrega = async (req, res) => {
    try {
        const idTrabajoR = req.params.id || req.body?.Id_TrabajoR || req.query?.Id_TrabajoR;
        const Matricula = req.body?.Matricula || req.query?.Matricula;
        const Id_Documento = req.body?.Id_Documento || req.query?.Id_Documento;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);

        const resultado = await documentoService.eliminarEntregaDocumento({
            Id_TrabajoR: idTrabajoR,
            Matricula,
            Id_Documento,
            Numero_Personal: numeroPersonal
        });

        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al revocar entrega de documento', 400);
    }
};

const registrarLote = async (req, res) => {
    try {
        const idTrabajoR = req.params.id || req.body.Id_TrabajoR;
        const { entregas } = req.body;
        const numeroPersonal = obtenerNumeroPersonalAutenticado(req);

        const resultado = await documentoService.registrarEntregasLote({
            Id_TrabajoR: idTrabajoR,
            entregas,
            Numero_Personal: numeroPersonal
        });

        res.status(200).json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al registrar entregas en lote', 400);
    }
};

module.exports = {
    obtenerCatalogo,
    obtenerChecklist,
    registrarEntrega,
    eliminarEntrega,
    registrarLote
};
