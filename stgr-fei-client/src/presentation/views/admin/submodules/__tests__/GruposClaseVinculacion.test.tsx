import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';

import * as AuthContextModule from '@/context/AuthContext';
import type { User } from '@/domain/models/auth.types';
import type { GrupoClaseAdmin } from '@/domain/models/curso.types';
import type { PeriodoEscolarDTO } from '@/domain/models/periodo.types';
import type { EstudianteData } from '@/domain/models/trabajo.types';
import { academicoService } from '@/services/academicos/academicoService';
import { cursoService } from '@/services/cursos/cursoService';
import { estudianteService } from '@/services/estudiantes/estudianteService';
import { periodoService } from '@/services/periodos/periodoService';
import { GruposClaseSubmodule } from '@/presentation/views/admin/submodules/GruposClaseSubmodule';
import { compararMatriculasDescendente } from '@/utils/matriculaUtils';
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

const periodoActualMock: PeriodoEscolarDTO = {
  Id_Periodo: 2,
  Nomenclatura: 'Ago-Ene 2027',
  Fecha_inicio: '2026-08-01',
  Fecha_fin: '2027-01-31',
  Es_Vigente: true,
  Activo: true,
  esVigenteEfectivo: true,
  totalCursos: 1,
};

const grupoIngenieriaSoftware: GrupoClaseAdmin = {
  curso: {
    Id_Curso: 6,
    NRC: '44810',
    Nombre: 'Experiencia Recepcional',
    Seccion: 1,
    Id_Periodo: 2,
    Id_Carrera: 1,
  },
  carrera: { Id_Carrera: 1, NombreCarrera: 'Ingeniería de Software' },
  periodo: periodoActualMock,
  profesor: null,
  profesoresAsignados: [],
  estudiantes: [
    {
      Matricula: 'zs21010001',
      NombreCompleto: 'Ana María López Pérez',
      Turno: 'Matutino',
    },
  ],
};

const estudiantesCatalogoMock: EstudianteData[] = [
  {
    Matricula: 'zs21010001',
    NombreCompleto: 'Ana María López Pérez',
    CorreoInstitucional: 'zs21010001@estudiantes.uv.mx',
    Turno: 'Matutino',
    Id_Carrera: 1,
  },
  {
    Matricula: 's21010099',
    NombreCompleto: 'Alumno Cohorte 21',
    CorreoInstitucional: 'zs21010099@estudiantes.uv.mx',
    Turno: 'Matutino',
    Id_Carrera: 1,
  },
  {
    Matricula: 'zs22010007',
    NombreCompleto: 'Natalia Ximena Trejo Bautista',
    CorreoInstitucional: 'zs22010007@estudiantes.uv.mx',
    Turno: 'Vespertino',
    Id_Carrera: 1,
  },
  {
    Matricula: 's24010005',
    NombreCompleto: 'Alumno Cohorte 24',
    CorreoInstitucional: 'zs24010005@estudiantes.uv.mx',
    Turno: 'Matutino',
    Id_Carrera: 1,
  },
  {
    Matricula: 'zs25020001',
    NombreCompleto: 'Estudiante Otra Carrera',
    CorreoInstitucional: 'zs25020001@estudiantes.uv.mx',
    Turno: 'Matutino',
    Id_Carrera: 2,
  },
];

describe('compararMatriculasDescendente y vinculación de alumnos en Grupos de Clase', () => {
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

    vi.spyOn(cursoService, 'getCursosConDetalles').mockResolvedValue([grupoIngenieriaSoftware]);
    vi.spyOn(cursoService, 'getPeriodos').mockResolvedValue([periodoActualMock]);
    vi.spyOn(cursoService, 'getPeriodoActual').mockResolvedValue(periodoActualMock);
    vi.spyOn(periodoService, 'listar').mockResolvedValue({
      periodos: [periodoActualMock],
      periodoVigente: periodoActualMock,
    });
    vi.spyOn(periodoService, 'obtenerVigente').mockResolvedValue({
      periodo: periodoActualMock,
      origen: 'RANGO_FECHAS',
    });
    vi.spyOn(academicoService, 'getAcademicos').mockResolvedValue([]);
    vi.spyOn(estudianteService, 'getEstudiantes').mockResolvedValue(estudiantesCatalogoMock);
  });

  it('ordena matrículas más altas primero (s24 antes que zs22 y s21)', () => {
    const ordenadas = ['s21010099', 'zs22010004', 's24010005', 'zs22010007'].sort(
      compararMatriculasDescendente
    );
    expect(ordenadas).toEqual(['s24010005', 'zs22010007', 'zs22010004', 's21010099']);
  });

  it('omite el filtro Solo misma carrera, filtra automáticamente por carrera del grupo y ordena por matrícula descendente', async () => {
    renderWithQueryAndRouter(<GruposClaseSubmodule />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Vincular \/ Ver Alumnos/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Vincular \/ Ver Alumnos/i }));

    await waitFor(() => {
      expect(screen.getByText(/Vinculación de Alumnos/i)).toBeInTheDocument();
    });

    expect(screen.queryByLabelText(/Solo misma carrera/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Solo misma carrera/i)).not.toBeInTheDocument();

    expect(screen.queryByText('Estudiante Otra Carrera')).not.toBeInTheDocument();
    expect(screen.getByText('Vincular Alumnos Disponibles (3)')).toBeInTheDocument();

    const listaDisponibles = screen.getByRole('region', {
      name: /panel de alumnos disponibles para vincular/i,
    });

    const nombresVisibles = Array.from(listaDisponibles.querySelectorAll('p.font-bold')).map((el) =>
      el.textContent?.trim()
    );
    expect(nombresVisibles).toEqual([
      'Alumno Cohorte 24',
      'Natalia Ximena Trejo Bautista',
      'Alumno Cohorte 21',
    ]);

    const buscador = within(listaDisponibles).getByPlaceholderText(/Buscar por matrícula o nombre/i);
    fireEvent.change(buscador, { target: { value: 's24' } });
    expect(within(listaDisponibles).getByText('Alumno Cohorte 24')).toBeInTheDocument();
    expect(within(listaDisponibles).queryByText('Alumno Cohorte 21')).not.toBeInTheDocument();
  });
});
