import React from 'react';
import {
  Check,
  X,
  Files,
  CheckCircle2,
  MessageSquareWarning,
} from 'lucide-react';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';
import { normalizeEstadoNombre } from '@/utils/roleUtils';

interface TrabajoOpcionesCellProps {
  trabajo: TrabajoRecepcional;
  estadoNombre: string;
  isSecretariaGrupoUser: boolean;
  userCanRecibirDocumentos?: boolean;
  userCanValidarTrabajo: boolean;
  userCanFinalizarTrabajo: boolean;
  canEditarTrabajo: (estado?: string, trabajo?: TrabajoRecepcional) => boolean;
  canEliminarTrabajo: (estado?: string, trabajo?: TrabajoRecepcional) => boolean;
  canEnviarTrabajo?: (estado?: string, trabajo?: TrabajoRecepcional) => boolean;
  canRechazarTrabajo?: (estado?: string) => boolean;
  canVerMotivoRechazo?: (trabajo?: TrabajoRecepcional | null) => boolean;
  estaEnviadoAFacultad: (id: number) => boolean;
  onAbrirVerMotivo: (trabajo: TrabajoRecepcional) => void;
  onAbrirDocumentos: (trabajo: TrabajoRecepcional) => void;
  onEditar: (trabajo: TrabajoRecepcional) => void;
  onEliminar: (id: number) => void;
  onEnviar: (id: number) => void;
  onEnviarAFacultad: (trabajo: TrabajoRecepcional) => void;
  onAceptar: (trabajo: TrabajoRecepcional) => void;
  onAbrirRechazar: (trabajo: TrabajoRecepcional) => void;
  onAbrirFinalizar: (trabajo: TrabajoRecepcional) => void;
}

export const TrabajoOpcionesCell: React.FC<TrabajoOpcionesCellProps> = ({
  trabajo,
  estadoNombre: rawEstadoNombre,
  isSecretariaGrupoUser,
  userCanRecibirDocumentos,
  userCanValidarTrabajo,
  userCanFinalizarTrabajo,
  canEditarTrabajo,
  canEliminarTrabajo,
  canEnviarTrabajo,
  canVerMotivoRechazo,
  estaEnviadoAFacultad,
  onAbrirVerMotivo,
  onAbrirDocumentos,
  onEditar,
  onEliminar,
  onEnviar,
  onEnviarAFacultad,
  onAceptar,
  onAbrirRechazar,
  onAbrirFinalizar,
}) => {
  const estadoNombre = normalizeEstadoNombre(rawEstadoNombre);
  const isBorrador = estadoNombre === 'Borrador';
  const canGestionarRecepcion = userCanRecibirDocumentos ?? isSecretariaGrupoUser;
  const puedeVerMotivo = canVerMotivoRechazo
    ? canVerMotivoRechazo(trabajo)
    : !!trabajo.mensajeRechazo;

  if (isBorrador) {
    if (canEditarTrabajo(estadoNombre, trabajo) || canEliminarTrabajo(estadoNombre, trabajo)) {
      const puedeEnviar = canEnviarTrabajo
        ? canEnviarTrabajo(estadoNombre, trabajo)
        : canEditarTrabajo(estadoNombre, trabajo);
      return (
        <div className="flex flex-col items-center gap-1 w-full">
          {puedeVerMotivo && trabajo.mensajeRechazo && (
            <button
              onClick={() => onAbrirVerMotivo(trabajo)}
              className="w-16 py-0.5 rounded bg-[#5f6c7b] hover:bg-[#475569] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all flex items-center justify-center gap-1 cursor-pointer"
              title="Ver motivo y observaciones del rechazo"
            >
              <MessageSquareWarning className="w-2.5 h-2.5" />
              <span>Motivos</span>
            </button>
          )}
          {canEditarTrabajo(estadoNombre, trabajo) && (
            <button
              onClick={() => onEditar(trabajo)}
              className="w-16 py-0.5 rounded bg-[#f39c12] hover:bg-[#d68910] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all cursor-pointer"
            >
              Editar
            </button>
          )}
          {canEliminarTrabajo(estadoNombre, trabajo) && (
            <button
              onClick={() => onEliminar(trabajo.Id_TrabajoR)}
              className="w-16 py-0.5 rounded bg-[#e74c3c] hover:bg-[#c0392b] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all cursor-pointer"
            >
              Eliminar
            </button>
          )}
          {puedeEnviar && (
            <button
              onClick={() => onEnviar(trabajo.Id_TrabajoR)}
              className="w-16 py-0.5 rounded bg-[#3498db] hover:bg-[#2980b9] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all cursor-pointer"
            >
              Enviar
            </button>
          )}
        </div>
      );
    }

    return (
      <span className="text-[10px] font-semibold text-slate-500 italic">
        Borrador
      </span>
    );
  }

  if (estadoNombre === 'En recepción') {
    if (canGestionarRecepcion) {
      return (
        <div className="flex flex-col items-center gap-1 w-full">
          {puedeVerMotivo && trabajo.mensajeRechazo && (
            <button
              onClick={() => onAbrirVerMotivo(trabajo)}
              className="w-22 py-0.5 rounded bg-[#5f6c7b] hover:bg-[#475569] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all flex items-center justify-center gap-1 cursor-pointer"
              title="Ver motivo y observaciones del rechazo"
            >
              <MessageSquareWarning className="w-2.5 h-2.5" />
              <span>Motivos</span>
            </button>
          )}

          <button
            onClick={() => onAbrirDocumentos(trabajo)}
            className="w-22 py-0.5 rounded bg-[#003882] hover:bg-[#00275c] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all flex items-center justify-center gap-1 cursor-pointer"
            title="Recepción y control documental de los estudiantes"
          >
            <Files className="w-2.5 h-2.5" />
            <span>Documentación</span>
          </button>

          {canEditarTrabajo(estadoNombre, trabajo) && (
            <button
              onClick={() => onEditar(trabajo)}
              className="w-22 py-0.5 rounded bg-[#f39c12] hover:bg-[#d68910] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all cursor-pointer"
              title="Editar datos del trabajo recepcional"
            >
              Editar
            </button>
          )}

          {trabajo.checklistCompleto && !estaEnviadoAFacultad(trabajo.Id_TrabajoR) && (
            <button
              onClick={() => onEnviarAFacultad(trabajo)}
              className="w-22 py-0.5 rounded bg-[#00873e] hover:bg-[#007033] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all flex items-center justify-center cursor-pointer animate-fadeIn"
              title="Enviar expediente completo a la Secretaría de la Facultad para validación"
            >
              Enviar
            </button>
          )}
        </div>
      );
    }

    return (
      <span className="text-[10px] font-semibold text-slate-500 italic">
        En recepción
      </span>
    );
  }

  if (estadoNombre === 'Pendiente de validación') {
    if (userCanValidarTrabajo) {
      return (
        <div className="flex flex-col items-center gap-1 w-full">
          <button
            onClick={() => onAbrirDocumentos(trabajo)}
            className="w-16 py-0.5 rounded bg-[#003882] hover:bg-[#00275c] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all flex items-center justify-center gap-1 cursor-pointer"
            title="Consultar documentos de los estudiantes"
          >
            <Files className="w-2.5 h-2.5" />
            <span>Doc.</span>
          </button>

          <button
            onClick={() => onAceptar(trabajo)}
            className="w-16 py-0.5 rounded bg-[#00873e] hover:bg-[#007033] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all flex items-center justify-center gap-0.5 cursor-pointer"
            title="Aceptar y validar trabajo recepcional"
          >
            <Check className="w-2.5 h-2.5 stroke-[3]" />
            <span>Aceptar</span>
          </button>

          <button
            onClick={() => onAbrirRechazar(trabajo)}
            className="w-16 py-0.5 rounded bg-[#e74c3c] hover:bg-[#c0392b] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all flex items-center justify-center gap-0.5 cursor-pointer"
            title="Rechazar y regresar a Secretaría de Grupo con observaciones"
          >
            <X className="w-2.5 h-2.5 stroke-[3]" />
            <span>Rechazar</span>
          </button>
        </div>
      );
    }

    return (
      <span className="text-[10px] font-semibold text-slate-500 italic">
        Pendiente de validación
      </span>
    );
  }

  if (estadoNombre === 'Validado') {
    if (userCanFinalizarTrabajo) {
      return (
        <div className="flex flex-col items-center gap-1 w-full">
          <button
            onClick={() => onAbrirFinalizar(trabajo)}
            className="w-20 py-0.5 rounded bg-[#00873e] hover:bg-[#007033] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all cursor-pointer flex items-center justify-center gap-1 animate-fadeIn"
            title="Finalizar trabajo recepcional (asignar tomo, folio de acta y resultado)"
          >
            <CheckCircle2 className="w-2.5 h-2.5 stroke-[2.5]" />
            <span>Finalizar</span>
          </button>
          {canEditarTrabajo(estadoNombre, trabajo) && (
            <button
              onClick={() => onEditar(trabajo)}
              className="w-20 py-0.5 rounded bg-[#f39c12] hover:bg-[#d68910] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all cursor-pointer"
              title="Editar trabajo recepcional"
            >
              Editar
            </button>
          )}
        </div>
      );
    }

    return (
      <span className="text-[10px] font-semibold text-[#00873e] bg-emerald-50 px-1 py-0.5 rounded border border-emerald-200">
        Validado
      </span>
    );
  }

  if (estadoNombre === 'Finalizado') {
    if (canEditarTrabajo(estadoNombre, trabajo)) {
      return (
        <div className="flex flex-col items-center gap-1 w-full">
          <button
            onClick={() => onEditar(trabajo)}
            className="w-16 py-0.5 rounded bg-[#f39c12] hover:bg-[#d68910] active:scale-95 text-white font-bold text-[10px] shadow-2xs transition-all cursor-pointer"
            title="Editar libro/tomo y folio"
          >
            Editar
          </button>
        </div>
      );
    }

    return (
      <span className="text-[10px] font-semibold text-slate-500 italic">
        Finalizado
      </span>
    );
  }

  return (
    <span className="text-[10px] font-semibold text-slate-500 italic">
      {estadoNombre}
    </span>
  );
};
