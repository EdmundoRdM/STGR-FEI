import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';

import * as AuthContextModule from '@/context/AuthContext';
import type { User } from '@/domain/models/auth.types';
import type { GrupoClaseAdmin } from '@/domain/models/curso.types';
import type { PeriodoEscolarDTO } from '@/domain/models/periodo.types';
import { ApiClientError } from '@/services/api/apiClient';
import { academicoService } from '@/services/academicos/academicoService';
import { cursoService } from '@/services/cursos/cursoService';
import { estudianteService } from '@/services/estudiantes/estudianteService';
import { periodoService } from '@/services/periodos/periodoService';
import { GruposClaseSubmodule } from '@/presentation/views/admin/submodules/GruposClaseSubmodule';
import { renderWithQueryAndRouter } from '@/test/testUtils';

const adminUserFixture: User = {
  numeroPersonal: 'ADMIN01',
  nombre: 'Administrador General FEI',
  correo: 'admin@uv.mx',
  rol: 'Administrador',
  rolNormalizado: 'ADMIN',
  tipoUsuario: 'Academico',
  idRol: 1,
};

const periodoVigenteInicial: PeriodoEscolarDTO = {
  Id_Periodo: 2,
  Nomenclatura: 'Ago-Ene 2027',
  Fecha_inicio: '2026-08-01',
  Fecha_fin: '2027-01-31',
  Es_Vigente: true,
  Activo: true,
  esVigenteEfectivo: true,
  totalCursos: 2,
};

const periodoActivoSecundario: PeriodoEscolarDTO = {
  Id_Periodo: 3,
  Nomenclatura: 'Feb-Jul 2027',
  Fecha_inicio: '2027-02-01',
  Fecha_fin: '2027-07-31',
  Es_Vigente: false,
  Activo: true,
  esVigenteEfectivo: false,
  totalCursos: 0,
};

const periodoInactivoFixture: PeriodoEscolarDTO = {
  Id_Periodo: 1,
  Nomenclatura: 'Feb-Jul 2026',
  Fecha_inicio: '2026-02-01',
  Fecha_fin: '2026-07-31',
  Es_Vigente: false,
  Activo: false,
  esVigenteEfectivo: false,
  totalCursos: 3,
};

const grupoMock: GrupoClaseAdmin = {
  curso: {
    Id_Curso: 10,
    NRC: '45901',
    Nombre: 'Experiencia Recepcional',
    Seccion: 1,
    Id_Periodo: 2,
    Id_Carrera: 1,
  },
  carrera: { Id_Carrera: 1, NombreCarrera: 'Ingeniería de Software' },
  periodo: periodoVigenteInicial,
  profesor: null,
  profesoresAsignados: [],
  estudiantes: [],
};

describe('GruposClaseSubmodule — Gestión integral de Periodos Escolares', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: adminUserFixture,
      token: 'fake-token',
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    } as any);

    vi.spyOn(toast, 'success').mockImplementation(() => '');
    vi.spyOn(toast, 'error').mockImplementation(() => '');

    vi.spyOn(cursoService, 'getCursosConDetalles').mockResolvedValue([grupoMock]);
    vi.spyOn(cursoService, 'getPeriodos').mockResolvedValue([
      periodoVigenteInicial,
      periodoActivoSecundario,
      periodoInactivoFixture,
    ]);
    vi.spyOn(cursoService, 'getPeriodoActual').mockResolvedValue(periodoVigenteInicial);
    vi.spyOn(academicoService, 'getAcademicos').mockResolvedValue([]);
    vi.spyOn(estudianteService, 'getEstudiantes').mockResolvedValue([]);
  });

  it('muestra el periodo vigente calculado por fechas y no muestra opciones manuales de marcar vigencia', async () => {
    vi.spyOn(periodoService, 'listar').mockResolvedValue({
      periodos: [periodoVigenteInicial, periodoActivoSecundario, periodoInactivoFixture],
      periodoVigente: periodoVigenteInicial,
    });
    vi.spyOn(periodoService, 'obtenerVigente').mockResolvedValue({
      periodo: periodoVigenteInicial,
      origen: 'RANGO_FECHAS',
    });

    renderWithQueryAndRouter(<GruposClaseSubmodule />);

    await waitFor(() => {
      expect(screen.getAllByText('Ago-Ene 2027').length).toBeGreaterThan(0);
      expect(screen.getByText('Vigente por rango de fechas')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Gestionar Periodos$/i }));

    await waitFor(() => {
      expect(screen.getByText('Periodo Vigente: Ago-Ene 2027')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /Marcar como vigente/i })).not.toBeInTheDocument();
    expect(screen.getByText('Feb-Jul 2027')).toBeInTheDocument();
    expect(screen.getByText('Feb-Jul 2026')).toBeInTheDocument();
    expect(screen.getByText('3 grupos')).toBeInTheDocument();
    expect(screen.getByText('2 grupos')).toBeInTheDocument();
    expect(screen.getByText('0 grupos')).toBeInTheDocument();

    const filterSelect = screen.getByLabelText('Filtrar periodos por estado');
    fireEvent.change(filterSelect, { target: { value: 'inactivos' } });
    expect(screen.queryByText('Feb-Jul 2027')).not.toBeInTheDocument();
    expect(screen.getByText('Feb-Jul 2026')).toBeInTheDocument();

    fireEvent.change(filterSelect, { target: { value: 'todos' } });
    const searchInput = screen.getByLabelText('Buscar periodo escolar');
    fireEvent.change(searchInput, { target: { value: '2027' } });
    expect(screen.queryByText('Feb-Jul 2026')).not.toBeInTheDocument();
    expect(screen.getByText('Feb-Jul 2027')).toBeInTheDocument();
  });

  it('valida el formulario de alta sin opción de marcar vigencia manual, crea el periodo y actualiza Grupos de Clase', async () => {
    const nuevoPeriodo: PeriodoEscolarDTO = {
      Id_Periodo: 4,
      Nomenclatura: 'Ago-Ene 2028',
      Fecha_inicio: '2027-08-01',
      Fecha_fin: '2028-01-31',
      Es_Vigente: false,
      Activo: true,
      esVigenteEfectivo: false,
      totalCursos: 0,
    };

    const listarSpy = vi
      .spyOn(periodoService, 'listar')
      .mockResolvedValueOnce({
        periodos: [periodoVigenteInicial, periodoActivoSecundario],
        periodoVigente: periodoVigenteInicial,
      })
      .mockResolvedValue({
        periodos: [nuevoPeriodo, periodoVigenteInicial, periodoActivoSecundario],
        periodoVigente: periodoVigenteInicial,
      });

    vi.spyOn(periodoService, 'obtenerVigente').mockResolvedValue({
      periodo: periodoVigenteInicial,
      origen: 'RANGO_FECHAS',
    });

    const crearSpy = vi.spyOn(periodoService, 'crear').mockResolvedValue({
      mensaje: 'Periodo creado correctamente',
      periodo: nuevoPeriodo,
      periodoVigente: periodoVigenteInicial,
    });

    renderWithQueryAndRouter(<GruposClaseSubmodule />);

    fireEvent.click(screen.getByRole('button', { name: /Gestionar Periodos/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Nuevo Periodo/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Nuevo Periodo/i }));
    const dialog = screen.getByRole('dialog');

    expect(
      within(dialog).queryByLabelText(/Marcar como periodo escolar vigente/i)
    ).not.toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Nomenclatura/i), {
      target: { value: 'AB' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Fecha de Inicio/i), {
      target: { value: '2027-08-01' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Fecha de Fin/i), {
      target: { value: '2027-07-01' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Crear Periodo/i }));

    expect(within(dialog).getByText(/al menos 3 caracteres/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/posterior a la fecha de inicio/i)).toBeInTheDocument();
    expect(crearSpy).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/Nomenclatura/i), {
      target: { value: 'Ago-Ene 2028' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Fecha de Fin/i), {
      target: { value: '2028-01-31' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Crear Periodo/i }));

    await waitFor(() => {
      expect(crearSpy).toHaveBeenCalledWith({
        Nomenclatura: 'Ago-Ene 2028',
        Fecha_inicio: '2027-08-01',
        Fecha_fin: '2028-01-31',
        Activo: true,
      });
    });

    await waitFor(() => {
      expect(listarSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
    });

    fireEvent.click(screen.getByRole('button', { name: /^Grupos de Clase \(/i }));
    const periodoSelect = screen.getByLabelText('Filtrar grupos por periodo escolar');
    expect(within(periodoSelect).getByText('Ago-Ene 2028')).toBeInTheDocument();
  });

  it('permite editar un periodo existente recalculando su información', async () => {
    const periodoEditado: PeriodoEscolarDTO = {
      ...periodoActivoSecundario,
      Nomenclatura: 'Febrero - Julio 2027',
    };

    vi.spyOn(periodoService, 'listar')
      .mockResolvedValueOnce({
        periodos: [periodoVigenteInicial, periodoActivoSecundario],
        periodoVigente: periodoVigenteInicial,
      })
      .mockResolvedValue({
        periodos: [periodoVigenteInicial, periodoEditado],
        periodoVigente: periodoVigenteInicial,
      });

    vi.spyOn(periodoService, 'obtenerVigente').mockResolvedValue({
      periodo: periodoVigenteInicial,
      origen: 'RANGO_FECHAS',
    });

    const actualizarSpy = vi.spyOn(periodoService, 'actualizar').mockResolvedValue({
      mensaje: 'Periodo actualizado correctamente',
      periodo: periodoEditado,
      periodoVigente: periodoVigenteInicial,
    });

    renderWithQueryAndRouter(<GruposClaseSubmodule />);
    fireEvent.click(screen.getByRole('button', { name: /Gestionar Periodos/i }));

    await waitFor(() => {
      expect(screen.getByLabelText('Editar periodo Feb-Jul 2027')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('Editar periodo Feb-Jul 2027'));
    const editDialog = screen.getByRole('dialog');
    expect(
      within(editDialog).queryByLabelText(/Marcar como periodo escolar vigente/i)
    ).not.toBeInTheDocument();

    fireEvent.change(within(editDialog).getByLabelText(/Nomenclatura/i), {
      target: { value: 'Febrero - Julio 2027' },
    });
    fireEvent.click(within(editDialog).getByRole('button', { name: /Guardar Cambios/i }));

    await waitFor(() => {
      expect(actualizarSpy).toHaveBeenCalledWith(3, {
        Nomenclatura: 'Febrero - Julio 2027',
        Fecha_inicio: '2027-02-01',
        Fecha_fin: '2027-07-31',
        Activo: true,
      });
    });

    await waitFor(() => {
      expect(screen.getAllByText('Febrero - Julio 2027').length).toBeGreaterThan(0);
    });
  });

  it('permite activar/desactivar y ofrece desactivación ante conflicto 409 al eliminar un periodo con grupos', async () => {
    vi.spyOn(periodoService, 'listar').mockResolvedValue({
      periodos: [periodoVigenteInicial, periodoActivoSecundario, periodoInactivoFixture],
      periodoVigente: periodoVigenteInicial,
    });
    vi.spyOn(periodoService, 'obtenerVigente').mockResolvedValue({
      periodo: periodoVigenteInicial,
      origen: 'RANGO_FECHAS',
    });

    const cambiarEstadoSpy = vi.spyOn(periodoService, 'cambiarEstado').mockResolvedValue({
      mensaje: 'Estado actualizado',
      periodo: { ...periodoInactivoFixture, Activo: true },
      periodoVigente: periodoVigenteInicial,
    });

    const eliminarSpy = vi
      .spyOn(periodoService, 'eliminar')
      .mockRejectedValueOnce(
        new ApiClientError('Periodo con grupos vinculados', 409, undefined, {
          error: 'PERIODO_CON_REFERENCIAS',
          detalle: 'El periodo cuenta con 3 cursos registrados.',
          tieneReferencias: true,
          totalCursos: 3,
        })
      )
      .mockResolvedValueOnce({
        mensaje: 'Periodo desactivado por tener referencias',
        modo: 'desactivado',
        periodo: { ...periodoVigenteInicial, Activo: false, Es_Vigente: false },
        periodoVigente: periodoActivoSecundario,
      });

    renderWithQueryAndRouter(<GruposClaseSubmodule />);
    fireEvent.click(screen.getByRole('button', { name: /Gestionar Periodos/i }));

    await waitFor(() => {
      expect(screen.getByLabelText('Activar periodo Feb-Jul 2026')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('Activar periodo Feb-Jul 2026'));
    expect(screen.getByText('Activar Periodo Escolar')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Sí, activar/i }));

    await waitFor(() => {
      expect(cambiarEstadoSpy).toHaveBeenCalledWith(1, { Activo: true });
    });

    fireEvent.click(screen.getByLabelText('Eliminar periodo Ago-Ene 2027'));
    expect(screen.getByText('Eliminar Periodo Escolar')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Sí, eliminar/i }));

    await waitFor(() => {
      expect(screen.getByText('Periodo con Grupos Asociados')).toBeInTheDocument();
      expect(screen.getByText(/3 grupos vinculados/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Desactivar periodo$/i }));

    await waitFor(() => {
      expect(eliminarSpy).toHaveBeenNthCalledWith(1, 2, {
        desactivarSiReferenciado: undefined,
      });
      expect(eliminarSpy).toHaveBeenNthCalledWith(2, 2, {
        desactivarSiReferenciado: true,
      });
    });
  });
});
