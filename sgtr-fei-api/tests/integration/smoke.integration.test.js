import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import sequelize from '../../src/config/database.js';

describe('Smoke tests de integración API SGTR-FEI (esquema aislado sgtr_fei_test)', () => {
    beforeAll(async () => {
        await sequelize.authenticate();
    });

    afterAll(async () => {
        await sequelize.close();
    });

    it('GET /api/health responde 200 OK y confirma conexión exclusiva a sgtr_fei_test', async () => {
        expect(process.env.NODE_ENV).toBe('test');
        expect(sequelize.config.database).toBe('sgtr_fei_test');

        const [[row]] = await sequelize.query('SELECT DATABASE() AS dbActual;');
        expect(row.dbActual).toBe('sgtr_fei_test');

        const res = await request(app).get('/api/health');
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({
            status: 'OK',
            message: 'API del SGTR-FEI en funcionamiento'
        });
    });

    it('POST /api/auth/login autentica usuario semilla con Password123! y entrega token + cookie HttpOnly', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({
                correo: 'admin.sgtr@uv.mx',
                contrasenia: 'Password123!'
            });

        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('token');
        expect(typeof res.body.token).toBe('string');
        expect(res.body.token.length).toBeGreaterThan(20);
        expect(res.body.usuario).toMatchObject({
            numeroPersonal: 'ADMIN01',
            correo: 'admin.sgtr@uv.mx',
            rolNormalizado: 'ADMIN'
        });

        const setCookie = res.headers['set-cookie'];
        expect(Array.isArray(setCookie)).toBe(true);
        expect(setCookie.some((c) => c.startsWith('sgtr_token=') && c.includes('HttpOnly'))).toBe(true);
    });

    it('POST /api/auth/login rechaza con 401 una contraseña incorrecta', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({
                correo: 'admin.sgtr@uv.mx',
                contrasenia: 'ContraseniaIncorrecta999!'
            });

        expect(res.status).toBe(401);
        expect(res.body.token).toBeUndefined();
    });
});
