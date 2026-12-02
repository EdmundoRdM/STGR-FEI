import React, { useMemo, useState } from 'react';
import { AlertCircle, Globe, UserPlus, Info } from 'lucide-react';
import { SearchableSelect, type SelectOption } from '@/presentation/components/SearchableSelect';
import { ROLES_PARTICIPACION_OPCIONES } from '../constants/trabajoCatalogos';
import { RegistrarParticipanteExternoModal } from './RegistrarParticipanteExternoModal';
import type { ParticipanteExterno } from '@/domain/models/trabajo.types';

interface ComiteAcademicoFormSectionProps {
  academicosOptions: SelectOption[];
  directorId?: string | number;
  setDirectorId: (val: string | number | undefined) => void;
  codirectorId?: string | number;
  setCodirectorId: (val: string | number | undefined) => void;
  presidenteId?: string | number;
  setPresidenteId: (val: string | number | undefined) => void;
  secretarioId?: string | number;
  setSecretarioId: (val: string | number | undefined) => void;
  vocalId?: string | number;
  setVocalId: (val: string | number | undefined) => void;
  sinodalId?: string | number;
  setSinodalId: (val: string | number | undefined) => void;
  errors?: { [key: string]: string };

  participantesExternosOptions: SelectOption[];
  participanteExternoId?: string | number;
  setParticipanteExternoId: (val: string | number | undefined) => void;
  participanteExternoRolId: number;
  setParticipanteExternoRolId: (val: number) => void;
  incluirParticipanteExterno: boolean;
  setIncluirParticipanteExterno: (val: boolean) => void;
  onCrearParticipanteExternoSuccess?: (nuevo: ParticipanteExterno) => void;
}

export const ComiteAcademicoFormSection: React.FC<ComiteAcademicoFormSectionProps> = ({
  academicosOptions,
  directorId,
  setDirectorId,
  codirectorId,
  setCodirectorId,
  presidenteId,
  setPresidenteId,
  secretarioId,
  setSecretarioId,
  vocalId,
  setVocalId,
  sinodalId,
  setSinodalId,
  errors = {},

  participantesExternosOptions,
  participanteExternoId,
  setParticipanteExternoId,
  participanteExternoRolId,
  setParticipanteExternoRolId,
  incluirParticipanteExterno,
  setIncluirParticipanteExterno,
  onCrearParticipanteExternoSuccess,
}) => {
  const [isModalRegistroExternoOpen, setIsModalRegistroExternoOpen] = useState(false);

  const getOptionsExcluding = (excludedIds: (string | number | undefined)[]) => {
    const validExcluded = new Set(
      excludedIds
        .filter((id): id is string | number => id !== undefined && id !== '')
        .map(String)
    );
    return academicosOptions.filter((opt) => !validExcluded.has(String(opt.value)));
  };

  // Director: no excluye Presidente (el Director puede fungir también como Presidente)
  const directorOptions = useMemo(
    () => getOptionsExcluding([codirectorId, secretarioId, vocalId, sinodalId]),
    [academicosOptions, codirectorId, secretarioId, vocalId, sinodalId]
  );

  const codirectorOptions = useMemo(
    () => getOptionsExcluding([directorId, presidenteId, secretarioId, vocalId, sinodalId]),
    [academicosOptions, directorId, presidenteId, secretarioId, vocalId, sinodalId]
  );

  // Presidente: opcional; puede ser el mismo Director o un profesor distinto
  const presidenteOptions = useMemo(
    () => getOptionsExcluding([codirectorId, secretarioId, vocalId, sinodalId]),
    [academicosOptions, codirectorId, secretarioId, vocalId, sinodalId]
  );

  const secretarioOptions = useMemo(
    () => getOptionsExcluding([directorId, codirectorId, presidenteId, vocalId, sinodalId]),
    [academicosOptions, directorId, codirectorId, presidenteId, vocalId, sinodalId]
  );

  const vocalOptions = useMemo(
    () => getOptionsExcluding([directorId, codirectorId, presidenteId, secretarioId, sinodalId]),
    [academicosOptions, directorId, codirectorId, presidenteId, secretarioId, sinodalId]
  );

  const sinodalOptions = useMemo(
    () => getOptionsExcluding([directorId, codirectorId, presidenteId, secretarioId, vocalId]),
    [academicosOptions, directorId, codirectorId, presidenteId, secretarioId, vocalId]
  );

  const directorEsPresidente = Boolean(
    directorId && presidenteId && String(directorId) === String(presidenteId)
  );

  const rolExternoEs = (idRol: number) =>
    Boolean(incluirParticipanteExterno && participanteExternoId && participanteExternoRolId === idRol);

  const nombreRolExterno = useMemo(() => {
    return (
      ROLES_PARTICIPACION_OPCIONES.find((r) => r.id === participanteExternoRolId)?.nombre ||
      'Participante'
    );
  }, [participanteExternoRolId]);

  const participanteExternoSeleccionadoLabel = useMemo(() => {
    if (!participanteExternoId) return null;
    const found = participantesExternosOptions.find(
      (opt) => String(opt.value) === String(participanteExternoId)
    );
    return found ? found.label : null;
  }, [participanteExternoId, participantesExternosOptions]);

  return (
    <div className="space-y-4 bg-white/40 p-4 rounded-xl border border-slate-300/60">
      <div className="border-b border-slate-200 pb-2 flex flex-col gap-1">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">
          Participantes del Comité:
        </h3>
        <p className="text-[11px] text-slate-500">
          <strong>Director</strong>, <strong>Secretario</strong> y <strong>Vocal</strong> son
          obligatorios. El Director puede fungir también como Presidente. Codirector y Sinodal/Lector
          son opcionales. Puede incluir también un colaborador externo.
        </p>
      </div>

      {errors.comite && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errors.comite}</span>
        </div>
      )}

      <div className="space-y-1">
        {rolExternoEs(1) ? (
          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 flex items-start gap-2">
            <Info className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Director asignado al Participante Externo:</p>
              <p className="text-[11px] text-purple-700">
                {participanteExternoSeleccionadoLabel || 'Participante externo seleccionado'}
              </p>
            </div>
          </div>
        ) : (
          <SearchableSelect
            label="Director: *"
            options={directorOptions}
            value={directorId}
            onChange={setDirectorId}
            placeholder="-- Seleccionar Director --"
            error={errors.director}
          />
        )}
      </div>

      <div className="space-y-1">
        {rolExternoEs(2) ? (
          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 flex items-start gap-2">
            <Info className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Codirector asignado al Participante Externo:</p>
              <p className="text-[11px] text-purple-700">
                {participanteExternoSeleccionadoLabel || 'Participante externo seleccionado'}
              </p>
            </div>
          </div>
        ) : (
          <SearchableSelect
            label="Codirector (Opcional):"
            options={codirectorOptions}
            value={codirectorId}
            onChange={setCodirectorId}
            placeholder="-- Seleccionar Codirector (opcional) --"
            error={errors.codirector}
          />
        )}
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-700">Presidente (Opcional):</label>
          {directorId && !directorEsPresidente && !rolExternoEs(3) && (
            <button
              type="button"
              onClick={() => setPresidenteId(directorId)}
              className="text-[10.5px] font-semibold text-[#003882] hover:underline cursor-pointer"
            >
              Asignar al Director como Presidente
            </button>
          )}
          {directorEsPresidente && (
            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
              El Director funge como Presidente
            </span>
          )}
        </div>
        {rolExternoEs(3) ? (
          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 flex items-start gap-2">
            <Info className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Presidente asignado al Participante Externo:</p>
              <p className="text-[11px] text-purple-700">
                {participanteExternoSeleccionadoLabel || 'Participante externo seleccionado'}
              </p>
            </div>
          </div>
        ) : (
          <SearchableSelect
            options={presidenteOptions}
            value={presidenteId}
            onChange={setPresidenteId}
            placeholder="-- Seleccionar Presidente (o asignar Director) --"
            error={errors.presidente}
          />
        )}
      </div>

      <div className="space-y-1">
        {rolExternoEs(4) ? (
          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 flex items-start gap-2">
            <Info className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Secretario asignado al Participante Externo:</p>
              <p className="text-[11px] text-purple-700">
                {participanteExternoSeleccionadoLabel || 'Participante externo seleccionado'}
              </p>
            </div>
          </div>
        ) : (
          <SearchableSelect
            label="Secretario: *"
            options={secretarioOptions}
            value={secretarioId}
            onChange={setSecretarioId}
            placeholder="-- Seleccionar Secretario --"
            error={errors.secretario}
          />
        )}
      </div>

      <div className="space-y-1">
        {rolExternoEs(5) ? (
          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 flex items-start gap-2">
            <Info className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Vocal asignado al Participante Externo:</p>
              <p className="text-[11px] text-purple-700">
                {participanteExternoSeleccionadoLabel || 'Participante externo seleccionado'}
              </p>
            </div>
          </div>
        ) : (
          <SearchableSelect
            label="Vocal: *"
            options={vocalOptions}
            value={vocalId}
            onChange={setVocalId}
            placeholder="-- Seleccionar Vocal --"
            error={errors.vocal}
          />
        )}
      </div>

      <div className="space-y-1">
        {rolExternoEs(6) ? (
          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 flex items-start gap-2">
            <Info className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Sinodal/Lector asignado al Participante Externo:</p>
              <p className="text-[11px] text-purple-700">
                {participanteExternoSeleccionadoLabel || 'Participante externo seleccionado'}
              </p>
            </div>
          </div>
        ) : (
          <SearchableSelect
            label="Sinodal / Lector (Opcional):"
            options={sinodalOptions}
            value={sinodalId}
            onChange={setSinodalId}
            placeholder="-- Seleccionar Sinodal o Lector (opcional) --"
            error={errors.sinodal}
          />
        )}
      </div>

      <div className="pt-3 border-t border-slate-300/80 space-y-3">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={incluirParticipanteExterno}
              onChange={(e) => {
                const checked = e.target.checked;
                setIncluirParticipanteExterno(checked);
                if (!checked) {
                  setParticipanteExternoId(undefined);
                }
              }}
              className="w-4 h-4 rounded text-[#003882] focus:ring-[#003882]/30 border-slate-300 cursor-pointer"
            />
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#003882]" />
              ¿Incluir participante externo? (Opcional)
            </span>
          </label>

          {incluirParticipanteExterno && (
            <button
              type="button"
              onClick={() => setIsModalRegistroExternoOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#003882] hover:text-[#002a63] hover:underline cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>+ Nuevo externo</span>
            </button>
          )}
        </div>

        {incluirParticipanteExterno && (
          <div className="space-y-3 p-3 bg-white/70 border border-slate-300/80 rounded-xl shadow-xs animate-fadeIn">
            <SearchableSelect
              label="Seleccionar participante externo:"
              options={participantesExternosOptions}
              value={participanteExternoId}
              onChange={setParticipanteExternoId}
              placeholder="-- Buscar participante externo por nombre o institución --"
              error={errors.participanteExterno}
            />

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Rol del participante externo:
              </label>
              <select
                value={participanteExternoRolId}
                onChange={(e) => setParticipanteExternoRolId(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003882]/20 focus:border-[#003882] cursor-pointer"
              >
                {ROLES_PARTICIPACION_OPCIONES.map((rol) => (
                  <option key={rol.id} value={rol.id}>
                    {rol.nombre}
                  </option>
                ))}
              </select>
            </div>

            {participanteExternoId && (
              <div className="p-2 rounded-lg bg-blue-50 border border-blue-200 text-[11px] text-blue-900 flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  El participante externo funge como <strong>{nombreRolExterno}</strong> en este
                  trabajo recepcional.
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      <RegistrarParticipanteExternoModal
        isOpen={isModalRegistroExternoOpen}
        onClose={() => setIsModalRegistroExternoOpen(false)}
        onSuccess={(nuevo) => {
          onCrearParticipanteExternoSuccess?.(nuevo);
        }}
      />
    </div>
  );
};
