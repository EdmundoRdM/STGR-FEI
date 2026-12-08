import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import * as AuthContextModule from '@/context/AuthContext';
import { HistorialView } from '@/presentation/views/historial/HistorialView';
import { TrabajosToolbar } from '@/presentation/views/profesor/components/TrabajosToolbar';
import { historialService } from '@/services/trabajos/historialService';
import type { HistorialOpcionesResponse } from '@/domain/models/historial.types';
import {
  createTestQueryClient,
  profesorUserFixture,
  trabajoFinalizadoFixture,
  trabajoValidadoFixture,
} from '@/test/testUtils';

const opcionesProfesorMock: HistorialOpcionesResponse = {
  alcanceRol: {
    rol: 'PROFESOR',
    alcanceTipo: 'PROFESOR',
    idCarreraRestringida: null,
    nombreCarreraRestringida: null,
    soloGruposPropios: true,
    puedeVerBorradores: true,
  },
  periodoActual: {
    Id_Periodo: 2,
    Nomenclatura: 'Ago-Ene 2027',
    Fecha_inicio: '2026-08-01',
    Fecha_fin: '2027-01-31',
  },
  periodos: [
    {
      Id_Periodo: 2,
      Nomenclatura: 'Ago-Ene 2027',
      Fecha_inicio: '2026-08-01',
      Fecha_fin: '2027-01-31',
      esActual: true,
    },
    {
      Id_Periodo: 1,
      Nomenclatura: 'Feb-Jul 2026',
      Fecha_inicio: '2026-02-01',
      Fecha_fin: '2026-07-31',
      esActual: false,
    },
  ],
  carreras: [
    { Id_Carrera: 1, NombreCarrera: 'Ingeniería de Software' },
    { Id_Carrera: 2, NombreCarrera: 'Ciencia de Datos' },
  ],
  grupos: [
    {
      Id_Curso: 1,
      NRC: '84920',
      Nombre: 'Experiencia Recepcional',
      Seccion: 1,
      Id_Periodo: 1,
      PeriodoNomenclatura: 'Feb-Jul 2026',
      Id_Carrera: 1,
      NombreCarrera: 'Ingeniería de Software',
    },
  ],
  profesores: [
    {
      Numero_Personal: '0007',
      Nombre: 'José Fabián',
      ApellidoP: 'Muñoz',
      ApellidoM: 'Portilla',
      NombreCompleto: 'Mtro. José Fabián Muñoz Portilla',
    },
  ],
  rolesParticipacion: [
    { Id_rol: 1, NombreRol: 'Director' },
    { Id_rol: 3, NombreRol: 'Presidente' },
  ],
  modalidades: ['Monografía', 'Práctico Técnico', 'Tesis', 'Tesina'],
  estados: [
    { Id_Estado: 1, EstadoNombre: 'Borrador' },
    { Id_Estado: 5, EstadoNombre: 'Finalizado' },
  ],
};

describe('Módulo Historial: navegación desde barra de estados, alcance por rol y filtros combinables', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('ubica el botón Historial a la derecha junto a los filtros por estado y navega hacia /historial', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: profesorUserFixture,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });
    vi.spyOn(historialService, 'getOpcionesFiltros').mockResolvedValue(opcionesProfesorMock);
    vi.spyOn(historialService, 'getTrabajosHistorial').mockResolvedValue({
      trabajos: [trabajoFinalizadoFixture],
      total: 1,
    });

    const queryClient = createTestQueryClient();
    await act(async () => {
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <Routes>
              <Route
                path="/dashboard"
                element={
                  <TrabajosToolbar
                    searchTerm=""
                    onSearchChange={vi.fn()}
                    statusFilter="todos"
                    onStatusFilterChange={vi.fn()}
                    statusCounts={{
                      todos: 1,
                      borrador: 0,
                      en_recepcion: 0,
                      pendiente_validacion: 0,
                      validado: 0,
                      finalizado: 1,
                    }}
                    canSeeBorradores={true}
                    onRefresh={vi.fn()}
                    userCanRegistrar={true}
                    onRegistrar={vi.fn()}
                  />
                }
              />
              <Route path="/historial" element={<HistorialView />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      );
    });

    const tablistEstados = screen.getByRole('tablist', {
      name: /filtrar trabajos por estado/i,
    });
    const botonHistorial = screen.getByRole('button', { name: /^historial$/i });
    expect(botonHistorial.parentElement).toBe(tablistEstados.parentElement);
    expect(botonHistorial.className).toContain('ml-auto');

    fireEvent.click(botonHistorial);

    await waitFor(() => {
      expect(screen.getByText('Módulo de Historial')).toBeInTheDocument();
    });
    expect(
      await screen.findByText(trabajoFinalizadoFixture.Titulo)
    ).toBeInTheDocument();
  });

  it('oculta el filtro de profesor para Profesor y permite combinar filtros para roles con alcance ampliado', async () => {
    const secretariaGrupoMock = {
      ...profesorUserFixture,
      rol: 'Secretaria de Grupo',
      rolNormalizado: 'SECRETARIA_GRUPO' as const,
      tipoUsuario: 'SecretariaGrupo' as const,
    };

    const opcionesSecretariaMock: HistorialOpcionesResponse = {
      ...opcionesProfesorMock,
      alcanceRol: {
        rol: 'SECRETARIA_GRUPO',
        alcanceTipo: 'SIN_RESTRICCION',
        idCarreraRestringida: null,
        nombreCarreraRestringida: null,
        soloGruposPropios: false,
        puedeVerBorradores: true,
      },
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: secretariaGrupoMock,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });
    vi.spyOn(historialService, 'getOpcionesFiltros').mockResolvedValue(opcionesSecretariaMock);
    const getHistorialSpy = vi
      .spyOn(historialService, 'getTrabajosHistorial')
      .mockResolvedValue({
        trabajos: [trabajoFinalizadoFixture, trabajoValidadoFixture],
        total: 2,
      });

    const queryClient = createTestQueryClient();
    const { unmount } = await act(async () =>
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/historial']}>
            <Routes>
              <Route path="/historial" element={<HistorialView />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      )
    );

    await waitFor(() => {
      expect(screen.getByText('Todos los grupos (1)')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('Periodo específico'));
    fireEvent.change(screen.getByLabelText(/año de inicio/i), {
      target: { value: '2025' },
    });
    fireEvent.change(screen.getByLabelText(/año de fin/i), {
      target: { value: '2026' },
    });

    fireEvent.click(screen.getByLabelText(/feb-jul 2026/i));
    fireEvent.click(screen.getByLabelText('Práctico Técnico'));

    fireEvent.click(screen.getByText('Todos los profesores'));
    fireEvent.click(await screen.findByText('Mtro. José Fabián Muñoz Portilla'));

    fireEvent.change(
      screen.getByPlaceholderText(/buscar por alumno, matrícula, título, profesor/i),
      { target: { value: 'residencias' } }
    );

    await waitFor(() => {
      expect(getHistorialSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({
          anioInicio: 2025,
          anioFin: 2026,
          Id_Periodos: [1],
          Modalidades: ['Práctico Técnico'],
          Numero_Personal_Profesor: '0007',
          busqueda: 'residencias',
        })
      );
    });

    unmount();

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: profesorUserFixture,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });
    vi.spyOn(historialService, 'getOpcionesFiltros').mockResolvedValue(opcionesProfesorMock);

    const queryClientProf = createTestQueryClient();
    await act(async () => {
      render(
        <QueryClientProvider client={queryClientProf}>
          <MemoryRouter initialEntries={['/historial']}>
            <Routes>
              <Route path="/historial" element={<HistorialView />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Todos mis grupos (1)')).toBeInTheDocument();
    });
    expect(screen.queryByText('Todos los profesores')).not.toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('Buscar por alumno, matrícula, título, modalidad o folio...')
    ).toBeInTheDocument();
  });

  it('muestra alerta accesible cuando el año de inicio es mayor al año de fin al actualizar búsqueda', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: profesorUserFixture,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });
    vi.spyOn(historialService, 'getOpcionesFiltros').mockResolvedValue(opcionesProfesorMock);
    vi.spyOn(historialService, 'getTrabajosHistorial').mockResolvedValue({
      trabajos: [],
      total: 0,
    });

    const queryClient = createTestQueryClient();
    await act(async () => {
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/historial']}>
            <Routes>
              <Route path="/historial" element={<HistorialView />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      );
    });

    fireEvent.click(screen.getByLabelText('Periodo específico'));
    fireEvent.change(screen.getByLabelText(/año de inicio/i), {
      target: { value: '2027' },
    });
    fireEvent.change(screen.getByLabelText(/año de fin/i), {
      target: { value: '2025' },
    });

    fireEvent.click(screen.getByRole('button', { name: /actualizar búsqueda/i }));

    expect(
      await screen.findByText('El año de inicio no puede ser mayor que el año de fin.')
    ).toBeInTheDocument();
  });

  it('refleja alcance sin restricciones para Secretaría de Grupo y alcance por carrera para Coordinador', async () => {
    const secretariaGrupoMock = {
      ...profesorUserFixture,
      rol: 'Secretaria de Grupo',
      rolNormalizado: 'SECRETARIA_GRUPO' as const,
      tipoUsuario: 'SecretariaGrupo' as const,
    };

    const opcionesSinRestriccionMock: HistorialOpcionesResponse = {
      ...opcionesProfesorMock,
      alcanceRol: {
        rol: 'SECRETARIA_GRUPO',
        alcanceTipo: 'SIN_RESTRICCION',
        idCarreraRestringida: null,
        nombreCarreraRestringida: null,
        soloGruposPropios: false,
        puedeVerBorradores: true,
      },
      carreras: [
        { Id_Carrera: 1, NombreCarrera: 'Ingeniería de Software' },
        { Id_Carrera: 2, NombreCarrera: 'Ciencia de Datos' },
        { Id_Carrera: 3, NombreCarrera: 'Ingeniería de Ciberseguridad' },
      ],
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: secretariaGrupoMock,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });
    vi.spyOn(historialService, 'getOpcionesFiltros').mockResolvedValue(opcionesSinRestriccionMock);
    vi.spyOn(historialService, 'getTrabajosHistorial').mockResolvedValue({
      trabajos: [trabajoFinalizadoFixture],
      total: 1,
    });

    const queryClient = createTestQueryClient();
    const { unmount } = await act(async () =>
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/historial']}>
            <Routes>
              <Route path="/historial" element={<HistorialView />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      )
    );

    await waitFor(() => {
      expect(screen.getByText('Todos los grupos (1)')).toBeInTheDocument();
    });
    expect(screen.getByRole('tab', { name: /en borrador/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Ingeniería de Ciberseguridad')).toBeInTheDocument();

    unmount();

    const coordinadorMock = {
      ...profesorUserFixture,
      rol: 'Coordinador Académico',
      rolNormalizado: 'COORDINADOR_ACADEMICO' as const,
      idCarrera: 3,
    };

    const opcionesCoordinadorMock: HistorialOpcionesResponse = {
      ...opcionesProfesorMock,
      alcanceRol: {
        rol: 'COORDINADOR_ACADEMICO',
        alcanceTipo: 'CARRERA_GRUPOS',
        idCarreraRestringida: 3,
        nombreCarreraRestringida: 'Ingeniería de Ciberseguridad',
        soloGruposPropios: false,
        puedeVerBorradores: true,
      },
      carreras: [{ Id_Carrera: 3, NombreCarrera: 'Ingeniería de Ciberseguridad' }],
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: coordinadorMock,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });
    vi.spyOn(historialService, 'getOpcionesFiltros').mockResolvedValue(opcionesCoordinadorMock);

    const queryClientCoord = createTestQueryClient();
    await act(async () => {
      render(
        <QueryClientProvider client={queryClientCoord}>
          <MemoryRouter initialEntries={['/historial']}>
            <Routes>
              <Route path="/historial" element={<HistorialView />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Todos los grupos de la carrera (1)')).toBeInTheDocument();
    });
    expect(screen.getByText('Ingeniería de Ciberseguridad')).toBeInTheDocument();
  });
});
