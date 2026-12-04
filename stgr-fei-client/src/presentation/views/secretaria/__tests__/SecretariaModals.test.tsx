import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';

import { RecepcionDocumentosModal } from '@/presentation/views/secretaria/RecepcionDocumentosModal';
import { RechazarTrabajoModal } from '@/presentation/views/secretaria/RechazarTrabajoModal';
import { FinalizarTrabajoModal } from '@/presentation/views/secretaria/FinalizarTrabajoModal';
import { documentoService } from '@/services/documentos/documentoService';
import { trabajoService } from '@/services/trabajos/trabajoService';
import {
  renderWithQueryAndRouter,
  trabajoValidadoFixture,
} from '@/test/testUtils';

const buildChecklistEquipo = (entregadosEst1: number, entregadosEst2: number) => {
  const crearDocs = (count: number) =>
    Array.from({ length: 5 }, (_, idx) => ({
      Id_Documento: idx + 1,
      NombreDocumento: `Documento Oficial ${idx + 1}`,
      Entregado: idx < count,
      FechaEntrega: idx < count ? '2026-12-01T10:00:00.000Z' : null,
      Id_Estudiante_Documento: null,
    }));

  const totalEntregados = entregadosEst1 + entregadosEst2;
  return {
    Id_TrabajoR: 120,
    Titulo: 'Trabajo en equipo de prueba',
    Estado: 'En recepción',
    totalDocumentosRequeridos: 10,
    totalEntregados,
    porcentajeAvance: Math.round((totalEntregados / 10) * 100),
    checklistCompleto: totalEntregados === 10,
    estudiantes: [
      {
        Matricula: 'zs22010005',
        NombreCompleto: 'Estudiante Uno',
        CorreoInstitucional: 'zs22010005@estudiantes.uv.mx',
        totalRequeridos: 5,
        totalEntregados: entregadosEst1,
        completo: entregadosEst1 === 5,
        documentos: crearDocs(entregadosEst1),
      },
      {
        Matricula: 'zs22010006',
        NombreCompleto: 'Estudiante Dos',
        CorreoInstitucional: 'zs22010006@estudiantes.uv.mx',
        totalRequeridos: 5,
        totalEntregados: entregadosEst2,
        completo: entregadosEst2 === 5,
        documentos: crearDocs(entregadosEst2),
      },
    ],
  };
};

describe('ENT-02 Bloque Web: Modales de Secretaría (CP19, CP20, CP23, CP29, CP30, CP40, CP41)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('CP19 y CP20 [CU-03 RN-03]: calcula progreso global 80% (8/10) en trabajo en equipo sin marcar Documentación completa', async () => {
    vi.spyOn(documentoService, 'getChecklistTrabajo').mockResolvedValue(
      buildChecklistEquipo(5, 3) as any
    );

    const trabajoEquipo = {
      ...trabajoValidadoFixture,
      Id_TrabajoR: 120,
      EstadoLista: { Id_Estado: 2, EstadoNombre: 'En recepción' },
    };

    await act(async () => {
      renderWithQueryAndRouter(
        <RecepcionDocumentosModal
          isOpen={true}
          onClose={vi.fn()}
          trabajo={trabajoEquipo}
          numeroPersonal="SEC_0001"
        />
      );
    });

    await waitFor(() => {
      expect(screen.getByText(/8 de 10 documentos entregados \(80%\)/i)).toBeInTheDocument();
    });

    expect(screen.queryByText(/¡documentación completa!/i)).not.toBeInTheDocument();
  });

  it('CP23 [CU-03 EX-01]: error de conexión al guardar documentos muestra toast de error y conserva cambios pendientes', async () => {
    vi.spyOn(documentoService, 'getChecklistTrabajo').mockResolvedValue(
      buildChecklistEquipo(0, 0) as any
    );
    vi.spyOn(documentoService, 'registrarLote').mockRejectedValue(
      new Error('No se pudo conectar con el servidor')
    );
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');

    const trabajoEnRecepcion = {
      ...trabajoValidadoFixture,
      Id_TrabajoR: 120,
      EstadoLista: { Id_Estado: 2, EstadoNombre: 'En recepción' },
    };

    await act(async () => {
      renderWithQueryAndRouter(
        <RecepcionDocumentosModal
          isOpen={true}
          onClose={vi.fn()}
          trabajo={trabajoEnRecepcion}
          numeroPersonal="SEC_0001"
        />
      );
    });

    await waitFor(() => {
      expect(screen.getByText(/1\. documento oficial 1/i)).toBeInTheDocument();
    });

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);

    const btnGuardar = screen.getByRole('button', { name: /guardar documentación/i });
    expect(btnGuardar).toBeEnabled();

    await act(async () => {
      fireEvent.click(btnGuardar);
    });

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith(
        'Error al guardar documentos',
        expect.objectContaining({ description: 'No se pudo conectar con el servidor' })
      );
    });

    expect(screen.getByText(/hay cambios sin guardar/i)).toBeInTheDocument();
  });

  it('CP29 [CU-05 FA-01]: cancelar rechazo limpia el motivo y cierra la ventana sin confirmar devolución', async () => {
    const onClose = vi.fn();
    const onSolicitarConfirmacion = vi.fn();

    await act(async () => {
      renderWithQueryAndRouter(
        <RechazarTrabajoModal
          isOpen={true}
          onClose={onClose}
          trabajo={trabajoValidadoFixture}
          onSolicitarConfirmacion={onSolicitarConfirmacion}
        />
      );
    });

    fireEvent.change(screen.getByLabelText(/motivo del rechazo/i), {
      target: { value: 'Motivo cancelado' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^cancelar$/i }));

    expect(onSolicitarConfirmacion).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('CP30 [CU-05 FA-02]: rechaza motivo vacío o menor a 5 caracteres ("Mal") y mantiene abierta la ventana', async () => {
    const onClose = vi.fn();
    const onSolicitarConfirmacion = vi.fn();

    await act(async () => {
      renderWithQueryAndRouter(
        <RechazarTrabajoModal
          isOpen={true}
          onClose={onClose}
          trabajo={trabajoValidadoFixture}
          onSolicitarConfirmacion={onSolicitarConfirmacion}
        />
      );
    });

    // Intento 1: vacío
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^rechazar$/i }));
    });
    expect(await screen.findByText(/al menos 5 caracteres descriptivos/i)).toBeInTheDocument();
    expect(onSolicitarConfirmacion).not.toHaveBeenCalled();

    // Intento 2: "Mal" (3 caracteres)
    fireEvent.change(screen.getByLabelText(/motivo del rechazo/i), {
      target: { value: 'Mal' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^rechazar$/i }));
    });
    expect(await screen.findByText(/al menos 5 caracteres descriptivos/i)).toBeInTheDocument();
    expect(onSolicitarConfirmacion).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('CP40 [CU-07 FA-01] y CP41 [CU-07 FA-02a RN-04]: cancelación y validación de rango Folio 0, Folio 101 y Tomo 0 en FinalizarTrabajoModal', async () => {
    vi.spyOn(trabajoService, 'getSiguienteFolio').mockResolvedValue({
      Id_Carrera: 5,
      Tomo: 1,
      Numero_Folio: 3,
      FolioSugerido: 'Tomo 1 - Folio 3',
      foliosOcupadosEnTomo: 2,
      foliosDisponiblesEnTomo: 98,
      esNuevoTomo: false,
      estaLleno: false,
    } as any);
    vi.spyOn(trabajoService, 'getEstadoTomo').mockResolvedValue({
      Id_Carrera: 5,
      Tomo: 1,
      trabajosRegistrados: [],
    } as any);
    vi.spyOn(trabajoService, 'verificarFolio').mockResolvedValue({
      disponible: true,
      yaRegistrado: false,
      Tomo: 1,
      Folio: 3,
    } as any);

    const onClose = vi.fn();
    const onFinalizar = vi.fn().mockResolvedValue(undefined);

    await act(async () => {
      renderWithQueryAndRouter(
        <FinalizarTrabajoModal
          isOpen={true}
          onClose={onClose}
          trabajo={trabajoValidadoFixture}
          onFinalizar={onFinalizar}
        />
      );
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /finalizar trabajo/i })).toBeEnabled();
    });

    const inputTomo = screen.getByPlaceholderText('1') as HTMLInputElement;
    const inputFolio = screen.getByPlaceholderText('0 para pendiente') as HTMLInputElement;
    const btnFinalizar = screen.getByRole('button', { name: /finalizar trabajo/i });

    // CP41 - Folio 0
    fireEvent.change(inputFolio, { target: { value: '0' } });
    expect(await screen.findByText(/folio oficial de acta debe ser un número entre 1 y 100/i)).toBeInTheDocument();
    expect(btnFinalizar).toBeDisabled();

    // CP41 - Folio 101
    fireEvent.change(inputFolio, { target: { value: '101' } });
    expect(await screen.findByText(/folio oficial de acta debe ser un número entre 1 y 100/i)).toBeInTheDocument();
    expect(btnFinalizar).toBeDisabled();

    // CP41 - Tomo 0
    fireEvent.change(inputFolio, { target: { value: '3' } });
    fireEvent.change(inputTomo, { target: { value: '0' } });
    expect(await screen.findByText(/tomo debe ser un número entero mayor o igual a 1/i)).toBeInTheDocument();
    expect(btnFinalizar).toBeDisabled();

    // CP40 - Cancelar
    fireEvent.click(screen.getByRole('button', { name: /^cancelar$/i }));
    expect(onFinalizar).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
