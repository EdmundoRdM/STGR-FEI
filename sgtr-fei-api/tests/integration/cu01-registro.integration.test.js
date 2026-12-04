import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import sequelize from '../../src/config/database.js';
import {
    CUENTAS,
    apiAs,
    crearBorradorCompleto,
    loginAs,
    resetTestDatabase
} from '../helpers/apiTestHelpers.js';

describe('ENT-02 Bloque API: CU-01 Registro de borradores, RN-01, RN-02 y Participantes Externos (CP05–CP13)', () => {
    let tokenProfesor;
    let tokenProfesorSinGrupo;
    let idTrabajoEquipo;

    beforeAll(async () => {
        resetTestDatabase();
        await sequelize.authenticate();
        const prof = await loginAs(CUENTAS.PROFESOR_GRUPOS);
        const profSinGrupo = await loginAs(CUENTAS.PROFESOR_SIN_GRUPO);
        tokenProfesor = prof.token;
        tokenProfesorSinGrupo = profSinGrupo.token;
    });

    afterAll(async () => {
        await sequelize.close();
    });

    it('CP05 [CU-01 FN]: registra borrador individual válido con agenda libre, estudiante, comité e historial inicial', async () => {
        const { resCrear, trabajo } = await crearBorradorCompleto({
            token: tokenProfesor,
            trabajo: {
                Titulo: 'Sistema de apoyo a tutorías FEI',
                Id_Carrera: 1,
                Modalidad: 'Tesis',
                Fecha: '2026-12-10',
                Hora_inicio: '10:00',
                Hora_fin: '11:00',
                Id_Lugar: 1
            },
            matriculas: ['zs22010004'],
            academicos: [
                { Numero_Personal: '0016', Id_rol: 1 },
                { Numero_Personal: '0007', Id_rol: 6 }
            ]
        });

        expect(resCrear.status).toBe(201);
        expect(trabajo.Id_Estado).toBe(1);
        const estadoNombre = (trabajo.EstadoLista || trabajo.EstadoListum)?.EstadoNombre;
        expect(estadoNombre).toBe('Borrador');
        expect(trabajo.Resultado).toBe('Pendiente');
        expect(trabajo.Tomo).toBeNull();
        expect(trabajo.Folio).toBeNull();
        expect(trabajo.EstudianteTrabajos).toHaveLength(1);
        expect(trabajo.EstudianteTrabajos[0].Matricula).toBe('zs22010004');
        expect(trabajo.ParticipantesTrabajos).toHaveLength(2);
        expect(trabajo.EstadoTrabajoRecepcionals.length).toBeGreaterThanOrEqual(1);
    });

    it('CP06 [CU-01 FN]: registra trabajo en equipo con dos estudiantes sin duplicar relaciones', async () => {
        const { resCrear, trabajo, idTrabajo } = await crearBorradorCompleto({
            token: tokenProfesor,
            trabajo: {
                Titulo: 'Plataforma colaborativa de proyectos FEI',
                Id_Carrera: 1,
                Modalidad: 'Tesis',
                Fecha: '2026-12-10',
                Hora_inicio: '12:00',
                Hora_fin: '13:00',
                Id_Lugar: 2
            },
            matriculas: ['zs22010005', 'zs22010006'],
            academicos: [{ Numero_Personal: '0016', Id_rol: 1 }]
        });

        idTrabajoEquipo = idTrabajo;
        expect(resCrear.status).toBe(201);
        expect(trabajo.Id_Estado).toBe(1);
        const matriculas = trabajo.EstudianteTrabajos.map((e) => e.Matricula).sort();
        expect(matriculas).toEqual(['zs22010005', 'zs22010006']);

        const resChecklist = await apiAs(tokenProfesor).get(`/api/trabajos/${idTrabajo}/documentos`);
        expect(resChecklist.status).toBe(200);
        expect(resChecklist.body.totalDocumentosRequeridos).toBe(10);
        expect(resChecklist.body.estudiantes).toHaveLength(2);
    });

    it('CP08 [CU-01 FA-02a]: rechaza registro con campos obligatorios incompletos y permite guardar al completarlos', async () => {
        const client = apiAs(tokenProfesor);

        const resSinTitulo = await client.post('/api/trabajos', {
            Titulo: '',
            Modalidad: 'Tesis',
            Id_Carrera: 1
        });
        expect(resSinTitulo.status).toBe(400);

        const resSinCarrera = await client.post('/api/trabajos', {
            Titulo: 'Trabajo incompleto sin carrera',
            Modalidad: 'Tesis'
        });
        expect(resSinCarrera.status).toBe(400);

        const { resCrear, trabajo } = await crearBorradorCompleto({
            token: tokenProfesor,
            trabajo: {
                Titulo: 'Sistema completo tras corrección CP08',
                Id_Carrera: 1,
                Modalidad: 'Tesis',
                Fecha: '2026-12-11',
                Hora_inicio: '10:00',
                Hora_fin: '11:00',
                Id_Lugar: 4
            },
            matriculas: ['zs22010007'],
            academicos: [{ Numero_Personal: '0016', Id_rol: 1 }]
        });

        expect(resCrear.status).toBe(201);
        expect(trabajo.Titulo).toBe('Sistema completo tras corrección CP08');
    });

    it('CP09 [CU-01 FA-02b RN-02]: bloquea empalme de horario en el mismo recinto (Auditorio FEI) aunque sea otra carrera y permite horario libre', async () => {
        const client = apiAs(tokenProfesor);

        const resEmpalme = await client.post('/api/trabajos', {
            Titulo: 'Defensa empalmada Ciencia de Datos',
            Id_Carrera: 2,
            Modalidad: 'Tesis',
            Fecha: '2026-12-10',
            Hora_inicio: '10:30',
            Hora_fin: '11:30',
            Id_Lugar: 1
        });
        expect(resEmpalme.status).toBe(400);
        expect(JSON.stringify(resEmpalme.body)).toMatch(/Conflicto de espacio|reservado/i);

        const { resCrear } = await crearBorradorCompleto({
            token: tokenProfesor,
            trabajo: {
                Titulo: 'Defensa libre Ciencia de Datos',
                Id_Carrera: 2,
                Modalidad: 'Tesis',
                Fecha: '2026-12-10',
                Hora_inicio: '11:00',
                Hora_fin: '12:00',
                Id_Lugar: 1
            },
            matriculas: ['zs22020004'],
            academicos: [{ Numero_Personal: '0016', Id_rol: 1 }]
        });
        expect(resCrear.status).toBe(201);
    });

    it('CP10 [CU-01 FA-02c RN-02]: bloquea defensa simultánea de la misma carrera en recinto distinto (Salon Murales) y permite horario libre', async () => {
        const client = apiAs(tokenProfesor);

        const resCarreraSimultanea = await client.post('/api/trabajos', {
            Titulo: 'Segunda defensa simultánea de Ing. de Software',
            Id_Carrera: 1,
            Modalidad: 'Tesis',
            Fecha: '2026-12-10',
            Hora_inicio: '10:00',
            Hora_fin: '11:00',
            Id_Lugar: 3
        });
        expect(resCarreraSimultanea.status).toBe(400);
        expect(JSON.stringify(resCarreraSimultanea.body)).toMatch(/Conflicto de carrera simultánea|misma carrera/i);

        const resLibre = await client.post('/api/trabajos', {
            Titulo: 'Defensa Ing. de Software horario libre tarde',
            Id_Carrera: 1,
            Modalidad: 'Tesis',
            Fecha: '2026-12-10',
            Hora_inicio: '14:00',
            Hora_fin: '15:00',
            Id_Lugar: 3
        });
        expect(resLibre.status).toBe(201);
    });

    it('CP11 [CU-01 FA-03a]: da de alta a un participante externo válido y lo asigna como Sinodal a un trabajo', async () => {
        const client = apiAs(tokenProfesor);

        const resExterno = await client.post('/api/participantes-externos', {
            Nombre: 'Laura',
            ApellidoP: 'Sánchez',
            ApellidoM: 'Ruiz',
            CorreoElectronico: 'laura.sanchez@inah.mx',
            Institucion: 'INAH Veracruz'
        });
        expect(resExterno.status).toBe(201);
        const idExt = resExterno.body.Id_ParticipanteExt;
        expect(idExt).toBeTruthy();

        const resAsignar = await client.post('/api/participantes-externos/asignar', {
            Id_TrabajoR: idTrabajoEquipo,
            Id_ParticipanteExt: idExt,
            Id_rol: 6
        });
        expect(resAsignar.status).toBe(201);
    });

    it('CP12 [CU-01 FA-03b]: impide registrar participante externo con correo ya existente (dr.mendoza@cinvestav.mx)', async () => {
        const resDuplicado = await apiAs(tokenProfesor).post('/api/participantes-externos', {
            Nombre: 'Arturo',
            ApellidoP: 'Mendoza',
            CorreoElectronico: 'dr.mendoza@cinvestav.mx',
            Institucion: 'CINVESTAV'
        });
        expect(resDuplicado.status).toBe(400);
        expect(JSON.stringify(resDuplicado.body)).toMatch(/ya existe|correo/i);
    });

    it('CP13 [CU-01 RN-01]: bloquea (403) el registro de borradores a un profesor sin grupo activo de ER (edbenitez@uv.mx)', async () => {
        const resBloqueo = await apiAs(tokenProfesorSinGrupo).post('/api/trabajos', {
            Titulo: 'Intento sin grupo activo',
            Id_Carrera: 1,
            Modalidad: 'Tesis'
        });
        expect(resBloqueo.status).toBe(403);
        expect(JSON.stringify(resBloqueo.body)).toMatch(/grupos de Experiencia Recepcional|asignados/i);
    });
});
