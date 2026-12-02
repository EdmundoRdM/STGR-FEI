import { useState } from 'react';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';

export interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary' | 'warning';
  onConfirm: () => void;
}

export const useLandingModals = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [trabajoToEdit, setTrabajoToEdit] = useState<TrabajoRecepcional | null>(null);

  const handleRegistrar = () => {
    setTrabajoToEdit(null);
    setIsModalOpen(true);
  };

  const handleEditar = (trabajo: TrabajoRecepcional) => {
    setTrabajoToEdit(trabajo);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setTrabajoToEdit(null);
  };

  const [isDocumentosModalOpen, setIsDocumentosModalOpen] = useState(false);
  const [trabajoParaDocumentos, setTrabajoParaDocumentos] = useState<TrabajoRecepcional | null>(null);

  const handleAbrirDocumentos = (trabajo: TrabajoRecepcional) => {
    setTrabajoParaDocumentos(trabajo);
    setIsDocumentosModalOpen(true);
  };

  const handleCerrarDocumentos = () => {
    setIsDocumentosModalOpen(false);
    setTrabajoParaDocumentos(null);
  };

  const [isFinalizarModalOpen, setIsFinalizarModalOpen] = useState(false);
  const [trabajoParaFinalizar, setTrabajoParaFinalizar] = useState<TrabajoRecepcional | null>(null);

  const handleAbrirFinalizar = (trabajo: TrabajoRecepcional) => {
    setTrabajoParaFinalizar(trabajo);
    setIsFinalizarModalOpen(true);
  };

  const handleCerrarFinalizar = () => {
    setIsFinalizarModalOpen(false);
    setTrabajoParaFinalizar(null);
  };

  const [isRechazarModalOpen, setIsRechazarModalOpen] = useState(false);
  const [trabajoParaRechazar, setTrabajoParaRechazar] = useState<TrabajoRecepcional | null>(null);

  const handleAbrirRechazar = (trabajo: TrabajoRecepcional) => {
    setTrabajoParaRechazar(trabajo);
    setIsRechazarModalOpen(true);
  };

  const handleCerrarRechazar = () => {
    setIsRechazarModalOpen(false);
    setTrabajoParaRechazar(null);
  };

  const [isVerMotivoModalOpen, setIsVerMotivoModalOpen] = useState(false);
  const [trabajoParaVerMotivo, setTrabajoParaVerMotivo] = useState<TrabajoRecepcional | null>(null);

  const handleAbrirVerMotivo = (trabajo: TrabajoRecepcional) => {
    setTrabajoParaVerMotivo(trabajo);
    setIsVerMotivoModalOpen(true);
  };

  const handleCerrarVerMotivo = () => {
    setIsVerMotivoModalOpen(false);
    setTrabajoParaVerMotivo(null);
  };

  const [isGenerarActaModalOpen, setIsGenerarActaModalOpen] = useState(false);
  const [trabajoParaActa, setTrabajoParaActa] = useState<TrabajoRecepcional | null>(null);

  const handleAbrirGenerarActa = (trabajo: TrabajoRecepcional) => {
    setTrabajoParaActa(trabajo);
    setIsGenerarActaModalOpen(true);
  };

  const handleCerrarGenerarActa = () => {
    setIsGenerarActaModalOpen(false);
    setTrabajoParaActa(null);
  };

  const [isAsignarFolioModalOpen, setIsAsignarFolioModalOpen] = useState(false);
  const [trabajoParaAsignarFolio, setTrabajoParaAsignarFolio] = useState<TrabajoRecepcional | null>(null);

  const handleAbrirAsignarFolio = (trabajo: TrabajoRecepcional) => {
    setTrabajoParaAsignarFolio(trabajo);
    setIsAsignarFolioModalOpen(true);
  };

  const handleCerrarAsignarFolio = () => {
    setIsAsignarFolioModalOpen(false);
    setTrabajoParaAsignarFolio(null);
  };

  const [isDetalleModalOpen, setIsDetalleModalOpen] = useState(false);
  const [trabajoParaDetalle, setTrabajoParaDetalle] = useState<TrabajoRecepcional | null>(null);

  const handleAbrirDetalle = (trabajo: TrabajoRecepcional) => {
    setTrabajoParaDetalle(trabajo);
    setIsDetalleModalOpen(true);
  };

  const handleCerrarDetalle = () => {
    setIsDetalleModalOpen(false);
    setTrabajoParaDetalle(null);
  };

  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const handleCloseConfirmDialog = () => {
    setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
  };

  const requestConfirmation = (config: Omit<ConfirmDialogState, 'isOpen'>) => {
    setConfirmDialog({ ...config, isOpen: true });
  };

  return {
    isModalOpen,
    setIsModalOpen,
    trabajoToEdit,
    setTrabajoToEdit,
    handleRegistrar,
    handleEditar,
    handleCloseModal,

    isDocumentosModalOpen,
    trabajoParaDocumentos,
    handleAbrirDocumentos,
    handleCerrarDocumentos,

    isFinalizarModalOpen,
    trabajoParaFinalizar,
    handleAbrirFinalizar,
    handleCerrarFinalizar,

    isRechazarModalOpen,
    trabajoParaRechazar,
    handleAbrirRechazar,
    handleCerrarRechazar,

    isVerMotivoModalOpen,
    trabajoParaVerMotivo,
    handleAbrirVerMotivo,
    handleCerrarVerMotivo,

    isGenerarActaModalOpen,
    trabajoParaActa,
    handleAbrirGenerarActa,
    handleCerrarGenerarActa,

    isAsignarFolioModalOpen,
    trabajoParaAsignarFolio,
    handleAbrirAsignarFolio,
    handleCerrarAsignarFolio,

    isDetalleModalOpen,
    trabajoParaDetalle,
    handleAbrirDetalle,
    handleCerrarDetalle,

    confirmDialog,
    handleCloseConfirmDialog,
    requestConfirmation,
  };
};
