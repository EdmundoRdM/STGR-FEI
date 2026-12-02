import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  trabajoService,
  limpiarRechazoEnRecepcion,
  type GuardarTrabajoPayload,
} from '@/services/trabajos/trabajoService';
import { documentoService } from '@/services/documentos/documentoService';
import { formatearFirmaDirectorEnTurno } from '@/services/documentos/constanciaGenerator';
import { normalizeEstadoNombre } from '@/utils/roleUtils';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';
import type { User } from '@/domain/models/auth.types';
import type { ConfirmDialogState } from './useLandingModals';

interface UseTrabajoMutationsProps {
  user: User | null;
  trabajos: TrabajoRecepcional[];
  requestConfirmation: (config: Omit<ConfirmDialogState, 'isOpen'>) => void;
  handleCloseConfirmDialog: () => void;
  handleCloseModal: () => void;
  handleCerrarFinalizar: () => void;
  handleCerrarRechazar: () => void;
  handleCerrarGenerarActa: () => void;
  handleCerrarAsignarFolio?: () => void;
  handleCerrarDetalle?: () => void;
}

export const useTrabajoMutations = ({
  user,
  trabajos,
  requestConfirmation,
  handleCloseConfirmDialog,
  handleCloseModal,
  handleCerrarFinalizar,
  handleCerrarRechazar,
  handleCerrarGenerarActa,
  handleCerrarAsignarFolio,
  handleCerrarDetalle,
}: UseTrabajoMutationsProps) => {
  const queryClient = useQueryClient();
  const STORAGE_KEY_ENVIADOS = 'stgr_enviados_facultad';

  const [enviadosAFacultadIds, setEnviadosAFacultadIds] = useState<Set<number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_ENVIADOS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return new Set(parsed.map(Number));
        }
      }
    } catch (e) {
      console.error('Error al leer enviados de localStorage:', e);
    }
    return new Set<number>();
  });

  const marcarComoEnviadoAFacultad = (id: number) => {
    setEnviadosAFacultadIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      try {
        localStorage.setItem(STORAGE_KEY_ENVIADOS, JSON.stringify(Array.from(next)));
      } catch {}
      return next;
    });
  };

  const estaEnviadoAFacultad = (id: number): boolean => {
    return enviadosAFacultadIds.has(id);
  };

  // Sincronizar: si un trabajo vuelve a Borrador tras rechazo, permitir reenviarlo
  useEffect(() => {
    if (trabajos.length > 0) {
      let hasChanges = false;
      const next = new Set(enviadosAFacultadIds);
      trabajos.forEach((t) => {
        const estado = normalizeEstadoNombre(
          t.EstadoListum?.EstadoNombre || t.EstadoLista?.EstadoNombre
        );
        if ((estado === 'Borrador' || estado === 'En recepción') && next.has(t.Id_TrabajoR)) {
          next.delete(t.Id_TrabajoR);
          hasChanges = true;
        }
      });
      if (hasChanges) {
        setEnviadosAFacultadIds(next);
        try {
          localStorage.setItem(STORAGE_KEY_ENVIADOS, JSON.stringify(Array.from(next)));
        } catch {}
      }
    }
  }, [trabajos, enviadosAFacultadIds]);

  const crearMutation = useMutation({
    mutationFn: (payload: GuardarTrabajoPayload) => trabajoService.crearTrabajo(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trabajos'] });
      queryClient.invalidateQueries({ queryKey: ['disponibilidad-agenda'] });
      toast.success('Trabajo registrado correctamente');
      handleCloseModal();
    },
    onError: (err: Error) => {
      toast.error('Error al registrar trabajo', {
        description: err.message,
      });
    },
  });

  const actualizarMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: GuardarTrabajoPayload }) =>
      trabajoService.actualizarTrabajo(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trabajos'] });
      queryClient.invalidateQueries({ queryKey: ['disponibilidad-agenda'] });
      queryClient.invalidateQueries({ queryKey: ['folio-sugerencia'] });
      queryClient.invalidateQueries({ queryKey: ['folio-tomo-estado'] });
      queryClient.invalidateQueries({ queryKey: ['folio-verificar'] });
      toast.success('Trabajo actualizado correctamente');
      handleCloseModal();
    },
    onError: (err: Error) => {
      toast.error('Error al actualizar trabajo', {
        description: err.message,
      });
    },
  });

  const enviarMutation = useMutation({
    mutationFn: (id: number) => trabajoService.enviarAValidacion(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trabajos'] });
      toast.success('Trabajo enviado a recepción de documentos');
    },
    onError: (err: Error) => {
      toast.error('No se pudo enviar el trabajo', {
        description: err.message,
      });
    },
  });

  const eliminarMutation = useMutation({
    mutationFn: (id: number) => trabajoService.eliminarTrabajo(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trabajos'] });
      queryClient.invalidateQueries({ queryKey: ['disponibilidad-agenda'] });
      toast.success('Trabajo eliminado');
      handleCerrarDetalle?.();
    },
    onError: (err: Error) => {
      toast.error('No se pudo eliminar el trabajo', {
        description: err.message,
      });
    },
  });

  const validarMutation = useMutation({
    mutationFn: (id: number) => trabajoService.validarTrabajo(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trabajos'] });
      toast.success('Trabajo validado exitosamente');
    },
    onError: (err: Error) => {
      toast.error('Error al validar el trabajo', {
        description: err.message,
      });
    },
  });

  // Mutación para rechazar trabajo (CU-04):
  // - Desde 'Pendiente de validación' -> regresa a 'En recepción' (Secretaría de Grupo)
  // - Desde 'En recepción' -> regresa a 'Borrador' (Profesor / Coordinador)
  const rechazarMutation = useMutation({
    mutationFn: ({
      id,
      motivo,
      estadoOrigen,
    }: {
      id: number;
      motivo: string;
      estadoOrigen?: string;
    }) => trabajoService.rechazarTrabajo(id, motivo, estadoOrigen, user?.numeroPersonal),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['trabajos'] });
      if (normalizeEstadoNombre(variables.estadoOrigen) === 'Pendiente de validación') {
        toast.success('Trabajo devuelto a la Secretaría de Grupo con observaciones');
      } else {
        toast.success('Trabajo devuelto al profesor en borrador con observaciones');
      }
    },
    onError: (err: Error) => {
      toast.error('Error al rechazar el trabajo', {
        description: err.message,
      });
    },
  });

  const generarActaMutation = useMutation({
    mutationFn: ({
      id,
      tomo,
      numeroFolio,
      folio,
    }: {
      id: number;
      tomo?: string | number | null;
      numeroFolio?: string | number | null;
      folio?: string;
    }) =>
      documentoService.generarActa(id, {
        tomo,
        numeroFolio,
        folio,
        numeroPersonal: user?.numeroPersonal,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trabajos'] });
      queryClient.invalidateQueries({ queryKey: ['folio-sugerencia'] });
      queryClient.invalidateQueries({ queryKey: ['folio-tomo-estado'] });
      queryClient.invalidateQueries({ queryKey: ['folio-verificar'] });
      toast.success('Trabajo enviado a validación de la Facultad exitosamente');
      handleCerrarGenerarActa();
    },
    onError: (err: any) => {
      toast.error('Error al enviar a validación', {
        description: err.response?.data?.detalle || err.message,
      });
    },
  });

  const finalizarMutation = useMutation({
    mutationFn: ({
      id,
      tomo,
      numeroFolio,
      folio,
      resultado,
    }: {
      id: number;
      tomo?: number | null;
      numeroFolio?: number | null;
      folio: string;
      resultado: string;
    }) =>
      trabajoService.finalizarTrabajo(id, {
        Tomo: tomo,
        Numero_Folio: numeroFolio,
        Folio: folio,
        Resultado: resultado,
        Numero_Personal: user?.numeroPersonal,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trabajos'] });
      queryClient.invalidateQueries({ queryKey: ['folio-sugerencia'] });
      queryClient.invalidateQueries({ queryKey: ['folio-tomo-estado'] });
      queryClient.invalidateQueries({ queryKey: ['folio-verificar'] });
      toast.success('Trabajo finalizado exitosamente');
      handleCerrarFinalizar();
    },
    onError: (err: any) => {
      toast.error('Error al finalizar el trabajo recepcional', {
        description: err.response?.data?.detalle || err.message,
      });
    },
  });

  const handleEnviar = (id: number) => {
    requestConfirmation({
      title: 'Enviar a recepción de documentos',
      message: '¿Enviar este trabajo recepcional a la Secretaría de Grupo para la recepción de documentos?',
      confirmText: 'Enviar',
      cancelText: 'Cancelar',
      variant: 'primary',
      onConfirm: () => {
        enviarMutation.mutate(id);
        handleCloseConfirmDialog();
      },
    });
  };

  const handleEliminar = (id: number) => {
    requestConfirmation({
      title: 'Eliminar trabajo',
      message: '¿Deseas eliminar este trabajo recepcional en borrador?',
      confirmText: 'Eliminar',
      cancelText: 'Cancelar',
      variant: 'danger',
      onConfirm: () => {
        eliminarMutation.mutate(id);
        handleCloseConfirmDialog();
      },
    });
  };

  const handleAceptar = (trabajo: TrabajoRecepcional) => {
    requestConfirmation({
      title: 'Validar trabajo recepcional',
      message: `¿Confirmas la validación del trabajo "${trabajo.Titulo}" por parte de la Secretaría de la Facultad?`,
      confirmText: 'Validar',
      cancelText: 'Cancelar',
      variant: 'primary',
      onConfirm: () => {
        validarMutation.mutate(trabajo.Id_TrabajoR);
        handleCloseConfirmDialog();
      },
    });
  };

  const handleSolicitarConfirmacionRechazo = (
    trabajoParaRechazar: TrabajoRecepcional | null,
    motivo: string
  ) => {
    if (!trabajoParaRechazar) return;
    const trabajoActual = trabajoParaRechazar;
    const estadoOrigen = normalizeEstadoNombre(
      trabajoActual.EstadoListum?.EstadoNombre || trabajoActual.EstadoLista?.EstadoNombre
    );
    const esDeFacultadAGrupo = estadoOrigen === 'Pendiente de validación';

    requestConfirmation({
      title: esDeFacultadAGrupo
        ? 'Confirmar devolución a Secretaría de Grupo'
        : 'Confirmar devolución al Profesor',
      message: esDeFacultadAGrupo
        ? `¿Rechazar el trabajo "${trabajoActual.Titulo}" y regresarlo a la Secretaría de Grupo (estado "En recepción") con las observaciones especificadas?`
        : `¿Rechazar el trabajo "${trabajoActual.Titulo}" y regresarlo al profesor en estado "En borrador" con las observaciones especificadas?`,
      confirmText: 'Sí, rechazar',
      cancelText: 'Cancelar',
      variant: 'danger',
      onConfirm: () => {
        rechazarMutation.mutate(
          { id: trabajoActual.Id_TrabajoR, motivo, estadoOrigen },
          {
            onSuccess: () => {
              handleCloseConfirmDialog();
              handleCerrarRechazar();
            },
            onError: () => {
              handleCloseConfirmDialog();
            },
          }
        );
      },
    });
  };

  const handleSolicitarConstancia = async (trabajo: TrabajoRecepcional, participante: any) => {
    const nombreDocente =
      `${participante.Academico?.Nombre || ''} ${participante.Academico?.ApellidoP || ''} ${participante.Academico?.ApellidoM || ''}`.trim() ||
      'Docente participante';
    const rolDocente =
      participante.RolDeParticipacion?.NombreRol ||
      participante.Rol_de_participacion?.NombreRol ||
      'Participante';

    const directorEnTurno = await documentoService.getDirectorEnTurnoVigente();

    if (!directorEnTurno) {
      toast.error(
        'No se pueden generar constancias hasta que haya un nuevo director en turno.'
      );
      requestConfirmation({
        title: 'Sin Director en Turno vigente',
        message:
          'No se pueden generar constancias hasta que haya un nuevo director en turno registrado cuyo periodo (fecha de inicio y fin) comprenda la fecha actual.',
        confirmText: 'Entendido',
        cancelText: 'Cerrar',
        variant: 'danger',
        onConfirm: () => {
          handleCloseConfirmDialog();
        },
      });
      return;
    }

    const firmaDirector = formatearFirmaDirectorEnTurno(directorEnTurno);

    requestConfirmation({
      title: 'Generar constancia de trabajo recepcional',
      message: `¿Desea generar la constancia de participación para el docente ${nombreDocente} con el rol de ${rolDocente} en el trabajo recepcional "${trabajo.Titulo}" (firmada por ${firmaDirector})?`,
      confirmText: 'Generar Constancia',
      cancelText: 'Cancelar',
      variant: 'primary',
      onConfirm: async () => {
        handleCloseConfirmDialog();
        try {
          const { generarConstanciaParticipacionPDF } = await import(
            '@/services/documentos/constanciaGenerator'
          );
          await generarConstanciaParticipacionPDF(trabajo, participante, directorEnTurno);
          toast.success('Constancia generada exitosamente', {
            description: `Se ha descargado la constancia para ${nombreDocente}.`,
          });
        } catch (error: any) {
          toast.error('Error al generar la constancia', {
            description: error?.message || 'No se pudo generar el documento.',
          });
        }
      },
    });
  };

  const handleEnviarAFacultad = async (trabajo: TrabajoRecepcional) => {
    // Verificar que la lista de documentos esté 100% completa antes de permitir enviar a validación
    let completo = !!trabajo.checklistCompleto;
    try {
      const checkData = await documentoService.getChecklistTrabajo(trabajo.Id_TrabajoR);
      completo = !!checkData.checklistCompleto;
    } catch {}

    if (!completo) {
      toast.error(
        'Solo se puede enviar a validación si ya se terminó de llenar toda la lista de documentos.'
      );
      return;
    }

    requestConfirmation({
      title: 'Enviar a validación de la Facultad',
      message: `¿Confirmas que todos los documentos del trabajo "${trabajo.Titulo}" han sido entregados y deseas enviarlo a la Secretaría de la Facultad para su validación?`,
      confirmText: 'Enviar a validación',
      cancelText: 'Cancelar',
      variant: 'primary',
      onConfirm: async () => {
        handleCloseConfirmDialog();
        try {
          await documentoService.generarActa(trabajo.Id_TrabajoR, {
            numeroPersonal: user?.numeroPersonal,
          });
          limpiarRechazoEnRecepcion(trabajo.Id_TrabajoR);
          toast.success('Expediente enviado a la Secretaría de la Facultad para su validación');
          queryClient.invalidateQueries({ queryKey: ['trabajos'] });
          marcarComoEnviadoAFacultad(trabajo.Id_TrabajoR);
        } catch (err: any) {
          toast.error('Error al enviar a validación de la Facultad', {
            description: err.response?.data?.detalle || err?.message || 'Intente nuevamente.',
          });
        }
      },
    });
  };

  const handleSaveTrabajo = async (payload: GuardarTrabajoPayload, trabajoToEdit: TrabajoRecepcional | null) => {
    if (trabajoToEdit) {
      await actualizarMutation.mutateAsync({ id: trabajoToEdit.Id_TrabajoR, payload });
    } else {
      await crearMutation.mutateAsync(payload);
    }
  };

  const handleGenerarActaSubmit = async (
    trabajoParaActa: TrabajoRecepcional | null,
    payload: { tomo: string; numeroFolio: string; folio: string }
  ) => {
    if (!trabajoParaActa) return;
    await generarActaMutation.mutateAsync({
      id: trabajoParaActa.Id_TrabajoR,
      tomo: payload.tomo,
      numeroFolio: payload.numeroFolio,
      folio: payload.folio,
    });
  };

  const handleFinalizarSubmit = async (
    trabajoParaFinalizar: TrabajoRecepcional | null,
    payload: {
      tomo?: string | number | null;
      numeroFolio?: string | number | null;
      folio: string;
      resultado: string;
    }
  ) => {
    if (!trabajoParaFinalizar) return;
    const tNum =
      payload.tomo !== undefined && payload.tomo !== null && payload.tomo !== ''
        ? Number(payload.tomo)
        : null;
    const fNum =
      payload.numeroFolio !== undefined && payload.numeroFolio !== null && payload.numeroFolio !== ''
        ? Number(payload.numeroFolio)
        : null;

    const id = trabajoParaFinalizar.Id_TrabajoR;

    await finalizarMutation.mutateAsync({
      id,
      tomo: tNum !== null && !isNaN(tNum) ? tNum : null,
      numeroFolio: fNum !== null && !isNaN(fNum) ? fNum : null,
      folio: payload.folio,
      resultado: payload.resultado,
    });
  };

  const asignarFolioMutation = useMutation({
    mutationFn: (data: { id: number; tomo?: number | null; numeroFolio?: number | null }) =>
      trabajoService.asignarFolio(data.id, {
        Tomo: data.tomo,
        Numero_Folio: data.numeroFolio,
        Numero_Personal: user?.numeroPersonal,
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['trabajos'] });
      queryClient.invalidateQueries({ queryKey: ['trabajo-detalle'] });
      queryClient.invalidateQueries({ queryKey: ['folio-sugerencia'] });
      queryClient.invalidateQueries({ queryKey: ['folio-tomo-estado'] });
      queryClient.invalidateQueries({ queryKey: ['folio-verificar'] });
      toast.success(data.mensaje || 'Folio actualizado exitosamente');
      if (handleCerrarAsignarFolio) {
        handleCerrarAsignarFolio();
      }
    },
    onError: (error: any) => {
      toast.error('Error al registrar el folio', {
        description: error.response?.data?.detalle || error.message || 'Intente nuevamente.',
      });
    },
  });

  const handleAsignarFolioSubmit = async (
    trabajoParaAsignarFolio: TrabajoRecepcional | null,
    payload: { tomo: number; numeroFolio: number }
  ) => {
    if (!trabajoParaAsignarFolio) return;
    await asignarFolioMutation.mutateAsync({
      id: trabajoParaAsignarFolio.Id_TrabajoR,
      tomo: payload.tomo,
      numeroFolio: payload.numeroFolio,
    });
  };

  return {
    handleEnviar,
    handleEliminar,
    handleAceptar,
    handleSolicitarConfirmacionRechazo,
    handleSolicitarConstancia,
    handleEnviarAFacultad,
    estaEnviadoAFacultad,
    handleSaveTrabajo,
    handleGenerarActaSubmit,
    handleFinalizarSubmit,
    handleAsignarFolioSubmit,

    isSending: enviarMutation.isPending,
    isDeleting: eliminarMutation.isPending,
    isValidating: validarMutation.isPending,
    isRejecting: rechazarMutation.isPending,
    isGenerandoActa: generarActaMutation.isPending,
    isFinalizando: finalizarMutation.isPending,
    isAsignandoFolio: asignarFolioMutation.isPending,
    isSaving: crearMutation.isPending || actualizarMutation.isPending,
  };
};
