import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import sequelize from '../../src/config/database.js';
import { CUENTAS, apiAs, loginAs, resetTestDatabase } from '../helpers/apiTestHelpers.js';

describe('Módulo Periodos Escolares: CRUD, Vigencia por Fechas y RBAC (sgtr_fei_test)', () => {
    beforeAll(async () => {
        resetTestDatabase();
        await sequelize.authenticate();
    });

    afterAll(async () => {
        await sequelize.close();
    });

    it('requiere autenticación en /api/periodos y aplica RBAC ADMIN / SECRETARIA_ACADEMICA en mutaciones', async () => {
        const resSinAuth = await request(app).get('/api/periodos');
        expect(resSinAuth.status).toBe(401);

        const prof = await loginAs(CUENTAS.PROFESOR_GRUPOS);
        const clientProf = apiAs(prof.token);

        const resReadProf = await clientProf.get('/api/periodos');
        expect(resReadProf.status).toBe(200);
        expect(Array.isArray(resReadProf.body.periodos)).toBe(true);

        const resCreateProf = await clientProf.post('/api/periodos', {
            Nomenclatura: 'Verano 2027',
            Fecha_inicio: '2027-06-01',
            Fecha_fin: '2027-07-15'
        });
        expect(resCreateProf.status).toBe(403);

        const secGrupo = await loginAs(CUENTAS.SECRETARIA_GRUPO);
        const resPatchSecGrupo = await apiAs(secGrupo.token).patch('/api/periodos/1/estado', { Activo: false });
        expect(resPatchSecGrupo.status).toBe(403);

        const secAcad = await loginAs(CUENTAS.SECRETARIA_ACADEMICA);
        const resCreateSecAcad = await apiAs(secAcad.token).post('/api/periodos', {
            Nomenclatura: 'Verano 2027 SecAcad',
            Fecha_inicio: '2027-06-01',
            Fecha_fin: '2027-07-15'
        });
        expect(resCreateSecAcad.status).toBe(201);
        expect(resCreateSecAcad.body.periodo.Nomenclatura).toBe('Verano 2027 SecAcad');
    });

    it('soporta consulta con filtros, detalle por ID y errores 400/404', async () => {
        const admin = await loginAs(CUENTAS.ADMIN);
        const client = apiAs(admin.token);

        const resListar = await client.get('/api/periodos?soloActivos=true&busqueda=Ago-Ene');
        expect(resListar.status).toBe(200);
        expect(resListar.body.periodos).toHaveLength(1);
        expect(resListar.body.periodos[0]).toMatchObject({
            Id_Periodo: 2,
            Nomenclatura: 'Ago-Ene 2027',
            Activo: true
        });
        expect(typeof resListar.body.periodos[0].totalCursos).toBe('number');
        expect(resListar.body.periodos[0].totalCursos).toBeGreaterThan(0);

        const resDetalle = await client.get('/api/periodos/2');
        expect(resDetalle.status).toBe(200);
        expect(resDetalle.body.Id_Periodo).toBe(2);

        const resIdInvalido = await client.get('/api/periodos/abc');
        expect(resIdInvalido.status).toBe(400);

        const resNoExiste = await client.get('/api/periodos/99999');
        expect(resNoExiste.status).toBe(404);
    });

    it('calcula vigencia por rango de fechas, valida reglas de dominio (400) y duplicados (409)', async () => {
        const admin = await loginAs(CUENTAS.ADMIN);
        const client = apiAs(admin.token);

        const resCorto = await client.post('/api/periodos', {
            Nomenclatura: 'AB',
            Fecha_inicio: '2027-08-01',
            Fecha_fin: '2028-01-31'
        });
        expect(resCorto.status).toBe(400);

        const resFechasMal = await client.post('/api/periodos', {
            Nomenclatura: 'Periodo Fechas Mal',
            Fecha_inicio: '2027-08-01',
            Fecha_fin: '2027-07-01'
        });
        expect(resFechasMal.status).toBe(400);

        const resDuplicado = await client.post('/api/periodos', {
            Nomenclatura: 'ago-ene 2027',
            Fecha_inicio: '2026-08-01',
            Fecha_fin: '2027-01-31'
        });
        expect(resDuplicado.status).toBe(409);

        const resVigenteInicial = await client.get('/api/periodos/vigente');
        expect(resVigenteInicial.status).toBe(200);
        expect(resVigenteInicial.body.periodo).not.toBeNull();
        expect(['RANGO_FECHAS', 'MAS_RECIENTE']).toContain(resVigenteInicial.body.origen);

        const hoy = new Date();
        const inicioVigente = new Date(hoy.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        const finVigente = new Date(hoy.getTime() + 20 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

        const resCrearEnCurso = await client.post('/api/periodos', {
            Nomenclatura: 'Periodo Vigente Actual Test',
            Fecha_inicio: inicioVigente,
            Fecha_fin: finVigente,
            Activo: true
        });
        expect(resCrearEnCurso.status).toBe(201);
        const idEnCurso = resCrearEnCurso.body.periodo.Id_Periodo;
        expect(resCrearEnCurso.body.periodo.esVigenteEfectivo).toBe(true);
        expect(resCrearEnCurso.body.periodoVigente.Id_Periodo).toBe(idEnCurso);

        const resVigente = await client.get('/api/periodos/vigente');
        expect(resVigente.status).toBe(200);
        expect(resVigente.body.origen).toBe('RANGO_FECHAS');
        expect(resVigente.body.periodo.Id_Periodo).toBe(idEnCurso);

        const resCompatActual = await client.get('/api/cursos/periodo-actual');
        expect(resCompatActual.status).toBe(200);
        expect(resCompatActual.body.Id_Periodo).toBe(idEnCurso);

        const resCursoDefault = await client.post('/api/cursos', {
            NRC: '99123',
            Nombre: 'Experiencia Recepcional Test Periodo',
            Seccion: 1,
            Id_Carrera: 1
        });
        expect(resCursoDefault.status).toBe(201);
        expect(resCursoDefault.body.curso.Id_Periodo).toBe(idEnCurso);

        const resCompatLista = await client.get('/api/cursos/periodos');
        expect(resCompatLista.status).toBe(200);
        expect(Array.isArray(resCompatLista.body)).toBe(true);

        await client.delete(`/api/cursos/${resCursoDefault.body.curso.Id_Curso}`);
        await client.delete(`/api/periodos/${idEnCurso}`);
    });

    it('actualiza, cambia estado y elimina o desactiva según referencias', async () => {
        const admin = await loginAs(CUENTAS.ADMIN);
        const client = apiAs(admin.token);

        const resCrearSinRefs = await client.post('/api/periodos', {
            Nomenclatura: 'Periodo Temporal Borrable',
            Fecha_inicio: '2028-02-01',
            Fecha_fin: '2028-07-31'
        });
        expect(resCrearSinRefs.status).toBe(201);
        const idTemp = resCrearSinRefs.body.periodo.Id_Periodo;

        const resUpdate = await client.put(`/api/periodos/${idTemp}`, {
            Nomenclatura: 'Periodo Temporal Editado'
        });
        expect(resUpdate.status).toBe(200);
        expect(resUpdate.body.periodo.Nomenclatura).toBe('Periodo Temporal Editado');

        const resDesactivar = await client.patch(`/api/periodos/${idTemp}/estado`, { Activo: false });
        expect(resDesactivar.status).toBe(200);
        expect(resDesactivar.body.periodo.Activo).toBe(false);
        expect(resDesactivar.body.periodo.esVigenteEfectivo).toBe(false);

        const resEliminarFisico = await client.delete(`/api/periodos/${idTemp}`);
        expect(resEliminarFisico.status).toBe(200);
        expect(resEliminarFisico.body).toMatchObject({
            modo: 'eliminado',
            idPeriodoEliminado: idTemp
        });

        const resEliminarConRefs = await client.delete('/api/periodos/2');
        expect(resEliminarConRefs.status).toBe(409);
        expect(resEliminarConRefs.body.tieneReferencias).toBe(true);
        expect(resEliminarConRefs.body.totalCursos).toBeGreaterThan(0);

        const resDesactivarPorDelete = await client.delete('/api/periodos/2?desactivarSiReferenciado=true');
        expect(resDesactivarPorDelete.status).toBe(200);
        expect(resDesactivarPorDelete.body).toMatchObject({
            modo: 'desactivado',
            periodo: {
                Id_Periodo: 2,
                Activo: false,
                esVigenteEfectivo: false
            }
        });

        const resReactivar = await client.patch('/api/periodos/2/estado', { Activo: true });
        expect(resReactivar.status).toBe(200);
        expect(resReactivar.body.periodo.Activo).toBe(true);
    });
});
