import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';

import * as AuthContextModule from '@/context/AuthContext';
import type { User } from '@/domain/models/auth.types';
import type { AcademicoData, EstudianteData } from '@/domain/models/trabajo.types';
import { academicoService } from '@/services/academicos/academicoService';
import { estudianteService } from '@/services/estudiantes/estudianteService';
import { participanteExternoService } from '@/services/participantesExternos/participanteExternoService';
import { secretariaService } from '@/services/secretarias/secretariaService';
import { EstudiantesSubmodule } from '@/presentation/views/admin/submodules/EstudiantesSubmodule';
import { UsuariosSubmodule } from '@/presentation/views/admin/submodules/UsuariosSubmodule';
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

const estudiantesMock: EstudianteData[] = [
  {
    Matricula: 'zs21010001',
    NombreCompleto: 'Ana María López Pérez',
    CorreoInstitucional: 'zs21010001@estudiantes.uv.mx',
    Turno: 'Matutino',
    Id_Carrera: 1,
  },
  {
    Matricula: 's25010004',
    NombreCompleto: 'Zoe Camila Torres',
    CorreoInstitucional: 'zs25010004@estudiantes.uv.mx',
    Turno: 'Matutino',
    Id_Carrera: 2,
  },
  {
    Matricula: 's24010009',
    NombreCompleto: 'Carlos Eduardo Ruiz',
    CorreoInstitucional: 'zs24010009@estudiantes.uv.mx',
    Turno: 'Vespertino',
    Id_Carrera: 1,
  },
];

const academicosMock: AcademicoData[] = [
  {
    Numero_Personal: '0010',
    Nombre: 'Carlos',
    ApellidoP: 'Ochoa',
    ApellidoM: 'Rivera',
    CorreoInstitucional: 'cochoa@uv.mx',
    Id_Carrera: 1,
    Id_Rol: null,
  },
  {
    Numero_Personal: '0003',
    Nombre: 'Christian',
    ApellidoP: 'Pérez',
    ApellidoM: 'Salazar',
    CorreoInstitucional: 'chperez@uv.mx',
    Id_Carrera: 3,
    Id_Rol: 4,
    RolDirectivo: { Id_Rol: 4, Nombre_Rol: 'Coordinador Academico' },
  },
  {
    Numero_Personal: '0001',
    Nombre: 'Zoylo',
    ApellidoP: 'Morales',
    ApellidoM: 'Romero',
    CorreoInstitucional: 'zoylomr@uv.mx',
    Id_Carrera: null,
    Id_Rol: 1,
    RolDirectivo: { Id_Rol: 1, Nombre_Rol: 'Director de facultad' },
  },
];

describe('Admin — ordenamiento por matrícula y filtros por columna en Estudiantes y Profesores', () => {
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

    vi.spyOn(estudianteService, 'getEstudiantes').mockResolvedValue(estudiantesMock);
    vi.spyOn(secretariaService, 'getSecretarias').mockResolvedValue([]);
    vi.spyOn(academicoService, 'getAcademicos').mockResolvedValue(academicosMock);
    vi.spyOn(academicoService, 'getTitulos').mockResolvedValue([]);
    vi.spyOn(participanteExternoService, 'getParticipantesExternos').mockResolvedValue([]);
  });

  it('carga estudiantes ordenados por matrícula descendente y filtra/ordena en columnas Matrícula, Nombre y Licenciatura', async () => {
    renderWithQueryAndRouter(<EstudiantesSubmodule />);

    await waitFor(() => {
      expect(screen.getByText('s25010004')).toBeInTheDocument();
    });

    const filasIniciales = screen.getAllByRole('row').slice(2);
    const matriculasOrdenadas = filasIniciales.map(
      (row) => row.querySelectorAll('td')[0]?.textContent?.trim()
    );
    expect(matriculasOrdenadas).toEqual(['s25010004', 's24010009', 'zs21010001']);

    fireEvent.click(screen.getByRole('button', { name: /Nombre Completo/i }));
    const filasPorNombre = screen.getAllByRole('row').slice(2);
    expect(filasPorNombre[0].querySelectorAll('td')[1]?.textContent?.trim()).toBe(
      'Ana María López Pérez'
    );

    fireEvent.change(screen.getByLabelText('Filtrar columna matrícula'), {
      target: { value: 's24' },
    });
    expect(screen.getByText('s24010009')).toBeInTheDocument();
    expect(screen.queryByText('s25010004')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filtrar columna matrícula'), {
      target: { value: '' },
    });
    fireEvent.change(screen.getByLabelText('Filtrar columna nombre completo'), {
      target: { value: 'Zoe' },
    });
    expect(screen.getByText('s25010004')).toBeInTheDocument();
    expect(screen.queryByText('s24010009')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filtrar columna nombre completo'), {
      target: { value: '' },
    });
    fireEvent.change(screen.getByLabelText('Filtrar columna licenciatura'), {
      target: { value: '1' },
    });
    expect(screen.getByText('s24010009')).toBeInTheDocument();
    expect(screen.getByText('zs21010001')).toBeInTheDocument();
    expect(screen.queryByText('s25010004')).not.toBeInTheDocument();
  });

  it('filtra y ordena la tabla de Profesores FEI desde sus columnas No. Personal, Nombre y Cargo / Rol', async () => {
    renderWithQueryAndRouter(<UsuariosSubmodule />);

    fireEvent.click(screen.getByRole('button', { name: /Profesores FEI/i }));

    await waitFor(() => {
      expect(screen.getByText('0010')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /No\. Personal/i }));
    const filasOrdenNum = screen.getAllByRole('row').slice(2);
    expect(filasOrdenNum.map((r) => r.querySelectorAll('td')[0]?.textContent?.trim())).toEqual([
      '0001',
      '0003',
      '0010',
    ]);

    fireEvent.change(screen.getByLabelText('Filtrar columna número de personal'), {
      target: { value: '0003' },
    });
    expect(screen.getByText('Christian Pérez Salazar')).toBeInTheDocument();
    expect(screen.queryByText('Carlos Ochoa Rivera')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filtrar columna número de personal'), {
      target: { value: '' },
    });
    fireEvent.change(screen.getByLabelText('Filtrar columna grado y nombre'), {
      target: { value: 'Zoylo' },
    });
    expect(screen.getByText('0001')).toBeInTheDocument();
    expect(screen.queryByText('0003')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filtrar columna grado y nombre'), {
      target: { value: '' },
    });
    fireEvent.change(screen.getByLabelText('Filtrar columna cargo o rol'), {
      target: { value: '4' },
    });
    expect(screen.getByText('0003')).toBeInTheDocument();
    expect(screen.queryByText('0001')).not.toBeInTheDocument();
    expect(screen.queryByText('0010')).not.toBeInTheDocument();
  });
});
