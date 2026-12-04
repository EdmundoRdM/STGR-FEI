import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import sequelize from '../../src/config/database.js';
import {
    CUENTAS,
    TEST_PASSWORD,
    apiAs,
    loginAs,
    resetTestDatabase
} from '../helpers/apiTestHelpers.js';

describe('ENT-02 Bloque API: Autenticación y Control de Acceso (CP01–CP04)', () => {
    beforeAll(async () => {
        resetTestDatabase();
        await sequelize.authenticate();
    });

    afterAll(async () => {
        await sequelize.close();
    });

    it('CP01 [RF-01 FN]: inicia sesión por rol y devuelve perfil y cookie HttpOnly para Profesor, Secretaría de Grupo y Secretaría Académica', async () => {
        const perfilesEsperados = [
            { correo: CUENTAS.PROFESOR_GRUPOS, numeroPersonal: '0016', rolNormalizado: 'PROFESOR' },
            { correo: CUENTAS.SECRETARIA_GRUPO, numeroPersonal: 'SEC_0001', rolNormalizado: 'SECRETARIA_GRUPO' },
            { correo: CUENTAS.SECRETARIA_ACADEMICA, numeroPersonal: '0002', rolNormalizado: 'SECRETARIA_ACADEMICA' },
            { correo: CUENTAS.COORDINADOR, numeroPersonal: '0003', rolNormalizado: 'COORDINADOR_ACADEMICO' },
            { correo: CUENTAS.JEFE_CARRERA, numeroPersonal: '0004', rolNormalizado: 'JEFE_CARRERA' },
            { correo: CUENTAS.DIRECTOR, numeroPersonal: '0001', rolNormalizado: 'DIRECTOR_FACULTAD' }
        ];

        for (const perfil of perfilesEsperados) {
            const res = await request(app)
                .post('/api/auth/login')
                .send({ correo: perfil.correo, contrasenia: TEST_PASSWORD });

            expect(res.status).toBe(200);
            expect(res.body.token).toBeTypeOf('string');
            expect(res.body.usuario).toMatchObject({
                numeroPersonal: perfil.numeroPersonal,
                correo: perfil.correo,
                rolNormalizado: perfil.rolNormalizado
            });

            const setCookie = res.headers['set-cookie'] || [];
            const sgtrCookie = setCookie.find((c) => c.startsWith('sgtr_token='));
            expect(sgtrCookie).toBeTruthy();
            expect(sgtrCookie).toContain('HttpOnly');

            const resMeBearer = await apiAs(res.body.token).get('/api/auth/me');
            expect(resMeBearer.status).toBe(200);
            expect(resMeBearer.body.usuario.rolNormalizado).toBe(perfil.rolNormalizado);

            const resMeCookie = await request(app)
                .get('/api/auth/me')
                .set('Cookie', sgtrCookie.split(';')[0]);
            expect(resMeCookie.status).toBe(200);
            expect(resMeCookie.body.usuario.numeroPersonal).toBe(perfil.numeroPersonal);
        }
    });

    it('CP02 [RF-01 FA]: rechaza con 401 contraseña incorrecta y correo inexistente sin exponer datos internos', async () => {
        const resPassMala = await request(app)
            .post('/api/auth/login')
            .send({ correo: CUENTAS.PROFESOR_GRUPOS, contrasenia: 'ClaveIncorrecta1!' });

        expect(resPassMala.status).toBe(401);
        expect(resPassMala.body.token).toBeUndefined();
        expect(resPassMala.body.stack).toBeUndefined();
        expect(JSON.stringify(resPassMala.body)).not.toMatch(/SELECT|Sequelize|password/i);

        const resNoExiste = await request(app)
            .post('/api/auth/login')
            .send({ correo: 'inexistente@uv.mx', contrasenia: TEST_PASSWORD });

        expect(resNoExiste.status).toBe(401);
        expect(resNoExiste.body.token).toBeUndefined();
    });

    it('CP03 [RNF-01]: bloquea peticiones sin sesión, con cabecera x-numero-personal suplantada o con token expirado/inválido', async () => {
        const resSinSesion = await request(app).get('/api/trabajos');
        expect(resSinSesion.status).toBe(401);

        const resSuplantado = await request(app)
            .post('/api/trabajos')
            .set('x-numero-personal', '0002')
            .send({
                Titulo: 'Intento sin token',
                Modalidad: 'Tesis',
                Id_Carrera: 1
            });
        expect(resSuplantado.status).toBe(401);

        const tokenExpirado = jwt.sign(
            { sub: '0016', numeroPersonal: '0016', rolNormalizado: 'PROFESOR', tipoUsuario: 'Academico' },
            process.env.JWT_SECRET,
            { issuer: 'sgtr-fei-api', expiresIn: '-10s' }
        );
        const resExpirado = await apiAs(tokenExpirado).get('/api/trabajos');
        expect(resExpirado.status).toBe(401);

        const resTokenManipulado = await apiAs('token.invalido.firmado').get('/api/auth/me');
        expect(resTokenManipulado.status).toBe(401);
    });

    it('CP04 [RNF-01]: bloquea por RBAC (403) que un Profesor valide el trabajo 102 o modifique/finalice el trabajo Finalizado 101', async () => {
        const prof = await loginAs(CUENTAS.PROFESOR_GRUPOS);
        const clientProf = apiAs(prof.token);

        const resValidar = await clientProf.post('/api/trabajos/102/validar', {});
        expect(resValidar.status).toBe(403);

        const resEditarFinalizado = await clientProf.put('/api/trabajos/101', {
            Titulo: 'Intento de alteración por profesor'
        });
        expect(resEditarFinalizado.status).toBe(403);

        const resFinalizar = await clientProf.post('/api/trabajos/101/finalizar', {
            Tomo: 1,
            Folio: 9,
            Resultado: 'Aprobada por Unanimidad'
        });
        expect(resFinalizar.status).toBe(403);

        const admin = await loginAs(CUENTAS.ADMIN);
        const res102 = await apiAs(admin.token).get('/api/trabajos/102');
        expect(res102.status).toBe(200);
        expect(res102.body.Id_Estado).toBe(3);

        const res101 = await apiAs(admin.token).get('/api/trabajos/101');
        expect(res101.status).toBe(200);
        expect(res101.body.Id_Estado).toBe(5);
        expect(res101.body.Titulo).toBe('Sistema web para la gestión y seguimiento de residencias profesionales en la FEI');
    });
});
