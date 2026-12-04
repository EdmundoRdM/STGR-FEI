import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import app from '../../src/app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const API_ROOT = path.resolve(__dirname, '../..');

export const TEST_PASSWORD = 'Password123!';

export const CUENTAS = {
    DIRECTOR: 'zoylomr@uv.mx',
    SECRETARIA_ACADEMICA: 'minreyes@uv.mx',
    JEFE_CARRERA: 'lizhernandez@uv.mx',
    COORDINADOR: 'chperez@uv.mx',
    SECRETARIA_GRUPO: 'secretaria.fei@uv.mx',
    PROFESOR_GRUPOS: 'docente.random@uv.mx',
    PROFESOR_BORRADOR: 'jmendez@uv.mx',
    PROFESOR_SIN_GRUPO: 'edbenitez@uv.mx',
    ADMIN: 'admin.sgtr@uv.mx'
};

/**
 * Reinicia y siembra exclusivamente sgtr_fei_test ejecutando db:test:reset.
 */
export function resetTestDatabase() {
    if (process.env.NODE_ENV !== 'test' || process.env.DB_NAME !== 'sgtr_fei_test') {
        throw new Error(
            `Abortado resetTestDatabase(): entorno inválido (NODE_ENV=${process.env.NODE_ENV}, DB_NAME=${process.env.DB_NAME}).`
        );
    }

    execSync('npm run db:test:reset', {
        cwd: API_ROOT,
        stdio: 'pipe',
        env: { ...process.env, NODE_ENV: 'test' }
    });
}

/**
 * Autentica un usuario semilla y devuelve token, cookie y perfil.
 */
export async function loginAs(correo, contrasenia = TEST_PASSWORD) {
    const res = await request(app)
        .post('/api/auth/login')
        .send({ correo, contrasenia });

    if (res.status !== 200 || !res.body?.token) {
        throw new Error(`No se pudo autenticar a ${correo}: HTTP ${res.status} - ${JSON.stringify(res.body)}`);
    }

    const cookies = res.headers['set-cookie'] || [];
    const authCookie = cookies.find((c) => c.startsWith('sgtr_token=')) || '';

    return {
        token: res.body.token,
        cookie: authCookie,
        usuario: res.body.usuario,
        authHeader: `Bearer ${res.body.token}`
    };
}

/**
 * Helper genérico para peticiones autenticadas con Bearer token.
 */
export function apiAs(token) {
    const withAuth = (req) => req.set('Authorization', `Bearer ${token}`);
    return {
        get: (url) => withAuth(request(app).get(url)),
        post: (url, body) => withAuth(request(app).post(url).send(body)),
        put: (url, body) => withAuth(request(app).put(url).send(body)),
        patch: (url, body) => withAuth(request(app).patch(url).send(body)),
        delete: (url, body) => {
            const req = withAuth(request(app).delete(url));
            return body !== undefined ? req.send(body) : req;
        }
    };
}

/**
 * Crea un trabajo borrador completo (registro + estudiantes + participantes académicos).
 */
export async function crearBorradorCompleto({
    token,
    trabajo,
    matriculas = [],
    academicos = []
}) {
    const client = apiAs(token);
    const resCrear = await client.post('/api/trabajos', trabajo);
    if (resCrear.status !== 201) {
        return { resCrear, idTrabajo: null };
    }

    const idTrabajo = resCrear.body.Id_TrabajoR;

    for (const Matricula of matriculas) {
        const resEst = await client.post('/api/participantes/estudiante', {
            Id_TrabajoR: idTrabajo,
            Matricula
        });
        if (resEst.status !== 201) {
            throw new Error(`Error asignando estudiante ${Matricula} al trabajo ${idTrabajo}: ${resEst.status} ${JSON.stringify(resEst.body)}`);
        }
    }

    for (const acad of academicos) {
        const resAcad = await client.post('/api/participantes/academico', {
            Id_TrabajoR: idTrabajo,
            Numero_Personal: acad.Numero_Personal,
            Id_rol: acad.Id_rol
        });
        if (resAcad.status !== 201) {
            throw new Error(`Error asignando académico ${acad.Numero_Personal} al trabajo ${idTrabajo}: ${resAcad.status} ${JSON.stringify(resAcad.body)}`);
        }
    }

    const resDetalle = await client.get(`/api/trabajos/${idTrabajo}`);
    return { resCrear, resDetalle, idTrabajo, trabajo: resDetalle.body };
}
