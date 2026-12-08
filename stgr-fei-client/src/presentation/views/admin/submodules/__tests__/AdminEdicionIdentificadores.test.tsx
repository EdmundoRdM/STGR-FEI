import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';

import * as AuthContextModule from '@/context/AuthContext';
import type { User } from '@/domain/models/auth.types';
import type { AcademicoData, EstudianteData } from '@/domain/models/trabajo.types';
import { academicoService } from '@/services/academicos/academicoService';
import { estudianteService } from '@/services/estudiantes/estudianteService';
import { participanteExternoService } from '@/services/participantesExternos/participanteExternoService';
import { secretariaService, type SecretariaData } from '@/services/secretarias/secretariaService';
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

const secretariaMock: SecretariaData = {
  Numero_Personal: 'SEC_0001',
  Nombre: 'Patricia',
  ApellidoP: 'Morales',
  ApellidoM: 'Ramos',
  CorreoInstitucional: 'secretaria.fei@uv.mx',
  Rol: 'Secretaria de Grupo',
};

const academicoMock: AcademicoData = {
  Numero_Personal: '0010',
  Nombre: 'Jorge Octavio',
  ApellidoP: 'Ocharán',
  ApellidoM: 'Hernández',
  CorreoInstitucional: 'jocharan@uv.mx',
  Id_Carrera: 1,
  Id_Rol: null,
  Id_Titulo: 3,
};

const estudianteMock: EstudianteData = {
  Matricula: 'zs21010001',
  NombreCompleto: 'Ana María López Pérez',
  CorreoInstitucional: 'zs21010001@estudiantes.uv.mx',
  Turno: 'Matutino',
  Id_Carrera: 1,
};

describe('Admin — edición de Número de Personal y Matrícula en modales', () => {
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

    vi.spyOn(secretariaService, 'getSecretarias').mockResolvedValue([secretariaMock]);
    vi.spyOn(academicoService, 'getAcademicos').mockResolvedValue([academicoMock]);
    vi.spyOn(academicoService, 'getTitulos').mockResolvedValue([
      { Id_Titulo: 2, NombreTitulo: 'Maestro', Abreviatura: 'Mtro.' },
      { Id_Titulo: 3, NombreTitulo: 'Doctor', Abreviatura: 'Dr.' },
    ]);
    vi.spyOn(participanteExternoService, 'getParticipantesExternos').mockResolvedValue([]);
    vi.spyOn(estudianteService, 'getEstudiantes').mockResolvedValue([estudianteMock]);
  });

  it('permite editar el Número de Personal de Secretarias y Profesores FEI', async () => {
    const actualizarSecSpy = vi
      .spyOn(secretariaService, 'actualizarSecretaria')
      .mockResolvedValue({ ...secretariaMock, Numero_Personal: 'SEC_0099' });

    const actualizarProfSpy = vi
      .spyOn(academicoService, 'actualizarAcademico')
      .mockResolvedValue({ ...academicoMock, Numero_Personal: '9010' });

    renderWithQueryAndRouter(<UsuariosSubmodule />);

    await waitFor(() => {
      expect(screen.getByText('SEC_0001')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Editar/i }));
    const secInput = screen.getByLabelText(/^Número de Personal/i) as HTMLInputElement;
    expect(secInput).not.toBeDisabled();

    fireEvent.change(secInput, { target: { value: 'SEC_0099' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

    await waitFor(() => {
      expect(actualizarSecSpy).toHaveBeenCalledWith(
        'SEC_0001',
        expect.objectContaining({ Numero_Personal: 'SEC_0099' })
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Profesores FEI/i }));
    await waitFor(() => {
      expect(screen.getByText('0010')).toBeInTheDocument();
    });

    const profRow = screen.getByText('0010').closest('tr')!;
    fireEvent.click(within(profRow).getByRole('button', { name: /Editar/i }));
    const profInput = screen.getByLabelText(/^Número de Personal/i) as HTMLInputElement;
    expect(profInput).not.toBeDisabled();

    fireEvent.change(profInput, { target: { value: '9010' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

    await waitFor(() => {
      expect(actualizarProfSpy).toHaveBeenCalledWith(
        '0010',
        expect.objectContaining({ Numero_Personal: '9010' })
      );
    });
  });

  it('permite editar la Matrícula de un Estudiante', async () => {
    const actualizarEstSpy = vi
      .spyOn(estudianteService, 'actualizarEstudiante')
      .mockResolvedValue({ ...estudianteMock, Matricula: 's24010001' });

    renderWithQueryAndRouter(<EstudiantesSubmodule />);

    await waitFor(() => {
      expect(screen.getByText('zs21010001')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Editar/i }));
    const matInput = screen.getByLabelText(/^Matrícula/i) as HTMLInputElement;
    expect(matInput).not.toBeDisabled();

    fireEvent.change(matInput, { target: { value: 's24010001' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

    await waitFor(() => {
      expect(actualizarEstSpy).toHaveBeenCalledWith(
        'zs21010001',
        expect.objectContaining({ Matricula: 's24010001' })
      );
    });
  });
});
