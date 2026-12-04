import { describe, it, expect, vi } from 'vitest';
import rolesModule from '../../src/utils/roles.js';
import jwtModule from '../../src/utils/jwt.js';
import validationModule from '../../src/middlewares/validationMiddleware.js';

const { ROLES, normalizarRol } = rolesModule;
const { firmarToken, verificarToken, calcularMaxAgeMs, COOKIE_NAME } = jwtModule;
const { sanitizarEntradas, validarLoginBody } = validationModule;

describe('Utilidades de roles RBAC, JWT y validación de entrada', () => {
    it('normaliza correctamente los roles directivos, secretarías y profesores', () => {
        expect(normalizarRol('Director de facultad', 1, 'Academico')).toBe(ROLES.DIRECTOR_FACULTAD);
        expect(normalizarRol('Secretario Academico', 2, 'Academico')).toBe(ROLES.SECRETARIA_ACADEMICA);
        expect(normalizarRol('Jefe de Carrera', 3, 'Academico')).toBe(ROLES.JEFE_CARRERA);
        expect(normalizarRol('Coordinador Academico', 4, 'Academico')).toBe(ROLES.COORDINADOR_ACADEMICO);
        expect(normalizarRol('Administrador', 5, 'Academico')).toBe(ROLES.ADMIN);
        expect(normalizarRol('Secretaria de Grupo', null, 'SecretariaGrupo')).toBe(ROLES.SECRETARIA_GRUPO);
        expect(normalizarRol('Profesor', null, 'Academico')).toBe(ROLES.PROFESOR);
    });

    it('firma y verifica tokens JWT válidos y calcula tiempos de expiración', () => {
        const payload = {
            sub: 'ADMIN01',
            numeroPersonal: 'ADMIN01',
            rolNormalizado: ROLES.ADMIN,
            tipoUsuario: 'Academico'
        };
        const token = firmarToken(payload);
        expect(typeof token).toBe('string');

        const decodificado = verificarToken(token);
        expect(decodificado.numeroPersonal).toBe('ADMIN01');
        expect(decodificado.rolNormalizado).toBe(ROLES.ADMIN);
        expect(decodificado.iss).toBe('sgtr-fei-api');
        expect(COOKIE_NAME).toBe('sgtr_token');
        expect(calcularMaxAgeMs('8h')).toBe(8 * 60 * 60 * 1000);
        expect(calcularMaxAgeMs('30m')).toBe(30 * 60 * 1000);
    });

    it('sanitiza campos de texto sin alterar contraseñas y valida formato de login', () => {
        const req = {
            body: {
                correo: '  admin.sgtr@uv.mx  ',
                contrasenia: '  Password123!  '
            },
            query: {}
        };
        const nextSanitize = vi.fn();
        sanitizarEntradas(req, {}, nextSanitize);

        expect(nextSanitize).toHaveBeenCalledTimes(1);
        expect(req.body.correo).toBe('admin.sgtr@uv.mx');
        expect(req.body.contrasenia).toBe('  Password123!  ');

        const nextValidate = vi.fn();
        const resMock = {
            status: vi.fn().mockReturnThis(),
            json: vi.fn().mockReturnThis()
        };
        validarLoginBody(req, resMock, nextValidate);
        expect(nextValidate).toHaveBeenCalledTimes(1);

        const reqInvalido = { body: { correo: 'correo-invalido', contrasenia: 'Password123!' } };
        validarLoginBody(reqInvalido, resMock, vi.fn());
        expect(resMock.status).toHaveBeenCalledWith(400);
    });
});
