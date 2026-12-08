import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import sequelize from '../../src/config/database.js';
import { CUENTAS, apiAs, loginAs, resetTestDatabase } from '../helpers/apiTestHelpers.js';

describe('Vinculación de estudiantes a grupos ER: restricción estricta de carrera (sgtr_fei_test)', () => {
    beforeAll(async () => {
        resetTestDatabase();
        await sequelize.authenticate();
    });

    afterAll(async () => {
        await sequelize.close();
    });

    it('rechaza inscribir estudiantes de otra carrera tanto de forma individual como por lote', async () => {
        const admin = await loginAs(CUENTAS.ADMIN);
        const client = apiAs(admin.token);

        const resIndividualOtraCarrera = await client.post('/api/cursos/inscribir-estudiante', {
            Id_Curso: 6,
            Matricula: 'zs22020004',
            Id_Periodo: 2
        });
        expect(resIndividualOtraCarrera.status).toBe(400);
        expect(JSON.stringify(resIndividualOtraCarrera.body)).toMatch(/carrera distinta/i);

        const resLoteMixto = await client.post('/api/cursos/inscribir-lote', {
            Id_Curso: 6,
            Id_Periodo: 2,
            Matriculas: ['zs22020005', 'zs21010001']
        });
        expect(resLoteMixto.status).toBe(200);
        expect(resLoteMixto.body.resultados).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    matricula: 'zs22020005',
                    exito: false,
                    error: expect.stringMatching(/carrera distinta/i)
                })
            ])
        );

        const resEstudiantesCurso = await client.get('/api/cursos/6/estudiantes?Id_Periodo=2');
        expect(resEstudiantesCurso.status).toBe(200);
        const matriculasInscritas = resEstudiantesCurso.body.map((e) => e.Matricula);
        expect(matriculasInscritas).not.toContain('zs22020004');
        expect(matriculasInscritas).not.toContain('zs22020005');
    });
});
