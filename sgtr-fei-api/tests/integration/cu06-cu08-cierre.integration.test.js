import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import sequelize from '../../src/config/database.js';
import TrabajoRecepcional from '../../src/models/TrabajoRecepcional.js';
import DirectorEnTurno from '../../src/models/DirectorEnTurno.js';
import {
    CUENTAS,
    apiAs,
    crearBorradorCompleto,
    loginAs,
    resetTestDatabase
} from '../helpers/apiTestHelpers.js';

describe('ENT-02 Bloque API: CU-06 a CU-08 Edición, Finalización, Folios, Constancias y RNF-06 (CP32–CP47)', () => {
    let tokenProf0005;
    let tokenProf0016;
    let tokenSecGrupo;
    let tokenSecAcademica;

    beforeAll(async () => {
        resetTestDatabase();
        await sequelize.authenticate();
        tokenProf0005 = (await loginAs(CUENTAS.PROFESOR_BORRADOR)).token;
        tokenProf0016 = (await loginAs(CUENTAS.PROFESOR_GRUPOS)).token;
        tokenSecGrupo = (await loginAs(CUENTAS.SECRETARIA_GRUPO)).token;
        tokenSecAcademica = (await loginAs(CUENTAS.SECRETARIA_ACADEMICA)).token;
    });

    afterAll(async () => {
        await sequelize.close();
    });

    it('CP32 [CU-06 FN-a]: profesor 0005 edita su borrador 112 con horario y recinto libre', async () => {
        const clientProf = apiAs(tokenProf0005);

        const resEdit = await clientProf.put('/api/trabajos/112', {
            Titulo: 'Sistema de Business Intelligence FEI v2',
            Fecha: '2026-12-12',
            Hora_inicio: '10:00',
            Hora_fin: '11:00',
            Id_Lugar: 1
        });

        expect(resEdit.status).toBe(200);
        expect(resEdit.body.trabajo.Titulo).toBe('Sistema de Business Intelligence FEI v2');
        expect(resEdit.body.trabajo.Id_Lugar).toBe(1);
    });

    it('CP33 [CU-06 FN-b RN-05]: Secretaría de Grupo edita trabajo 103 en En recepción pero Resultado permanece bloqueado', async () => {
        const clientSec = apiAs(tokenSecGrupo);

        const resEditOk = await clientSec.put('/api/trabajos/103', {
            Modalidad: 'Tesis'
        });
        expect(resEditOk.status).toBe(200);
        expect(resEditOk.body.trabajo.Modalidad).toBe('Tesis');
        expect(resEditOk.body.trabajo.Resultado).toBe('Pendiente');

        const resEditResultado = await clientSec.put('/api/trabajos/103', {
            Resultado: 'APROBADA POR UNANIMIDAD'
        });
        expect(resEditResultado.status).toBe(400);
        expect(JSON.stringify(resEditResultado.body)).toMatch(/Resultado|bloqueado/i);
    });

    it('CP34 [CU-06 FN-c RN-05]: en Finalizado (101) Secretaría de Grupo es bloqueada (403) y Secretaría Académica sí edita Folio libre', async () => {
        const resBloqueado = await apiAs(tokenSecGrupo).put('/api/trabajos/101', {
            Folio: 5
        });
        expect(resBloqueado.status).toBe(403);

        const resPermitido = await apiAs(tokenSecAcademica).put('/api/trabajos/101', {
            Tomo: 1,
            Folio: 5
        });
        expect(resPermitido.status).toBe(200);
        expect(resPermitido.body.trabajo.Folio).toBe(5);

        // Restaurar Folio 1 en 101 para dejar la referencia esperada en pruebas siguientes
        const resRestaurar = await apiAs(tokenSecAcademica).put('/api/trabajos/101', {
            Tomo: 1,
            Folio: 1
        });
        expect(resRestaurar.status).toBe(200);
    });

    it('CP36 [CU-06 FA-02]: rechaza editar trabajo 102 asignando Tomo 1, Folio 1 ya ocupado por 101 en Ingeniería de Software', async () => {
        const resConflictoFolio = await apiAs(tokenSecAcademica).put('/api/trabajos/102', {
            Tomo: 1,
            Folio: 1
        });
        expect(resConflictoFolio.status).toBe(400);
        expect(JSON.stringify(resConflictoFolio.body)).toMatch(/ya se encuentra registrado|101/i);
    });

    it('CP37 [CU-06 FA-03]: profesor elimina su borrador propio y desaparece de la base con registro en bitácora', async () => {
        const { idTrabajo } = await crearBorradorCompleto({
            token: tokenProf0016,
            trabajo: {
                Titulo: 'Borrador temporal para eliminar CP37',
                Id_Carrera: 1,
                Modalidad: 'Tesina'
            },
            matriculas: ['zs22010007'],
            academicos: [{ Numero_Personal: '0016', Id_rol: 1 }]
        });

        const clientProf = apiAs(tokenProf0016);
        const resDel = await clientProf.delete(`/api/trabajos/${idTrabajo}`);
        expect(resDel.status).toBe(200);

        const resGet = await clientProf.get(`/api/trabajos/${idTrabajo}`);
        expect(resGet.status).toBe(404);
    });

    it('CP39 [CU-07 FN]: finaliza trabajo Validado (114) con Tomo 1, Folio 3 y Resultado oficial', async () => {
        const resVal = await apiAs(tokenSecAcademica).post('/api/trabajos/114/validar', {});
        expect(resVal.status).toBe(200);

        const clientSec = apiAs(tokenSecGrupo);
        const resSug = await clientSec.get('/api/trabajos/siguiente-folio?Id_Carrera=5');
        expect(resSug.status).toBe(200);
        expect(resSug.body.Tomo).toBe(1);
        expect(resSug.body.Folio).toBe(3);

        const resFin = await clientSec.post('/api/trabajos/114/finalizar', {
            Tomo: 1,
            Folio: 3,
            Resultado: 'APROBADA POR UNANIMIDAD'
        });
        expect(resFin.status).toBe(200);
        expect(resFin.body.trabajo.Id_Estado).toBe(5);
        expect(resFin.body.trabajo.Tomo).toBe(1);
        expect(resFin.body.trabajo.Folio).toBe(3);
        expect(resFin.body.trabajo.Resultado).toBe('APROBADA POR UNANIMIDAD');
    });

    it('CP41 [CU-07 FA-02a RN-04]: rechaza Folio 0, Folio 101 y Tomo 0 al finalizar un trabajo Validado', async () => {
        await apiAs(tokenSecAcademica).post('/api/trabajos/105/validar', {});
        const clientSec = apiAs(tokenSecGrupo);

        const resFolio0 = await clientSec.post('/api/trabajos/105/finalizar', {
            Tomo: 1,
            Folio: 0,
            Resultado: 'APROBADA POR UNANIMIDAD'
        });
        expect(resFolio0.status).toBe(400);

        const resFolio101 = await clientSec.post('/api/trabajos/105/finalizar', {
            Tomo: 1,
            Folio: 101,
            Resultado: 'APROBADA POR UNANIMIDAD'
        });
        expect(resFolio101.status).toBe(400);

        const resTomo0 = await clientSec.post('/api/trabajos/105/finalizar', {
            Tomo: 0,
            Folio: 3,
            Resultado: 'APROBADA POR UNANIMIDAD'
        });
        expect(resTomo0.status).toBe(400);

        const res105 = await clientSec.get('/api/trabajos/105');
        expect(res105.body.Id_Estado).toBe(4);
    });

    it('CP42 [CU-07 FA-02b RN-04]: bloquea folio duplicado en misma carrera y avanza automáticamente al Tomo 2 Folio 1 tras llenar los 100 folios del Tomo 1', async () => {
        const clientSec = apiAs(tokenSecGrupo);

        // Caso A: Folio 1 del Tomo 1 en Estadística ya ocupado por 113
        const resOcupado = await clientSec.post('/api/trabajos/105/finalizar', {
            Tomo: 1,
            Folio: 1,
            Resultado: 'APROBADA POR UNANIMIDAD'
        });
        // 105 es Ciencia de Datos (Id_Carrera=2), donde Tomo 1 Folio 1 lo ocupa 104
        expect(resOcupado.status).toBe(400);
        expect(JSON.stringify(resOcupado.body)).toMatch(/ya se encuentra registrado|104/i);

        // Caso B: Llenar los folios 3..100 del Tomo 1 en Tecnologías de la Información (Id_Carrera=4, donde 110 y 111 ocupan folios 1 y 2)
        const registrosFrontera = [];
        for (let folio = 3; folio <= 100; folio++) {
            registrosFrontera.push({
                Titulo: `Trabajo sintético frontera folio ${folio}`,
                Modalidad: 'Tesis',
                Id_Carrera: 4,
                Id_Estado: 5,
                Tomo: 1,
                Folio: folio,
                Resultado: 'Aprobada por Unanimidad'
            });
        }
        await TrabajoRecepcional.bulkCreate(registrosFrontera);

        const resSugerencia = await clientSec.get('/api/trabajos/siguiente-folio?Id_Carrera=4');
        expect(resSugerencia.status).toBe(200);
        expect(resSugerencia.body.Tomo).toBe(2);
        expect(resSugerencia.body.Folio).toBe(1);
    });

    it('CP43 [CU-07 RNF-04]: ante dos peticiones paralelas de finalización con el mismo Tomo y Folio en la misma carrera, solo una triunfa', async () => {
        // Validar 108 (Carrera 3) y 111 (Carrera 4) o crear/poner dos trabajos Validados en Carrera 1 (102 y equipo)
        await apiAs(tokenSecAcademica).post('/api/trabajos/102/validar', {});
        const { idTrabajo: idExtra } = await crearBorradorCompleto({
            token: tokenProf0016,
            trabajo: {
                Titulo: 'Trabajo concurrencia CP43',
                Id_Carrera: 1,
                Modalidad: 'Tesis',
                Fecha: '2026-12-16',
                Hora_inicio: '10:00',
                Hora_fin: '11:00',
                Id_Lugar: 2
            },
            matriculas: ['zs22010004'],
            academicos: [{ Numero_Personal: '0016', Id_rol: 1 }]
        });
        await apiAs(tokenSecAcademica).patch(`/api/trabajos/${idExtra}/estado`, { nuevoEstado: 'Validado' });

        const clientSec = apiAs(tokenSecGrupo);
        const [resA, resB] = await Promise.all([
            clientSec.post('/api/trabajos/102/finalizar', {
                Tomo: 1,
                Folio: 4,
                Resultado: 'APROBADA POR UNANIMIDAD'
            }),
            clientSec.post(`/api/trabajos/${idExtra}/finalizar`, {
                Tomo: 1,
                Folio: 4,
                Resultado: 'APROBADA POR UNANIMIDAD'
            })
        ]);

        const statuses = [resA.status, resB.status].sort();
        expect(statuses).toEqual([200, 400]);

        const ocupantes = await TrabajoRecepcional.count({
            where: { Id_Carrera: 1, Tomo: 1, Folio: 4 }
        });
        expect(ocupantes).toBe(1);
    });

    it('CP44 [CU-08 FN]: consulta Director en Turno vigente y datos completos de trabajo Finalizado 101 para constancia', async () => {
        const clientSec = apiAs(tokenSecGrupo);

        const resDirector = await clientSec.get('/api/directores-turno/vigente');
        expect(resDirector.status).toBe(200);
        expect(resDirector.body.NombreCompleto).toContain('Zoylo Morales Romero');

        const resTrabajo101 = await clientSec.get('/api/trabajos/101');
        expect(resTrabajo101.status).toBe(200);
        expect(resTrabajo101.body.Id_Estado).toBe(5);
        expect(resTrabajo101.body.EstudianteTrabajos[0].Estudiante.NombreCompleto).toBe('Ana María López Pérez');
        expect(resTrabajo101.body.ParticipantesTrabajos.some((p) => p.Numero_Personal === '0007')).toBe(true);
    });

    it('CP45 [CU-08 FA-01]: bloquea emisión (404) sin Director en Turno en periodo vigente o con tabla vacía', async () => {
        const clientSec = apiAs(tokenSecGrupo);
        const directoresOriginales = await DirectorEnTurno.findAll({ raw: true });

        try {
            // Subcaso 1: periodo vencido (fuera de fecha actual)
            await DirectorEnTurno.update(
                { Periodo_Inicio: '2020-01-01', Periodo_Fin: '2024-12-31' },
                { where: {} }
            );
            const resVencido = await clientSec.get('/api/directores-turno/vigente');
            expect(resVencido.status).toBe(404);

            // Subcaso 2: tabla vacía
            await DirectorEnTurno.destroy({ where: {} });
            const resVacio = await clientSec.get('/api/directores-turno/vigente');
            expect(resVacio.status).toBe(404);
        } finally {
            await DirectorEnTurno.destroy({ where: {} });
            for (const dir of directoresOriginales) {
                await DirectorEnTurno.create(dir);
            }
        }
    });

    it('CP47 [RNF-06]: consultas filtradas de trabajos, estadísticas y bitácora responden por debajo de 15 segundos', async () => {
        const clientSec = apiAs(tokenSecAcademica);

        const inicio = Date.now();
        const [resTrabajos, resStats, resBitacora] = await Promise.all([
            clientSec.get('/api/trabajos?Id_Carrera=1&Id_Estado=5&page=1&limit=50'),
            clientSec.get('/api/trabajos/reportes/estadisticas?Id_Carrera=1'),
            clientSec.get('/api/bitacora?page=1&limit=50')
        ]);
        const duracionMs = Date.now() - inicio;

        expect(resTrabajos.status).toBe(200);
        expect(resStats.status).toBe(200);
        expect(resBitacora.status).toBe(200);
        expect(duracionMs).toBeLessThan(15000);
    });
});
