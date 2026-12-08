import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import { CUENTAS, apiAs, loginAs, resetTestDatabase } from '../helpers/apiTestHelpers.js';

describe('Módulo Historial: permisos por rol y filtros combinables', () => {
    beforeAll(() => {
        resetTestDatabase();
    });

    it('rechaza acceso sin autenticación a /api/trabajos/historial y /filtros', async () => {
        const resLista = await request(app).get('/api/trabajos/historial');
        const resFiltros = await request(app).get('/api/trabajos/historial/filtros');
        expect(resLista.status).toBe(401);
        expect(resFiltros.status).toBe(401);
    });

    it('otorga acceso sin restricciones a Secretaria de Grupo, Secretaria Académica y Director de Facultad', async () => {
        const cuentasSinRestriccion = [
            CUENTAS.SECRETARIA_GRUPO,
            CUENTAS.SECRETARIA_ACADEMICA,
            CUENTAS.DIRECTOR
        ];

        for (const cuenta of cuentasSinRestriccion) {
            const { token } = await loginAs(cuenta);
            const client = apiAs(token);

            const resFiltros = await client.get('/api/trabajos/historial/filtros');
            expect(resFiltros.status).toBe(200);
            expect(resFiltros.body.alcanceRol.alcanceTipo).toBe('SIN_RESTRICCION');
            expect(resFiltros.body.alcanceRol.puedeVerBorradores).toBe(true);
            expect(resFiltros.body.alcanceRol.soloGruposPropios).toBe(false);
            expect(resFiltros.body.alcanceRol.idCarreraRestringida).toBeNull();
            expect(resFiltros.body.carreras).toHaveLength(5);
            expect(resFiltros.body.grupos).toHaveLength(7);
            expect(resFiltros.body.periodos.length).toBeGreaterThanOrEqual(2);
            expect(resFiltros.body.profesores.length).toBeGreaterThan(0);

            const resHistorial = await client.get('/api/trabajos/historial');
            expect(resHistorial.status).toBe(200);
            expect(resHistorial.body.trabajos).toHaveLength(15);
            const ids = resHistorial.body.trabajos.map((t) => t.Id_TrabajoR);
            expect(ids).toContain(106);
            expect(ids).toContain(112);
            expect(ids).toContain(115);
        }
    });

    it('restringe al Profesor a trabajos propios y de sus grupos ER, sin filtro de búsqueda por profesor', async () => {
        const { token: tokenProfConGrupo } = await loginAs('fmunoz@uv.mx');
        const clientProfConGrupo = apiAs(tokenProfConGrupo);

        const resFiltrosProf = await clientProfConGrupo.get('/api/trabajos/historial/filtros');
        expect(resFiltrosProf.status).toBe(200);
        expect(resFiltrosProf.body.alcanceRol.alcanceTipo).toBe('PROFESOR');
        expect(resFiltrosProf.body.alcanceRol.soloGruposPropios).toBe(true);
        expect(resFiltrosProf.body.grupos.map((g) => g.Id_Curso)).toEqual([1]);
        expect(resFiltrosProf.body.profesores).toEqual([]);

        const resHistProf = await clientProfConGrupo.get('/api/trabajos/historial');
        expect(resHistProf.status).toBe(200);
        const idsTrabajosProf = resHistProf.body.trabajos
            .map((t) => t.Id_TrabajoR)
            .sort((a, b) => a - b);
        expect(idsTrabajosProf).toEqual([101, 102, 104, 110]);

        const resIntentoFiltroProf = await clientProfConGrupo.get(
            '/api/trabajos/historial?Numero_Personal_Profesor=0003'
        );
        expect(resIntentoFiltroProf.status).toBe(200);
        expect(
            resIntentoFiltroProf.body.trabajos.map((t) => t.Id_TrabajoR).sort((a, b) => a - b)
        ).toEqual([101, 102, 104, 110]);

        const { token: tokenProfSinGrupo } = await loginAs(CUENTAS.PROFESOR_SIN_GRUPO);
        const clientSinGrupo = apiAs(tokenProfSinGrupo);

        const resFiltrosSinGrupo = await clientSinGrupo.get('/api/trabajos/historial/filtros');
        expect(resFiltrosSinGrupo.status).toBe(200);
        expect(resFiltrosSinGrupo.body.grupos).toEqual([]);
        expect(resFiltrosSinGrupo.body.profesores).toEqual([]);

        const resHistSinGrupo = await clientSinGrupo.get('/api/trabajos/historial');
        expect(resHistSinGrupo.status).toBe(200);
        expect(
            resHistSinGrupo.body.trabajos.map((t) => t.Id_TrabajoR).sort((a, b) => a - b)
        ).toEqual([104, 113, 114, 115]);

        const resBusquedaPorProf = await clientSinGrupo.get('/api/trabajos/historial?q=Benitez');
        expect(resBusquedaPorProf.status).toBe(200);
        expect(resBusquedaPorProf.body.trabajos).toEqual([]);
    });

    it('extiende el criterio de Profesor al Coordinador sobre todos los grupos de la carrera que coordina', async () => {
        const { token } = await loginAs(CUENTAS.COORDINADOR);
        const client = apiAs(token);

        const resFiltros = await client.get('/api/trabajos/historial/filtros');
        expect(resFiltros.status).toBe(200);
        expect(resFiltros.body.alcanceRol.alcanceTipo).toBe('CARRERA_GRUPOS');
        expect(resFiltros.body.alcanceRol.idCarreraRestringida).toBe(3);
        expect(resFiltros.body.alcanceRol.soloGruposPropios).toBe(false);
        expect(resFiltros.body.carreras).toHaveLength(1);
        expect(resFiltros.body.carreras[0].Id_Carrera).toBe(3);
        expect(resFiltros.body.grupos.every((g) => g.Id_Carrera === 3)).toBe(true);
        expect(resFiltros.body.grupos.map((g) => g.Id_Curso)).toEqual([3]);

        const numsProfesoresCoordinador = resFiltros.body.profesores
            .map((p) => p.Numero_Personal)
            .sort();
        expect(numsProfesoresCoordinador).toEqual(['0008', '0009', '0010', '0011', '0013']);

        const resHistorial = await client.get('/api/trabajos/historial');
        expect(resHistorial.status).toBe(200);
        const idsTrabajosCoordinador = resHistorial.body.trabajos
            .map((t) => t.Id_TrabajoR)
            .sort((a, b) => a - b);
        expect(idsTrabajosCoordinador).toEqual([103, 106, 109]);
    });

    it('aplica filtros combinables: profesor en cualquier rol + rango de años + periodos escolares + modalidad + búsqueda', async () => {
        const { token } = await loginAs(CUENTAS.SECRETARIA_GRUPO);
        const client = apiAs(token);

        const resPorProfesor = await client.get(
            '/api/trabajos/historial?Numero_Personal_Profesor=0007&anioInicio=2025&anioFin=2026&Id_Periodos=1'
        );
        expect(resPorProfesor.status).toBe(200);
        const idsProf0007 = resPorProfesor.body.trabajos.map((t) => t.Id_TrabajoR);
        expect(idsProf0007).toContain(101);
        expect(idsProf0007).toContain(102);

        const resCombinado = await client.get(
            '/api/trabajos/historial?Numero_Personal_Profesor=0007&anioInicio=2025&anioFin=2026&Id_Periodos=1&Modalidades=Tesis&busqueda=microservicios'
        );
        expect(resCombinado.status).toBe(200);
        expect(resCombinado.body.trabajos).toHaveLength(1);
        expect(resCombinado.body.trabajos[0].Id_TrabajoR).toBe(102);

        const resRangoInvalido = await client.get(
            '/api/trabajos/historial?anioInicio=2027&anioFin=2025'
        );
        expect(resRangoInvalido.status).toBe(400);
    });
});
