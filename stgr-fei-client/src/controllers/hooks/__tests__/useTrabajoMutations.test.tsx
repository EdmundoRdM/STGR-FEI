import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';

import { useTrabajoMutations } from '@/controllers/hooks/useTrabajoMutations';
import { trabajoService } from '@/services/trabajos/trabajoService';
import { documentoService } from '@/services/documentos/documentoService';
import * as constanciaGeneratorModule from '@/services/documentos/constanciaGenerator';
import type { ConfirmDialogState } from '@/controllers/hooks/useLandingModals';
import {
  createTestQueryClient,
  secretariaGrupoUserFixture,
  trabajoBorradorFixture,
  trabajoFinalizadoFixture,
  trabajoValidadoFixture,
} from '@/test/testUtils';

const setupHook = () => {
  let lastDialog: Omit<ConfirmDialogState, 'isOpen'> | null = null;
  const requestConfirmation = vi.fn((cfg: Omit<ConfirmDialogState, 'isOpen'>) => {
    lastDialog = cfg;
  });
  const handleCloseConfirmDialog = vi.fn();
  const handleCloseModal = vi.fn();
  const handleCerrarFinalizar = vi.fn();
  const handleCerrarRechazar = vi.fn();
  const handleCerrarGenerarActa = vi.fn();

  const queryClient = createTestQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  const hook = renderHook(
    () =>
      useTrabajoMutations({
        user: secretariaGrupoUserFixture,
        trabajos: [trabajoBorradorFixture, trabajoValidadoFixture, trabajoFinalizadoFixture],
        requestConfirmation,
        handleCloseConfirmDialog,
        handleCloseModal,
        handleCerrarFinalizar,
        handleCerrarRechazar,
        handleCerrarGenerarActa,
      }),
    { wrapper }
  );

  return {
    ...hook,
    getLastDialog: () => lastDialog,
    requestConfirmation,
    handleCloseConfirmDialog,
    handleCloseModal,
    handleCerrarFinalizar,
    handleCerrarRechazar,
  };
};

describe('ENT-02 Bloque Web: useTrabajoMutations cancelaciones y errores EX-01/EX-02 (CP14–CP46)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('CP14 [CU-01 EX-01] y CP38 [CU-06 EX-01]: error de servidor al crear o actualizar mantiene el modal abierto y notifica', async () => {
    vi.spyOn(trabajoService, 'crearTrabajo').mockRejectedValue(new Error('No se pudo conectar con el servidor'));
    vi.spyOn(trabajoService, 'actualizarTrabajo').mockRejectedValue(new Error('No se pudo conectar con el servidor'));
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');

    const { result, handleCloseModal } = setupHook();

    await expect(
      result.current.handleSaveTrabajo(
        {
          Titulo: 'Prueba error red',
          Modalidad: 'Tesis',
          Id_Carrera: 1,
        } as any,
        null
      )
    ).rejects.toThrow();

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith(
        'Error al registrar trabajo',
        expect.objectContaining({ description: 'No se pudo conectar con el servidor' })
      );
    });

    await expect(
      result.current.handleSaveTrabajo(
        { Titulo: 'Edición error red' } as any,
        trabajoBorradorFixture
      )
    ).rejects.toThrow();

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith(
        'Error al actualizar trabajo',
        expect.objectContaining({ description: 'No se pudo conectar con el servidor' })
      );
    });

    expect(handleCloseModal).not.toHaveBeenCalled();
  });

  it('CP16 [CU-02 FA-01] y CP17 [CU-02 EX-01]: cancelar envío no muta; error de servidor al enviar muestra toast de error', async () => {
    const enviarSpy = vi
      .spyOn(trabajoService, 'enviarAValidacion')
      .mockRejectedValue(new Error('Ha ocurrido un error en el servidor'));
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');

    const { result, requestConfirmation, getLastDialog } = setupHook();

    act(() => {
      result.current.handleEnviar(112);
    });
    expect(requestConfirmation).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Enviar a recepción de documentos' })
    );
    expect(enviarSpy).not.toHaveBeenCalled();

    await act(async () => {
      getLastDialog()?.onConfirm();
    });

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith(
        'No se pudo enviar el trabajo',
        expect.objectContaining({ description: 'Ha ocurrido un error en el servidor' })
      );
    });
  });

  it('CP22 [CU-03 FA-03]: cancelar confirmación de envío a validación con checklist al 100% no llama generarActa', async () => {
    vi.spyOn(documentoService, 'getChecklistTrabajo').mockResolvedValue({
      checklistCompleto: true,
    } as any);
    const generarActaSpy = vi.spyOn(documentoService, 'generarActa').mockResolvedValue({} as any);

    const { result, requestConfirmation } = setupHook();

    await act(async () => {
      await result.current.handleEnviarAFacultad(trabajoValidadoFixture);
    });

    expect(requestConfirmation).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Enviar a validación de la Facultad' })
    );
    expect(generarActaSpy).not.toHaveBeenCalled();
  });

  it('CP25 [CU-04 FA-01] y CP26 [CU-04 EX-01]: cancelar validación no muta; error al validar muestra notificación de error', async () => {
    const validarSpy = vi
      .spyOn(trabajoService, 'validarTrabajo')
      .mockRejectedValue(new Error('Ha ocurrido un error en el servidor'));
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');

    const { result, requestConfirmation, getLastDialog } = setupHook();

    act(() => {
      result.current.handleAceptar(trabajoValidadoFixture);
    });
    expect(requestConfirmation).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Validar trabajo recepcional' })
    );
    expect(validarSpy).not.toHaveBeenCalled();

    await act(async () => {
      getLastDialog()?.onConfirm();
    });

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith(
        'Error al validar el trabajo',
        expect.objectContaining({ description: 'Ha ocurrido un error en el servidor' })
      );
    });
  });

  it('CP31 [CU-05 EX-01] y CP43 [CU-07 EX-01]: errores al rechazar o finalizar notifican y mantienen la integridad', async () => {
    vi.spyOn(trabajoService, 'rechazarTrabajo').mockRejectedValue(new Error('Error de red'));
    vi.spyOn(trabajoService, 'finalizarTrabajo').mockRejectedValue(new Error('Error de red'));
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');

    const { result, getLastDialog, handleCerrarRechazar, handleCerrarFinalizar } = setupHook();

    act(() => {
      result.current.handleSolicitarConfirmacionRechazo(trabajoValidadoFixture, 'Motivo válido');
    });
    await act(async () => {
      getLastDialog()?.onConfirm();
    });

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith(
        'Error al rechazar el trabajo',
        expect.objectContaining({ description: 'Error de red' })
      );
    });
    expect(handleCerrarRechazar).not.toHaveBeenCalled();

    await expect(
      result.current.handleFinalizarSubmit(trabajoValidadoFixture, {
        tomo: 1,
        numeroFolio: 3,
        folio: 'Tomo 1 - Folio 3',
        resultado: 'APROBADA POR UNANIMIDAD',
      })
    ).rejects.toThrow();

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith(
        'Error al finalizar el trabajo recepcional',
        expect.objectContaining({ description: 'Error de red' })
      );
    });
    expect(handleCerrarFinalizar).not.toHaveBeenCalled();
  });

  it('CP45 [CU-08 FA-01] y CP46 [CU-08 FA-02, EX-01, EX-02]: bloquea constancia sin Director vigente, cancela emisión y maneja error al generar PDF', async () => {
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');
    const genPdfSpy = vi.spyOn(constanciaGeneratorModule, 'generarConstanciaParticipacionPDF');

    const participante = {
      Numero_Personal: '0007',
      Academico: { Nombre: 'Fernando', ApellidoP: 'Muñoz', ApellidoM: '' },
      RolDeParticipacion: { NombreRol: 'Director' },
    };

    // CP45 & CP46 EX-01: sin director vigente (null)
    vi.spyOn(documentoService, 'getDirectorEnTurnoVigente').mockResolvedValueOnce(null);
    const { result, requestConfirmation, getLastDialog } = setupHook();

    await act(async () => {
      await result.current.handleSolicitarConstancia(trabajoFinalizadoFixture, participante);
    });

    expect(toastErrorSpy).toHaveBeenCalledWith(
      'No se pueden generar constancias hasta que haya un nuevo director en turno.'
    );
    expect(requestConfirmation).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Sin Director en Turno vigente' })
    );
    expect(genPdfSpy).not.toHaveBeenCalled();

    // CP46 FA-02 y EX-02: con director vigente, cancelar no genera y fallo en PDF muestra toast
    vi.spyOn(documentoService, 'getDirectorEnTurnoVigente').mockResolvedValue({
      Id_DirectorTurno: 1,
      NombreCompleto: 'Zoylo Morales Romero',
      Periodo_Inicio: '2025-01-01',
      Periodo_Fin: '2029-01-01',
      TituloEstudio: { Abreviatura: 'Dr.', NombreTitulo: 'Doctor' },
    } as any);

    await act(async () => {
      await result.current.handleSolicitarConstancia(trabajoFinalizadoFixture, participante);
    });

    expect(requestConfirmation).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Generar constancia de trabajo recepcional' })
    );
    expect(genPdfSpy).not.toHaveBeenCalled();

    genPdfSpy.mockRejectedValueOnce(new Error('Fallo de jsPDF'));
    await act(async () => {
      await getLastDialog()?.onConfirm();
    });

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith(
        'Error al generar la constancia',
        expect.objectContaining({ description: 'Fallo de jsPDF' })
      );
    });
  });
});
