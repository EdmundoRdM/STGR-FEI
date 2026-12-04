import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';

import * as AuthContextModule from '@/context/AuthContext';
import { TrabajoModalForm } from '@/presentation/views/profesor/TrabajoModalForm';
import { academicoService } from '@/services/academicos/academicoService';
import { cursoService } from '@/services/cursos/cursoService';
import { estudianteService } from '@/services/estudiantes/estudianteService';
import { participanteExternoService } from '@/services/participantesExternos/participanteExternoService';
import { trabajoService } from '@/services/trabajos/trabajoService';
import {
  profesorUserFixture,
  renderWithQueryAndRouter,
  trabajoBorradorFixture,
} from '@/test/testUtils';

const mockCatalogosForm = ({ conGrupos = true }: { conGrupos?: boolean } = {}) => {
  vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
    user: profesorUserFixture,
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
  });

  vi.spyOn(academicoService, 'getAcademicos').mockResolvedValue([
    { Numero_Personal: '0016', Nombre: 'Profesor', ApellidoP: 'Prueba', CorreoInstitucional: 'docente.random@uv.mx', Id_Rol: null },
    { Numero_Personal: '0007', Nombre: 'Fernando', ApellidoP: 'Muñoz', CorreoInstitucional: 'fmunoz@uv.mx', Id_Rol: null },
    { Numero_Personal: '0008', Nombre: 'Carlos', ApellidoP: 'Ochoa', CorreoInstitucional: 'cochoa@uv.mx', Id_Rol: null },
  ] as any);

  vi.spyOn(estudianteService, 'getEstudiantes').mockResolvedValue([
    { Matricula: 'zs21040003', NombreCompleto: 'Estudiante Prueba TI', CorreoInstitucional: 'zs21040003@estudiantes.uv.mx' },
  ] as any);

  vi.spyOn(participanteExternoService, 'getParticipantesExternos').mockResolvedValue([]);
  vi.spyOn(cursoService, 'getPeriodoActual').mockResolvedValue({
    Id_Periodo: 2,
    Nomenclatura: 'Ago-Ene 2027',
    Fecha_inicio: '2026-08-01',
    Fecha_fin: '2027-01-31',
  } as any);

  vi.spyOn(cursoService, 'getMisGrupos').mockResolvedValue(
    conGrupos
      ? ([
          {
            idAsignacion: 1,
            curso: { Id_Curso: 6, NRC: '44810', Nombre: 'Experiencia Recepcional', Seccion: 1, Id_Carrera: 1 },
            estudiantes: [
              { Matricula: 'zs22010004', NombreCompleto: 'Alumno Prueba 1', CorreoInstitucional: 'zs22010004@estudiantes.uv.mx' },
            ],
          },
        ] as any)
      : []
  );

  vi.spyOn(trabajoService, 'consultarDisponibilidad').mockResolvedValue({
    carrera: { Id_Carrera: 1, disponible: true, conflicto: null },
    lugaresDisponibles: [{ Id_Lugar: 1, Nombre: 'Auditorio FEI' }],
    lugaresOcupados: [],
  } as any);
  vi.spyOn(trabajoService, 'getSiguienteFolio').mockResolvedValue({
    Id_Carrera: 4,
    Tomo: 1,
    Numero_Folio: 3,
  } as any);
  vi.spyOn(trabajoService, 'getEstadoTomo').mockResolvedValue({
    Id_Carrera: 4,
    Tomo: 1,
    trabajosRegistrados: [],
  } as any);
  vi.spyOn(trabajoService, 'verificarFolio').mockResolvedValue({
    disponible: true,
    yaRegistrado: false,
  } as any);

  vi.spyOn(trabajoService, 'getParticipantesByTrabajo').mockResolvedValue({
    Id_TrabajoR: 112,
    academicos: [
      { Numero_Personal: '0005', Id_rol: 1 },
      { Numero_Personal: '0007', Id_rol: 4 },
      { Numero_Personal: '0008', Id_rol: 5 },
    ],
    estudiantes: [{ Matricula: 'zs21040003' }],
    participantesExternos: [],
  } as any);
};

describe('ENT-02 Bloque Web: TrabajoModalForm (CP07, CP08, CP13, CP14, CP35, CP38)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('CP07 [CU-01 FA-01]: cancelar registro antes de guardar descarta cambios y cierra el modal sin invocar onSave', async () => {
    mockCatalogosForm({ conGrupos: true });
    const onClose = vi.fn();
    const onSave = vi.fn().mockResolvedValue(undefined);

    await act(async () => {
      renderWithQueryAndRouter(
        <TrabajoModalForm isOpen={true} onClose={onClose} onSave={onSave} />
      );
    });

    const inputTitulo = screen.getByPlaceholderText(/título oficial del trabajo recepcional/i);
    fireEvent.change(inputTitulo, { target: { value: 'Prueba cancelada' } });
    fireEvent.click(screen.getByRole('button', { name: /^cancelar$/i }));

    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('CP08 [CU-01 FA-02a]: campos obligatorios incompletos muestran alertas de validación y bloquean guardado', async () => {
    mockCatalogosForm({ conGrupos: true });
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');
    const onClose = vi.fn();
    const onSave = vi.fn().mockResolvedValue(undefined);

    await act(async () => {
      renderWithQueryAndRouter(
        <TrabajoModalForm isOpen={true} onClose={onClose} onSave={onSave} />
      );
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /guardar trabajo recepcional/i })).toBeEnabled();
    });

    fireEvent.click(screen.getByRole('button', { name: /guardar trabajo recepcional/i }));

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith(
        'Por favor complete todos los campos obligatorios con información válida.'
      );
    });

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/el título del trabajo recepcional es requerido/i)).toBeInTheDocument();
    expect(screen.getByText(/debe asignar al menos un estudiante/i)).toBeInTheDocument();
    expect(screen.getByText(/debe seleccionar al secretario del jurado/i)).toBeInTheDocument();
    expect(screen.getByText(/debe seleccionar al vocal del jurado/i)).toBeInTheDocument();
  });

  it('CP13 [CU-01 RN-01]: bloquea el registro en pantalla cuando el profesor no tiene grupos activos de ER', async () => {
    mockCatalogosForm({ conGrupos: false });
    const onClose = vi.fn();
    const onSave = vi.fn().mockResolvedValue(undefined);

    await act(async () => {
      renderWithQueryAndRouter(
        <TrabajoModalForm isOpen={true} onClose={onClose} onSave={onSave} />
      );
    });

    await waitFor(() => {
      expect(screen.getAllByText(/sin grupos de er en el periodo actual/i).length).toBeGreaterThanOrEqual(1);
    });

    expect(screen.getByRole('button', { name: /guardar trabajo recepcional/i })).toBeDisabled();
  });

  it('CP14 [CU-01 EX-01] y CP38 [CU-06 EX-01]: ante error de conexión al guardar o actualizar, mantiene la ventana abierta sin perder el título', async () => {
    mockCatalogosForm({ conGrupos: true });
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');
    const onClose = vi.fn();
    const onSave = vi.fn().mockRejectedValue(new Error('No se pudo conectar con el servidor'));

    await act(async () => {
      renderWithQueryAndRouter(
        <TrabajoModalForm
          isOpen={true}
          onClose={onClose}
          onSave={onSave}
          trabajoToEdit={trabajoBorradorFixture}
        />
      );
    });

    await waitFor(() => {
      expect(trabajoService.getParticipantesByTrabajo).toHaveBeenCalledWith(112);
    });

    const inputTitulo = screen.getByPlaceholderText(/título oficial del trabajo recepcional/i);
    fireEvent.change(inputTitulo, { target: { value: 'Título editado ante caída de API' } });

    const btnActualizar = screen.getByRole('button', { name: /actualizar trabajo recepcional/i });
    await act(async () => {
      fireEvent.click(btnActualizar);
    });

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });

    expect(onClose).not.toHaveBeenCalled();
    expect(toastErrorSpy).toHaveBeenCalledWith(
      'Error al guardar el trabajo recepcional',
      expect.objectContaining({ description: 'No se pudo conectar con el servidor' })
    );
    expect(
      (screen.getByPlaceholderText(/título oficial del trabajo recepcional/i) as HTMLTextAreaElement).value
    ).toBe('Título editado ante caída de API');
  });

  it('CP35 [CU-06 FA-01]: cancelar edición de trabajo cierra el modal sin invocar onSave', async () => {
    mockCatalogosForm({ conGrupos: true });
    const onClose = vi.fn();
    const onSave = vi.fn().mockResolvedValue(undefined);

    await act(async () => {
      renderWithQueryAndRouter(
        <TrabajoModalForm
          isOpen={true}
          onClose={onClose}
          onSave={onSave}
          trabajoToEdit={trabajoBorradorFixture}
        />
      );
    });

    const inputTitulo = screen.getByPlaceholderText(/título oficial del trabajo recepcional/i);
    fireEvent.change(inputTitulo, { target: { value: 'Cambio temporal descartado' } });
    fireEvent.click(screen.getByRole('button', { name: /^cancelar$/i }));

    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
