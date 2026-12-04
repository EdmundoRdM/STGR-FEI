import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import sequelize from '../../src/config/database.js';
import {
    CUENTAS,
    apiAs,
    crearBorradorCompleto,
    loginAs,
    resetTestDatabase
} from '../helpers/apiTestHelpers.js';

describe('ENT-02 Bloque API: CU-02 a CU-05 Flujo Documental, Validación, Rechazos y RN-03/RN-06 (CP15–CP30)', () => {
    let tokenProf0005;
    let tokenProf0016;
    let tokenSecGrupo;
    let tokenSecAcademica;
    let tokenJefe;
    let idTrabajoEquipo;

    beforeAll(async () => {
        resetTestDatabase();
        await sequelize.authenticate();
        tokenProf0005 = (await loginAs(CUENTAS.PROFESOR_BORRADOR)).token;
        tokenProf0016 = (await loginAs(CUENTAS.PROFESOR_GRUPOS)).token;
        tokenSecGrupo = (await loginAs(CUENTAS.SECRETARIA_GRUPO)).token;
        tokenSecAcademica = (await loginAs(CUENTAS.SECRETARIA_ACADEMICA)).token;
        tokenJefe = (await loginAs(CUENTAS.JEFE_CARRERA)).token;
    });

    afterAll(async () => {
        await sequelize.close();
    });

    it('CP15 [CU-02 FN]: profesor 0005 envía borrador 112 a recepción y pierde permiso de edición en Borrador', async () => {
        const clientProf = apiAs(tokenProf0005);

        const resEnviar = await clientProf.post('/api/trabajos/112/enviar', {});
        expect(resEnviar.status).toBe(200);
        expect(resEnviar.body.trabajo.Id_Estado).toBe(2);
        const estadoEnviar = (resEnviar.body.trabajo.EstadoLista || resEnviar.body.trabajo.EstadoListum)?.EstadoNombre;
        expect(estadoEnviar).toBe('En recepción');

        const resHistorial = await clientProf.get('/api/trabajos/112/historial-estados');
        expect(resHistorial.status).toBe(200);
        const tieneEnRecepcion = resHistorial.body.some((h) => h.Id_Estado === 2);
        expect(tieneEnRecepcion).toBe(true);

        const resEditarBloqueado = await clientProf.put('/api/trabajos/112', {
            Titulo: 'Intento de edición después de enviar'
        });
        expect(resEditarBloqueado.status).toBe(403);
    });

    it('CP18 [CU-03 FN]: Secretaría de Grupo registra 5/5 documentos en trabajo 103 y lo pasa a Pendiente de validación con bitácora', async () => {
        const clientSec = apiAs(tokenSecGrupo);
        const entregas = Array.from({ length: 5 }, (_, idx) => ({
            Matricula: 'zs21010003',
            Id_Documento: idx + 1,
            Entregado: true
        }));

        const resLote = await clientSec.post('/api/trabajos/103/documentos/lote', { entregas });
        expect(resLote.status).toBe(200);

        const resChecklist = await clientSec.get('/api/trabajos/103/documentos');
        expect(resChecklist.status).toBe(200);
        expect(resChecklist.body.Estado).toBe('En recepción');
        expect(resChecklist.body.totalDocumentosRequeridos).toBe(5);
        expect(resChecklist.body.totalEntregados).toBe(5);
        expect(resChecklist.body.porcentajeAvance).toBe(100);
        expect(resChecklist.body.checklistCompleto).toBe(true);

        const resActa = await clientSec.post('/api/trabajos/103/generar-acta', {});
        expect(resActa.status).toBe(200);
        expect(resActa.body.trabajo.Id_Estado).toBe(3);

        const resBitacora = await clientSec.get('/api/bitacora?Id_TrabajoR=103');
        expect(resBitacora.status).toBe(200);
        expect(Array.isArray(resBitacora.body)).toBe(true);
        expect(resBitacora.body.length).toBeGreaterThan(0);
    });

    it('CP19 [CU-03 FA-01 RN-03]: entrega parcial (3/5) en trabajo 109 mantiene estado En recepción y bloquea envío a validación', async () => {
        const clientSec = apiAs(tokenSecGrupo);
        const entregas = Array.from({ length: 3 }, (_, idx) => ({
            Matricula: 'zs21030003',
            Id_Documento: idx + 1,
            Entregado: true
        }));

        const resLote = await clientSec.post('/api/trabajos/109/documentos/lote', { entregas });
        expect(resLote.status).toBe(200);

        const resChecklist = await clientSec.get('/api/trabajos/109/documentos');
        expect(resChecklist.status).toBe(200);
        expect(resChecklist.body.totalEntregados).toBe(3);
        expect(resChecklist.body.totalDocumentosRequeridos).toBe(5);
        expect(resChecklist.body.porcentajeAvance).toBe(60);
        expect(resChecklist.body.checklistCompleto).toBe(false);
        expect(resChecklist.body.Estado).toBe('En recepción');

        const resActaBloqueado = await clientSec.post('/api/trabajos/109/generar-acta', {});
        expect(resActaBloqueado.status).toBe(400);
        expect(JSON.stringify(resActaBloqueado.body)).toMatch(/faltan documentos/i);
    });

    it('CP20 [CU-03 RN-03 equipo]: exige 100% de documentos de ambos estudiantes (5/5 + 3/5 = 80% bloqueado)', async () => {
        const { idTrabajo } = await crearBorradorCompleto({
            token: tokenProf0016,
            trabajo: {
                Titulo: 'Trabajo en equipo para prueba documental CP20-CP21',
                Id_Carrera: 1,
                Modalidad: 'Tesis',
                Fecha: '2026-12-14',
                Hora_inicio: '10:00',
                Hora_fin: '11:00',
                Id_Lugar: 2
            },
            matriculas: ['zs22010005', 'zs22010006'],
            academicos: [{ Numero_Personal: '0016', Id_rol: 1 }]
        });
        idTrabajoEquipo = idTrabajo;

        const resEnviar = await apiAs(tokenProf0016).post(`/api/trabajos/${idTrabajo}/enviar`, {});
        expect(resEnviar.status).toBe(200);

        const entregasEst1 = Array.from({ length: 5 }, (_, idx) => ({
            Matricula: 'zs22010005',
            Id_Documento: idx + 1,
            Entregado: true
        }));
        const entregasEst2 = Array.from({ length: 3 }, (_, idx) => ({
            Matricula: 'zs22010006',
            Id_Documento: idx + 1,
            Entregado: true
        }));

        const clientSec = apiAs(tokenSecGrupo);
        const resLote = await clientSec.post(`/api/trabajos/${idTrabajo}/documentos/lote`, {
            entregas: [...entregasEst1, ...entregasEst2]
        });
        expect(resLote.status).toBe(200);

        const resChecklist = await clientSec.get(`/api/trabajos/${idTrabajo}/documentos`);
        expect(resChecklist.status).toBe(200);
        expect(resChecklist.body.totalEntregados).toBe(8);
        expect(resChecklist.body.totalDocumentosRequeridos).toBe(10);
        expect(resChecklist.body.porcentajeAvance).toBe(80);
        expect(resChecklist.body.checklistCompleto).toBe(false);

        const resActaBloqueado = await clientSec.post(`/api/trabajos/${idTrabajo}/generar-acta`, {});
        expect(resActaBloqueado.status).toBe(400);
    });

    it('CP21 [CU-03 FA-02]: completa 10/10 documentos del equipo, preasigna Tomo/Folio sugerido (Tomo 1, Folio 3) y pasa a Pendiente de validación', async () => {
        const clientSec = apiAs(tokenSecGrupo);
        const entregasRestantes = [4, 5].map((Id_Documento) => ({
            Matricula: 'zs22010006',
            Id_Documento,
            Entregado: true
        }));

        const resLote = await clientSec.post(`/api/trabajos/${idTrabajoEquipo}/documentos/lote`, {
            entregas: entregasRestantes
        });
        expect(resLote.status).toBe(200);

        const resChecklistCompleto = await clientSec.get(`/api/trabajos/${idTrabajoEquipo}/documentos`);
        expect(resChecklistCompleto.status).toBe(200);
        expect(resChecklistCompleto.body.checklistCompleto).toBe(true);
        expect(resChecklistCompleto.body.Estado).toBe('En recepción');

        const resSug = await clientSec.get('/api/trabajos/siguiente-folio?Id_Carrera=1');
        expect(resSug.status).toBe(200);
        expect(resSug.body.Tomo).toBe(1);
        expect(resSug.body.Folio).toBe(3);

        const resFolio = await clientSec.patch(`/api/trabajos/${idTrabajoEquipo}/folio`, {
            Tomo: resSug.body.Tomo,
            Folio: resSug.body.Folio
        });
        expect(resFolio.status).toBe(200);
        expect(resFolio.body.trabajo.Tomo).toBe(1);
        expect(resFolio.body.trabajo.Folio).toBe(3);

        const resActa = await clientSec.post(`/api/trabajos/${idTrabajoEquipo}/generar-acta`, {});
        expect(resActa.status).toBe(200);
        expect(resActa.body.trabajo.Id_Estado).toBe(3);
        expect(resActa.body.trabajo.Tomo).toBe(1);
        expect(resActa.body.trabajo.Folio).toBe(3);
    });

    it('CP24 [CU-04 FN]: Secretaría Académica valida el trabajo 114 cambiando su estado a Validado con historial y bitácora', async () => {
        const clientAcad = apiAs(tokenSecAcademica);

        const resValidar = await clientAcad.post('/api/trabajos/114/validar', {});
        expect(resValidar.status).toBe(200);
        expect(resValidar.body.trabajo.Id_Estado).toBe(4);
        const estadoValidar = (resValidar.body.trabajo.EstadoLista || resValidar.body.trabajo.EstadoListum)?.EstadoNombre;
        expect(estadoValidar).toBe('Validado');

        const resHist = await clientAcad.get('/api/trabajos/114/historial-estados');
        expect(resHist.status).toBe(200);
        expect(resHist.body.some((h) => h.Id_Estado === 4)).toBe(true);
    });

    it('CP27 [CU-05 FN-a RN-06]: Secretaría de Grupo rechaza trabajo 109 (En recepción -> Borrador) y el profesor ve la notificación', async () => {
        const motivo = 'Falta firma en el oficio de autorización';
        const resRechazo = await apiAs(tokenSecGrupo).post('/api/trabajos/109/rechazar', {
            motivo
        });

        expect(resRechazo.status).toBe(200);
        expect(resRechazo.body.trabajo.Id_Estado).toBe(1);

        const resMsgProf = await apiAs(tokenProf0016).get('/api/trabajos/109/mensaje');
        expect(resMsgProf.status).toBe(200);
        expect(resMsgProf.body.tieneMensajeActivo).toBe(true);
        expect(resMsgProf.body.mensajeRechazo?.Mensaje).toBe(motivo);
    });

    it('CP28 [CU-05 FN-b RN-06]: Secretaría Académica rechaza trabajo 102 (Pendiente de validación -> En recepción); Secretaría de Grupo lo ve y la docente titular no', async () => {
        const motivo = 'Corregir horario de defensa en el acta';
        const resRechazo = await apiAs(tokenSecAcademica).post('/api/trabajos/102/rechazar', {
            motivo
        });

        expect(resRechazo.status).toBe(200);
        expect(resRechazo.body.trabajo.Id_Estado).toBe(2);

        const resMsgSecGrupo = await apiAs(tokenSecGrupo).get('/api/trabajos/102/mensaje');
        expect(resMsgSecGrupo.status).toBe(200);
        expect(resMsgSecGrupo.body.tieneMensajeActivo).toBe(true);
        expect(resMsgSecGrupo.body.mensajeRechazo?.Mensaje).toBe(motivo);

        const resMsgDocente = await apiAs(tokenJefe).get('/api/trabajos/102/mensaje');
        expect(resMsgDocente.status).toBe(200);
        expect(resMsgDocente.body.tieneMensajeActivo).toBe(false);
        expect(resMsgDocente.body.mensajeRechazo).toBeNull();
    });

    it('CP30 [CU-05 FA-02]: rechaza motivos de devolución vacíos o menores a 5 caracteres (400)', async () => {
        const clientSec = apiAs(tokenSecGrupo);

        const resVacio = await clientSec.post('/api/trabajos/115/rechazar', { motivo: '' });
        expect(resVacio.status).toBe(400);

        const resCorto = await clientSec.post('/api/trabajos/115/rechazar', { motivo: 'Mal' });
        expect(resCorto.status).toBe(400);

        const res115 = await clientSec.get('/api/trabajos/115');
        expect(res115.body.Id_Estado).toBe(2);
    });
});
