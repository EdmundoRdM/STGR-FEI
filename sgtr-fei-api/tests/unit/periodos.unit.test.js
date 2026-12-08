import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const {
    ORIGEN_VIGENCIA,
    validarNomenclatura,
    validarFechaISO,
    validarRangoFechas,
    validarDatosCreacion,
    validarDatosActualizacion,
    resolverPeriodoVigente,
    toPeriodoDTO
} = require('../../src/modules/periodos/domain/PeriodoEscolar');
const {
    PeriodoValidacionError,
    PeriodoNoEncontradoError,
    PeriodoDuplicadoError,
    PeriodoEnUsoError
} = require('../../src/modules/periodos/domain/errors');

const ObtenerPeriodoVigenteUseCase = require('../../src/modules/periodos/application/ObtenerPeriodoVigenteUseCase');
const ListarPeriodosUseCase = require('../../src/modules/periodos/application/ListarPeriodosUseCase');
const ObtenerPeriodoPorIdUseCase = require('../../src/modules/periodos/application/ObtenerPeriodoPorIdUseCase');
const CrearPeriodoUseCase = require('../../src/modules/periodos/application/CrearPeriodoUseCase');
const ActualizarPeriodoUseCase = require('../../src/modules/periodos/application/ActualizarPeriodoUseCase');
const CambiarEstadoPeriodoUseCase = require('../../src/modules/periodos/application/CambiarEstadoPeriodoUseCase');
const EliminarPeriodoUseCase = require('../../src/modules/periodos/application/EliminarPeriodoUseCase');

const createPeriodoController = require('../../src/modules/periodos/presentation/periodoController');
const {
    validarCrearPeriodoBody,
    validarActualizarPeriodoBody,
    validarCambiarEstadoBody
} = require('../../src/modules/periodos/presentation/periodoValidation');
const swaggerSpec = require('../../src/config/swagger');
const app = require('../../src/app');
const periodoService = require('../../src/services/periodoService');
const { router: periodoRouter } = require('../../src/modules/periodos');

describe('Módulo Periodos Escolares - Presentación y Swagger', () => {
    const createResMock = () => {
        const res = {
            statusCode: 200,
            payload: null,
            status: vi.fn((code) => {
                res.statusCode = code;
                return res;
            }),
            json: vi.fn((data) => {
                res.payload = data;
                return res;
            })
        };
        return res;
    };

    it('middlewares de validación normalizan entradas válidas y responden 400 ante errores', () => {
        const nextValid = vi.fn();
        const reqValid = {
            body: {
                Nomenclatura: '  Feb-Jul 2027  ',
                Fecha_inicio: '2027-02-01',
                Fecha_fin: '2027-07-31'
            }
        };
        validarCrearPeriodoBody(reqValid, createResMock(), nextValid);
        expect(nextValid).toHaveBeenCalledTimes(1);
        expect(reqValid.body).toMatchObject({
            Nomenclatura: 'Feb-Jul 2027',
            Activo: true
        });

        const resInvalid = createResMock();
        const nextInvalid = vi.fn();
        validarCrearPeriodoBody(
            { body: { Nomenclatura: 'AB', Fecha_inicio: '2027-02-01', Fecha_fin: '2027-07-31' } },
            resInvalid,
            nextInvalid
        );
        expect(nextInvalid).not.toHaveBeenCalled();
        expect(resInvalid.status).toHaveBeenCalledWith(400);

        const resEstadoBad = createResMock();
        validarCambiarEstadoBody({ body: { Activo: 'true' } }, resEstadoBad, vi.fn());
        expect(resEstadoBad.status).toHaveBeenCalledWith(400);

        const nextPut = vi.fn();
        const reqPut = { body: { Nomenclatura: '  Actualizado  ' } };
        validarActualizarPeriodoBody(reqPut, createResMock(), nextPut);
        expect(nextPut).toHaveBeenCalledTimes(1);
        expect(reqPut.body.Nomenclatura).toBe('Actualizado');
    });

    it('periodoController devuelve 200/201 y 409 con tieneReferencias y totalCursos', async () => {
        const useCasesMock = {
            listarPeriodosUseCase: { execute: vi.fn(async () => ({ periodos: [], periodoVigente: null })) },
            obtenerPeriodoVigenteUseCase: { execute: vi.fn(async () => ({ periodo: null, origen: null })) },
            obtenerPeriodoPorIdUseCase: { execute: vi.fn(async () => ({ Id_Periodo: 1 })) },
            crearPeriodoUseCase: { execute: vi.fn(async () => ({ mensaje: 'ok', periodo: { Id_Periodo: 1 }, periodoVigente: null })) },
            actualizarPeriodoUseCase: { execute: vi.fn(async () => ({ mensaje: 'ok', periodo: { Id_Periodo: 1 }, periodoVigente: null })) },
            cambiarEstadoPeriodoUseCase: { execute: vi.fn(async () => ({ mensaje: 'ok', periodo: { Id_Periodo: 1 }, periodoVigente: null })) },
            eliminarPeriodoUseCase: {
                execute: vi.fn(async () => {
                    throw new PeriodoEnUsoError(2, 4, 4);
                })
            }
        };

        const controller = createPeriodoController(useCasesMock);

        const resCrear = createResMock();
        await controller.crear({ body: {}, user: { numeroPersonal: 'ADMIN01' } }, resCrear);
        expect(resCrear.status).toHaveBeenCalledWith(201);

        const resDelete409 = createResMock();
        await controller.eliminar({ params: { id: '2' }, query: {}, user: { numeroPersonal: 'ADMIN01' } }, resDelete409);
        expect(resDelete409.status).toHaveBeenCalledWith(409);
        expect(resDelete409.payload).toMatchObject({
            tieneReferencias: true,
            totalCursos: 4
        });
    });

    it('incluye las rutas y esquemas de /api/periodos en swaggerSpec sin endpoint manual /vigente', () => {
        expect(swaggerSpec.paths['/api/periodos']).toBeDefined();
        expect(swaggerSpec.paths['/api/periodos/vigente']).toBeDefined();
        expect(swaggerSpec.paths['/api/periodos/{id}']).toBeDefined();
        expect(swaggerSpec.paths['/api/periodos/{id}/vigente']).toBeUndefined();
        expect(swaggerSpec.paths['/api/periodos/{id}/estado']).toBeDefined();
        expect(swaggerSpec.components.schemas.PeriodoEscolarDTO).toBeDefined();
    });

    it('expone app, fachada periodoService y registra /vigente antes de /:id en periodoRoutes', () => {
        expect(typeof app).toBe('function');
        expect(typeof periodoService.obtenerPeriodoActual).toBe('function');
        expect(typeof periodoService.obtenerPeriodoVigenteConOrigen).toBe('function');
        expect(typeof periodoService.listarPeriodos).toBe('function');
        expect(typeof periodoService.obtenerPeriodoPorId).toBe('function');
        expect(typeof periodoService.asegurarEsquema).toBe('function');

        const rutasGet = periodoRouter.stack
            .filter((layer) => layer.route && layer.route.methods.get)
            .map((layer) => layer.route.path);
        expect(rutasGet.indexOf('/vigente')).toBeGreaterThan(-1);
        expect(rutasGet.indexOf('/:id')).toBeGreaterThan(rutasGet.indexOf('/vigente'));
    });
});

const createInMemoryRepo = (initial = [], referencesMap = {}) => {
    let seq = initial.reduce((max, p) => Math.max(max, p.Id_Periodo), 0);
    let rows = initial.map((p) => ({ ...p }));

    return {
        rows: () => rows,
        findAll: vi.fn(async ({ soloActivos = false, busqueda = '' } = {}) => {
            return rows
                .filter((p) => (!soloActivos || p.Activo))
                .filter((p) => !busqueda || p.Nomenclatura.toLowerCase().includes(busqueda.toLowerCase()))
                .sort((a, b) => b.Fecha_inicio.localeCompare(a.Fecha_inicio) || b.Id_Periodo - a.Id_Periodo)
                .map((p) => ({ ...p }));
        }),
        findById: vi.fn(async (id) => {
            const found = rows.find((p) => p.Id_Periodo === Number(id));
            return found ? { ...found } : null;
        }),
        findByNomenclaturaInsensitive: vi.fn(async (nomenclatura, excludeId = null) => {
            const norm = nomenclatura.trim().toLowerCase();
            const found = rows.find(
                (p) => p.Nomenclatura.trim().toLowerCase() === norm &&
                    (excludeId === null || p.Id_Periodo !== Number(excludeId))
            );
            return found ? { ...found } : null;
        }),
        findActiveByDate: vi.fn(async (fechaISO) => {
            const matches = rows
                .filter((p) => p.Activo && p.Fecha_inicio <= fechaISO && p.Fecha_fin >= fechaISO)
                .sort((a, b) => b.Fecha_inicio.localeCompare(a.Fecha_inicio));
            return matches[0] ? { ...matches[0] } : null;
        }),
        findMostRecentActive: vi.fn(async () => {
            const matches = rows
                .filter((p) => p.Activo)
                .sort((a, b) => b.Fecha_fin.localeCompare(a.Fecha_fin) || b.Fecha_inicio.localeCompare(a.Fecha_inicio));
            return matches[0] ? { ...matches[0] } : null;
        }),
        countReferences: vi.fn(async (id) => {
            const refs = referencesMap[Number(id)] || { totalCursos: 0, totalAcademicos: 0, totalEstudiantes: 0 };
            return {
                ...refs,
                totalReferencias: (refs.totalCursos || 0) + (refs.totalAcademicos || 0) + (refs.totalEstudiantes || 0)
            };
        }),
        create: vi.fn(async (data) => {
            seq += 1;
            const nuevo = { Id_Periodo: seq, totalCursos: 0, ...data };
            rows.push(nuevo);
            return { ...nuevo };
        }),
        update: vi.fn(async (id, data) => {
            const idx = rows.findIndex((p) => p.Id_Periodo === Number(id));
            if (idx === -1) return null;
            rows[idx] = { ...rows[idx], ...data };
            return { ...rows[idx] };
        }),
        clearVigenciaExcept: vi.fn(async () => {}),
        deleteById: vi.fn(async (id) => {
            const before = rows.length;
            rows = rows.filter((p) => p.Id_Periodo !== Number(id));
            return before - rows.length;
        }),
        runInTransaction: vi.fn(async (fn) => await fn({ id: 'tx-mock' }))
    };
};

describe('Módulo Periodos Escolares - Dominio (reglas puras y VO)', () => {
    it('valida nomenclatura de 3 a 80 caracteres y recorta espacios', () => {
        expect(validarNomenclatura('  Ago-Ene 2027  ')).toBe('Ago-Ene 2027');
        expect(() => validarNomenclatura('AB')).toThrow(PeriodoValidacionError);
        expect(() => validarNomenclatura('A'.repeat(81))).toThrow(PeriodoValidacionError);
        expect(() => validarNomenclatura(null)).toThrow(PeriodoValidacionError);
    });

    it('valida fechas YYYY-MM-DD reales y exige Fecha_fin > Fecha_inicio', () => {
        expect(validarFechaISO('2026-02-01', 'Fecha_inicio')).toBe('2026-02-01');
        expect(() => validarFechaISO('2026-02-30', 'Fecha_inicio')).toThrow(PeriodoValidacionError);
        expect(() => validarFechaISO('01-02-2026', 'Fecha_inicio')).toThrow(PeriodoValidacionError);

        expect(validarRangoFechas('2026-02-01', '2026-07-31')).toEqual({
            Fecha_inicio: '2026-02-01',
            Fecha_fin: '2026-07-31'
        });
        expect(() => validarRangoFechas('2026-07-31', '2026-07-31')).toThrow(PeriodoValidacionError);
        expect(() => validarRangoFechas('2026-08-01', '2026-07-31')).toThrow(PeriodoValidacionError);
    });

    it('normaliza datos de creación y actualización sin vigencia manual', () => {
        expect(validarDatosCreacion({
            Nomenclatura: '  Feb-Jul 2027  ',
            Fecha_inicio: '2027-02-01',
            Fecha_fin: '2027-07-31',
            Activo: false
        })).toEqual({
            Nomenclatura: 'Feb-Jul 2027',
            Fecha_inicio: '2027-02-01',
            Fecha_fin: '2027-07-31',
            Es_Vigente: false,
            Activo: false
        });

        const actual = {
            Id_Periodo: 1,
            Nomenclatura: 'Feb-Jul 2026',
            Fecha_inicio: '2026-02-01',
            Fecha_fin: '2026-07-31',
            Activo: true,
            Es_Vigente: false
        };

        expect(validarDatosActualizacion(actual, { Activo: false })).toMatchObject({
            Activo: false,
            Es_Vigente: false
        });
    });

    it('resuelve vigencia automáticamente por rango de fechas o fallback más reciente', () => {
        const base = [
            { Id_Periodo: 1, Nomenclatura: 'Feb-Jul 2026', Fecha_inicio: '2026-02-01', Fecha_fin: '2026-07-31', Activo: true, Es_Vigente: true },
            { Id_Periodo: 2, Nomenclatura: 'Ago-Ene 2027', Fecha_inicio: '2026-08-01', Fecha_fin: '2027-01-31', Activo: true, Es_Vigente: false },
            { Id_Periodo: 3, Nomenclatura: 'Feb-Jul 2027', Fecha_inicio: '2027-02-01', Fecha_fin: '2027-07-31', Activo: false, Es_Vigente: false }
        ];

        expect(resolverPeriodoVigente(base, '2026-10-15')).toMatchObject({
            origen: ORIGEN_VIGENCIA.RANGO_FECHAS,
            periodo: { Id_Periodo: 2 }
        });

        expect(resolverPeriodoVigente(base, '2028-01-01')).toMatchObject({
            origen: ORIGEN_VIGENCIA.MAS_RECIENTE,
            periodo: { Id_Periodo: 2 }
        });

        const todosInactivos = base.map((p) => ({ ...p, Activo: false }));
        expect(resolverPeriodoVigente(todosInactivos, '2026-10-15')).toEqual({
            periodo: null,
            origen: null
        });
    });

    it('construye PeriodoEscolarDTO calculando vigencia efectiva respecto al ID vigente', () => {
        const dto = toPeriodoDTO(
            {
                Id_Periodo: 2,
                Nomenclatura: 'Ago-Ene 2027',
                Fecha_inicio: '2026-08-01',
                Fecha_fin: '2027-01-31',
                Es_Vigente: 0,
                Activo: 1,
                totalCursos: 5
            },
            { idPeriodoVigenteEfectivo: 2 }
        );
        expect(dto).toEqual({
            Id_Periodo: 2,
            Nomenclatura: 'Ago-Ene 2027',
            Fecha_inicio: '2026-08-01',
            Fecha_fin: '2027-01-31',
            Es_Vigente: true,
            Activo: true,
            esVigenteEfectivo: true,
            totalCursos: 5
        });
    });
});

describe('Módulo Periodos Escolares - Casos de uso', () => {
    let repo;
    let bitacora;
    let obtenerPeriodoVigenteUseCase;

    beforeEach(() => {
        repo = createInMemoryRepo(
            [
                {
                    Id_Periodo: 1,
                    Nomenclatura: 'Feb-Jul 2026',
                    Fecha_inicio: '2026-02-01',
                    Fecha_fin: '2026-07-31',
                    Es_Vigente: false,
                    Activo: true,
                    totalCursos: 2
                },
                {
                    Id_Periodo: 2,
                    Nomenclatura: 'Ago-Ene 2027',
                    Fecha_inicio: '2026-08-01',
                    Fecha_fin: '2027-01-31',
                    Es_Vigente: false,
                    Activo: true,
                    totalCursos: 5
                },
                {
                    Id_Periodo: 3,
                    Nomenclatura: 'Feb-Jul 2025',
                    Fecha_inicio: '2025-02-01',
                    Fecha_fin: '2025-07-31',
                    Es_Vigente: false,
                    Activo: false,
                    totalCursos: 0
                }
            ],
            {
                1: { totalCursos: 2, totalAcademicos: 0, totalEstudiantes: 0 },
                2: { totalCursos: 5, totalAcademicos: 2, totalEstudiantes: 10 },
                3: { totalCursos: 0, totalAcademicos: 0, totalEstudiantes: 0 }
            }
        );
        bitacora = { registrarAccion: vi.fn(async () => ({})) };
        obtenerPeriodoVigenteUseCase = new ObtenerPeriodoVigenteUseCase({ periodoRepository: repo });
    });

    it('ObtenerPeriodoVigenteUseCase determina vigencia por rango de fechas y luego por el activo más reciente', async () => {
        const resRango = await obtenerPeriodoVigenteUseCase.execute({ fechaReferencia: '2026-10-15' });
        expect(resRango.origen).toBe(ORIGEN_VIGENCIA.RANGO_FECHAS);
        expect(resRango.periodo.Id_Periodo).toBe(2);

        const resFallback = await obtenerPeriodoVigenteUseCase.execute({ fechaReferencia: '2029-05-01' });
        expect(resFallback.origen).toBe(ORIGEN_VIGENCIA.MAS_RECIENTE);
        expect(resFallback.periodo.Id_Periodo).toBe(2);
    });

    it('ListarPeriodosUseCase filtra por soloActivos/busqueda y marca esVigenteEfectivo', async () => {
        const useCase = new ListarPeriodosUseCase({ periodoRepository: repo, obtenerPeriodoVigenteUseCase });
        const res = await useCase.execute({ soloActivos: true, busqueda: '2027' });

        expect(res.periodoVigente.Id_Periodo).toBe(2);
        expect(res.periodos).toHaveLength(1);
        expect(res.periodos[0]).toMatchObject({
            Id_Periodo: 2,
            esVigenteEfectivo: true,
            totalCursos: 5
        });
    });

    it('ObtenerPeriodoPorIdUseCase retorna DTO o lanza 400/404', async () => {
        const useCase = new ObtenerPeriodoPorIdUseCase({ periodoRepository: repo, obtenerPeriodoVigenteUseCase });
        const dto = await useCase.execute(1);
        expect(dto.Id_Periodo).toBe(1);
        expect(dto.esVigenteEfectivo).toBe(false);

        await expect(useCase.execute('abc')).rejects.toThrow(PeriodoValidacionError);
        await expect(useCase.execute(999)).rejects.toThrow(PeriodoNoEncontradoError);
    });

    it('CrearPeriodoUseCase valida duplicados case-insensitive y registra bitácora sin vigencia manual', async () => {
        const useCase = new CrearPeriodoUseCase({
            periodoRepository: repo,
            obtenerPeriodoVigenteUseCase,
            bitacoraService: bitacora
        });

        await expect(useCase.execute({
            Nomenclatura: 'ago-ene 2027',
            Fecha_inicio: '2026-08-01',
            Fecha_fin: '2027-01-31'
        })).rejects.toThrow(PeriodoDuplicadoError);

        const res = await useCase.execute({
            Nomenclatura: 'Feb-Jul 2027',
            Fecha_inicio: '2027-02-01',
            Fecha_fin: '2027-07-31'
        }, { numeroPersonal: 'ADMIN01' });

        expect(res.periodo.Id_Periodo).toBe(4);
        expect(res.periodo.esVigenteEfectivo).toBe(false);
        expect(res.periodoVigente.Id_Periodo).toBe(2);
        expect(bitacora.registrarAccion).toHaveBeenCalledTimes(1);
    });

    it('ActualizarPeriodoUseCase valida duplicados de nomenclatura y actualiza fechas correctamente', async () => {
        const useCase = new ActualizarPeriodoUseCase({
            periodoRepository: repo,
            obtenerPeriodoVigenteUseCase,
            bitacoraService: bitacora
        });

        await expect(useCase.execute(1, { Nomenclatura: 'AGO-ENE 2027' })).rejects.toThrow(PeriodoDuplicadoError);

        const res = await useCase.execute(1, {
            Nomenclatura: 'Feb-Jul 2026 Mod'
        }, { numeroPersonal: 'ADMIN01' });

        expect(res.periodo.Nomenclatura).toBe('Feb-Jul 2026 Mod');
        expect(res.periodoVigente.Id_Periodo).toBe(2);
    });

    it('CambiarEstadoPeriodoUseCase recalcula periodo vigente al desactivar el activo en curso y permite reactivar', async () => {
        const useCase = new CambiarEstadoPeriodoUseCase({
            periodoRepository: repo,
            obtenerPeriodoVigenteUseCase,
            bitacoraService: bitacora
        });

        await expect(useCase.execute(2, { Activo: 'si' })).rejects.toThrow(PeriodoValidacionError);

        const desactivado = await useCase.execute(2, { Activo: false }, { numeroPersonal: 'ADMIN01' });
        expect(desactivado.periodo.Activo).toBe(false);
        expect(desactivado.periodo.esVigenteEfectivo).toBe(false);
        expect(desactivado.periodoVigente.Id_Periodo).toBe(1);

        const activado = await useCase.execute(3, { Activo: true }, { numeroPersonal: 'ADMIN01' });
        expect(activado.periodo.Activo).toBe(true);
    });

    it('EliminarPeriodoUseCase elimina físicamente sin referencias, lanza 409 con referencias y desactiva si se solicita', async () => {
        const useCase = new EliminarPeriodoUseCase({
            periodoRepository: repo,
            obtenerPeriodoVigenteUseCase,
            bitacoraService: bitacora
        });

        const eliminado = await useCase.execute(3, { numeroPersonal: 'ADMIN01' });
        expect(eliminado).toMatchObject({
            modo: 'eliminado',
            idPeriodoEliminado: 3
        });
        expect(repo.rows().find((p) => p.Id_Periodo === 3)).toBeUndefined();

        await expect(useCase.execute(2)).rejects.toThrow(PeriodoEnUsoError);
        try {
            await useCase.execute(2);
        } catch (err) {
            expect(err.statusCode).toBe(409);
            expect(err.tieneReferencias).toBe(true);
            expect(err.totalCursos).toBe(5);
        }

        const desactivado = await useCase.execute(2, {
            desactivarSiReferenciado: true,
            numeroPersonal: 'ADMIN01'
        });
        expect(desactivado).toMatchObject({
            modo: 'desactivado',
            periodo: {
                Id_Periodo: 2,
                Activo: false,
                esVigenteEfectivo: false
            }
        });
        expect(desactivado.periodoVigente.Id_Periodo).toBe(1);
    });
});
