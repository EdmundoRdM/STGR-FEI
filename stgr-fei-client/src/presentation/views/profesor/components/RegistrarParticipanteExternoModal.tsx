import React, { useState } from 'react';
import { X, UserPlus, Building, Mail, User, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  participanteExternoService,
  type CrearParticipanteExternoPayload,
} from '@/services/participantesExternos/participanteExternoService';
import type { ParticipanteExterno } from '@/domain/models/trabajo.types';

interface RegistrarParticipanteExternoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (nuevo: ParticipanteExterno) => void;
}

export const RegistrarParticipanteExternoModal: React.FC<
  RegistrarParticipanteExternoModalProps
> = ({ isOpen, onClose, onSuccess }) => {
  const [nombre, setNombre] = useState('');
  const [apellidoP, setApellidoP] = useState('');
  const [apellidoM, setApellidoM] = useState('');
  const [correoElectronico, setCorreoElectronico] = useState('');
  const [institucion, setInstitucion] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: { [key: string]: string } = {};

    const trimNombre = nombre.trim();
    const trimApellidoP = apellidoP.trim();
    const trimApellidoM = apellidoM.trim();
    const trimCorreo = correoElectronico.trim();
    const trimInstitucion = institucion.trim();

    if (!trimNombre) {
      newErrors.nombre = 'El nombre es obligatorio.';
    } else if (trimNombre.length < 2) {
      newErrors.nombre = 'El nombre debe tener al menos 2 caracteres.';
    }

    if (!trimApellidoP) {
      newErrors.apellidoP = 'El apellido paterno es obligatorio.';
    } else if (trimApellidoP.length < 2) {
      newErrors.apellidoP = 'El apellido paterno debe tener al menos 2 caracteres.';
    }

    if (trimCorreo) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimCorreo)) {
        newErrors.correoElectronico = 'Ingrese un correo electrónico válido.';
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: CrearParticipanteExternoPayload = {
        Nombre: trimNombre,
        ApellidoP: trimApellidoP,
        ApellidoM: trimApellidoM || null,
        CorreoElectronico: trimCorreo || null,
        Institucion: trimInstitucion || null,
      };

      const nuevo = await participanteExternoService.crearParticipanteExterno(payload);
      toast.success(
        `Participante externo "${nuevo.Nombre} ${nuevo.ApellidoP}" registrado exitosamente.`
      );
      onSuccess(nuevo);
      onClose();
    } catch (err: any) {
      const detalle = err.response?.data?.detalle || err.message || 'Error al registrar participante externo.';
      toast.error('No se pudo registrar al participante externo', {
        description: detalle,
      });
      setErrors((prev) => ({ ...prev, api: detalle }));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div className="w-full max-w-lg bg-[#e2e5ea] border border-slate-300 rounded-2xl shadow-2xl p-6 text-slate-800 relative transition-all my-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-300 transition-colors cursor-pointer"
          aria-label="Cerrar modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-4 flex items-center gap-2.5 text-left border-b border-slate-300/80 pb-3">
          <div className="p-2 rounded-xl bg-[#003882]/10 text-[#003882]">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 tracking-tight">
              Registrar Participante Externo
            </h3>
            <p className="text-xs text-slate-600">
              Agregue un colaborador externo (codirector o sinodal) a la base de datos institucional.
            </p>
          </div>
        </div>

        {errors.api && (
          <div className="mb-4 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errors.api}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre(s): *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={nombre}
                  onChange={(e) => {
                    setNombre(e.target.value);
                    if (errors.nombre) setErrors((prev) => ({ ...prev, nombre: '' }));
                  }}
                  placeholder="Ej. Roberto"
                  className={`w-full pl-9 pr-3 py-2 rounded-xl border bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                    errors.nombre
                      ? 'border-red-400 focus:ring-red-300'
                      : 'border-slate-300 focus:ring-[#003882]/20 focus:border-[#003882]'
                  }`}
                />
              </div>
              {errors.nombre && <p className="text-[11px] text-red-600 mt-1">{errors.nombre}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Apellido Paterno: *
              </label>
              <input
                type="text"
                value={apellidoP}
                onChange={(e) => {
                  setApellidoP(e.target.value);
                  if (errors.apellidoP) setErrors((prev) => ({ ...prev, apellidoP: '' }));
                }}
                placeholder="Ej. Martínez"
                className={`w-full px-3 py-2 rounded-xl border bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                  errors.apellidoP
                    ? 'border-red-400 focus:ring-red-300'
                    : 'border-slate-300 focus:ring-[#003882]/20 focus:border-[#003882]'
                }`}
              />
              {errors.apellidoP && (
                <p className="text-[11px] text-red-600 mt-1">{errors.apellidoP}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Apellido Materno (Opcional):
            </label>
            <input
              type="text"
              value={apellidoM}
              onChange={(e) => setApellidoM(e.target.value)}
              placeholder="Ej. Soto"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003882]/20 focus:border-[#003882]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Correo Electrónico (Opcional):
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="email"
                value={correoElectronico}
                onChange={(e) => {
                  setCorreoElectronico(e.target.value);
                  if (errors.correoElectronico) {
                    setErrors((prev) => ({ ...prev, correoElectronico: '' }));
                  }
                }}
                placeholder="ejemplo@institucion.org"
                className={`w-full pl-9 pr-3 py-2 rounded-xl border bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                  errors.correoElectronico
                    ? 'border-red-400 focus:ring-red-300'
                    : 'border-slate-300 focus:ring-[#003882]/20 focus:border-[#003882]'
                }`}
              />
            </div>
            {errors.correoElectronico && (
              <p className="text-[11px] text-red-600 mt-1">{errors.correoElectronico}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Institución u Organización de Procedencia (Opcional):
            </label>
            <div className="relative">
              <Building className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={institucion}
                onChange={(e) => setInstitucion(e.target.value)}
                placeholder="Ej. CINVESTAV Guadalajara, Oracle México, INECOL..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#003882]/20 focus:border-[#003882]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-300/80 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-[#003882] hover:bg-[#002a63] text-white font-bold text-xs transition-all cursor-pointer shadow-md hover:shadow-lg disabled:opacity-50 flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Registrando...' : 'Registrar y Seleccionar'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
