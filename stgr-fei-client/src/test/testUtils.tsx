import type { ReactElement } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { User } from '@/domain/models/auth.types';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

export function renderWithQueryAndRouter(
  ui: ReactElement,
  {
    route = '/',
    queryClient = createTestQueryClient(),
    ...options
  }: { route?: string; queryClient?: QueryClient } & Omit<RenderOptions, 'wrapper'> = {}
) {
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </QueryClientProvider>,
      options
    ),
  };
}

export const profesorUserFixture: User = {
  numeroPersonal: '0016',
  nombre: 'Mtro. Profesor Prueba UV',
  correo: 'docente.random@uv.mx',
  rol: 'Profesor',
  rolNormalizado: 'PROFESOR',
  tipoUsuario: 'Academico',
  idRol: null,
  idCarrera: 1,
};

export const secretariaGrupoUserFixture: User = {
  numeroPersonal: 'SEC_0001',
  nombre: 'Patricia Morales Ramos',
  correo: 'secretaria.fei@uv.mx',
  rol: 'Secretaria de Grupo',
  rolNormalizado: 'SECRETARIA_GRUPO',
  tipoUsuario: 'SecretariaGrupo',
};

export const trabajoBorradorFixture: TrabajoRecepcional = {
  Id_TrabajoR: 112,
  Titulo: 'Diseño de un sistema de Business Intelligence para la toma de decisiones directivas en la FEI',
  Modalidad: 'Práctico Técnico',
  Id_Carrera: 4,
  Id_Lugar: 2,
  Fecha_defensa: '2026-12-12T10:00:00.000Z',
  Fecha_fin_defensa: '2026-12-12T11:00:00.000Z',
  Id_Estado: 1,
  Tomo: null,
  Folio: null,
  Resultado: 'Pendiente',
  Carrera: { Id_Carrera: 4, NombreCarrera: 'Tecnologías de la Información' },
  EstadoLista: { Id_Estado: 1, EstadoNombre: 'Borrador' },
  EstudianteTrabajos: [
    {
      Id_EstudianteTrabajo: 12,
      Id_TrabajoR: 112,
      Matricula: 'zs21040003',
      Estudiante: {
        Matricula: 'zs21040003',
        NombreCompleto: 'Estudiante Prueba TI',
        CorreoInstitucional: 'zs21040003@estudiantes.uv.mx',
      },
    },
  ],
  ParticipantesTrabajos: [
    { Id_Participacion: 1, Id_TrabajoR: 112, Numero_Personal: '0005', Id_rol: 1 },
    { Id_Participacion: 2, Id_TrabajoR: 112, Numero_Personal: '0007', Id_rol: 4 },
    { Id_Participacion: 3, Id_TrabajoR: 112, Numero_Personal: '0008', Id_rol: 5 },
  ],
};

export const trabajoValidadoFixture: TrabajoRecepcional = {
  Id_TrabajoR: 114,
  Titulo: 'Análisis de supervivencia multivariado para la estimación de riesgos',
  Modalidad: 'Tesis',
  Id_Carrera: 5,
  Id_Lugar: 3,
  Fecha_defensa: '2026-07-22T11:30:00.000Z',
  Id_Estado: 4,
  Tomo: 1,
  Folio: 2,
  Numero_Folio: 2,
  Resultado: 'Pendiente',
  Carrera: { Id_Carrera: 5, NombreCarrera: 'Estadística' },
  EstadoLista: { Id_Estado: 4, EstadoNombre: 'Validado' },
};

export const trabajoFinalizadoFixture: TrabajoRecepcional = {
  Id_TrabajoR: 101,
  Titulo: 'Sistema web para la gestión y seguimiento de residencias profesionales en la FEI',
  Modalidad: 'Práctico Técnico',
  Id_Carrera: 1,
  Id_Lugar: 1,
  Fecha_defensa: '2026-06-15T10:00:00.000Z',
  Id_Estado: 5,
  Tomo: 1,
  Folio: 1,
  Numero_Folio: 1,
  Resultado: 'APROBADA POR UNANIMIDAD',
  Carrera: { Id_Carrera: 1, NombreCarrera: 'Ingeniería de Software' },
  EstadoLista: { Id_Estado: 5, EstadoNombre: 'Finalizado' },
};
