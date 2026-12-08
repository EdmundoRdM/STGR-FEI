import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import sequelize from '../../src/config/database.js';
import { CUENTAS, apiAs, loginAs, resetTestDatabase } from '../helpers/apiTestHelpers.js';

describe('Administración: edición de Numero_Personal y Matricula con cascada referencial (sgtr_fei_test)', () => {
    beforeAll(async () => {
        resetTestDatabase();
        await sequelize.authenticate();
    });

    afterAll(async () => {
        await sequelize.close();
    });

    it('actualiza Numero_Personal de secretaria, profesor con referencias y Matricula de estudiante, rechazando duplicados', async () => {
        const admin = await loginAs(CUENTAS.ADMIN);
        const client = apiAs(admin.token);

        const resSec = await client.put('/api/secretarias/SEC_0001', {
            Numero_Personal: 'SEC_0099'
        });
        expect(resSec.status).toBe(200);
        expect(resSec.body.secretaria.Numero_Personal).toBe('SEC_0099');

        const resProf = await client.put('/api/academicos/0007', {
            Numero_Personal: '9007'
        });
        expect(resProf.status).toBe(200);
        expect(resProf.body.academico.Numero_Personal).toBe('9007');

        const resProfDup = await client.put('/api/academicos/9007', {
            Numero_Personal: '0005'
        });
        expect(resProfDup.status).toBe(409);

        const resEst = await client.put('/api/estudiantes/zs21010001', {
            Matricula: 's24010001'
        });
        expect(resEst.status).toBe(200);
        expect(resEst.body.estudiante.Matricula).toBe('s24010001');

        const resEstDup = await client.put('/api/estudiantes/s24010001', {
            Matricula: 'zs21010002'
        });
        expect(resEstDup.status).toBe(409);

        const resTrabajo101 = await client.get('/api/trabajos/101');
        expect(resTrabajo101.status).toBe(200);
        const matriculas101 = (resTrabajo101.body.EstudianteTrabajos || []).map(
            (e) => e.Estudiante?.Matricula || e.Matricula
        );
        expect(matriculas101).toContain('s24010001');
        const academicos101 = (resTrabajo101.body.ParticipantesTrabajos || []).map(
            (p) => p.Academico?.Numero_Personal || p.Numero_Personal
        );
        expect(academicos101).toContain('9007');
    });
});
