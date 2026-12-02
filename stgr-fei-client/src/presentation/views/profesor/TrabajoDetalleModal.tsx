import React, { useEffect, useState } from 'react';
import {
  X,
  BookOpen,
  Calendar,
  MapPin,
  Clock,
  Award,
  GraduationCap,
  Users,
  FileText,
  Files,
  Check,
  CheckCircle2,
  Edit3,
  Trash2,
  Send,
  MessageSquareWarning,
  AlertCircle,
} from 'lucide-react';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';
import type { StatusFilter } from '@/controllers/hooks/useTrabajosFilter';
import { normalizeEstadoNombre } from '@/utils/roleUtils';
import { formatFolioDisplay, tieneFolioAsignado } from '@/utils/folioUtils';

interface TrabajoDetalleModalProps {
  isOpen: boolean;
  onClose: () => void;
  trabajo: TrabajoRecepcional | null;
  openedFromTab?: StatusFilter;
  isSecretariaGrupoUser: boolean;
  userCanRecibirDocumentos: boolean;
  userCanValidarTrabajo: boolean;
  userCanFinalizarTrabajo: boolean;
  userCanGenerarConstancia: boolean;
  canEditarTrabajo: (estado?: string, trabajo?: TrabajoRecepcional) => boolean;
  canEliminarTrabajo: (estado?: string, trabajo?: TrabajoRecepcional) => boolean;
  canEnviarTrabajo?: (estado?: string, trabajo?: TrabajoRecepcional) => boolean;
  canRechazarTrabajo?: (estado?: string) => boolean;
  canVerMotivoRechazo?: (trabajo?: TrabajoRecepcional | null) => boolean;
  estaEnviadoAFacultad: (id: number) => boolean;
  onSolicitarConstancia: (trabajo: TrabajoRecepcional, participante: any) => void;
  onAbrirVerMotivo: (trabajo: TrabajoRecepcional) => void;
  onAbrirDocumentos: (trabajo: TrabajoRecepcional) => void;
  onEditar: (trabajo: TrabajoRecepcional) => void;
  onEliminar: (id: number) => void;
  onEnviar: (id: number) => void;
  onEnviarAFacultad: (trabajo: TrabajoRecepcional) => void;
  onAceptar: (trabajo: TrabajoRecepcional) => void;
  onAbrirRechazar: (trabajo: TrabajoRecepcional) => void;
  onAbrirFinalizar: (trabajo: TrabajoRecepcional) => void;
  onAbrirAsignarFolio?: (trabajo: TrabajoRecepcional) => void;
}

const MESES_LARGOS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const formatFechaCompleta = (fechaIso?: string | null): string => {
  if (!fechaIso) return 'Por programar';
  const [datePart] = fechaIso.split('T');
  if (!datePart) return 'Por programar';
  const parts = datePart.split('-');
  if (parts.length !== 3) return datePart;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const mes = MESES_LARGOS[monthIdx] || parts[1];
  return `${day} de ${mes} de ${year}`;
};

const formatHorarioDefensa = (inicioIso?: string | null, finIso?: string | null): string | null => {
  if (!inicioIso || !inicioIso.includes('T')) return null;
  const hIni = inicioIso.split('T')[1].substring(0, 5);
  const hFin = finIso && finIso.includes('T') ? finIso.split('T')[1].substring(0, 5) : '';
  if (hIni && hFin) return `${hIni} - ${hFin} hrs`;
  if (hIni) return `${hIni} hrs`;
  return null;
};

const getRolPriority = (rol: string): number => {
  const norm = rol.toLowerCase().trim();
  if (norm === 'director') return 1;
  if (norm === 'codirector') return 2;
  if (norm === 'presidente') return 3;
  if (norm === 'secretario') return 4;
  if (norm === 'vocal') return 5;
  return 6;
};

export const TrabajoDetalleModal: React.FC<TrabajoDetalleModalProps> = ({
  isOpen,
  onClose,
  trabajo,
  openedFromTab = 'todos',
  isSecretariaGrupoUser,
  userCanValidarTrabajo,
  userCanFinalizarTrabajo,
  userCanGenerarConstancia,
  userCanRecibirDocumentos,
  canEditarTrabajo,
  canEliminarTrabajo,
  canEnviarTrabajo,
  canRechazarTrabajo,
  canVerMotivoRechazo,
  onSolicitarConstancia,
  onAbrirVerMotivo,
  onAbrirDocumentos,
  onEditar,
  onEliminar,
  onEnviar,
  onEnviarAFacultad,
  onAceptar,
  onAbrirRechazar,
  onAbrirFinalizar,
  onAbrirAsignarFolio,
}) => {
  const [aperturaRef, setAperturaRef] = useState<{
    idTrabajo: number;
    estadoInicial: string;
    tabInicial: StatusFilter;
  } | null>(null);

  useEffect(() => {
    if (isOpen && trabajo) {
      const raw =
        trabajo.EstadoListum?.EstadoNombre || trabajo.EstadoLista?.EstadoNombre || 'Borrador';
      const norm = normalizeEstadoNombre(raw);
      setAperturaRef((prev) => {
        if (prev && prev.idTrabajo === trabajo.Id_TrabajoR) {
          return prev;
        }
        return {
          idTrabajo: trabajo.Id_TrabajoR,
          estadoInicial: norm,
          tabInicial: openedFromTab,
        };
      });
    } else if (!isOpen) {
      setAperturaRef(null);
    }
  }, [isOpen, trabajo?.Id_TrabajoR, openedFromTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !trabajo) return null;

  const estadoRaw =
    trabajo.EstadoListum?.EstadoNombre || trabajo.EstadoLista?.EstadoNombre || 'Borrador';
  const estadoNombre = normalizeEstadoNombre(estadoRaw);

  const estadoInicialAlAbrir =
    aperturaRef && aperturaRef.idTrabajo === trabajo.Id_TrabajoR
      ? aperturaRef.estadoInicial
      : estadoNombre;
  const tabAlAbrir =
    aperturaRef && aperturaRef.idTrabajo === trabajo.Id_TrabajoR
      ? aperturaRef.tabInicial
      : openedFromTab;

  const cambioDeEstadoEnSesion = estadoNombre !== estadoInicialAlAbrir;

  const isBorrador = estadoNombre === 'Borrador';
  const isEnRecepcion = estadoNombre === 'En recepción';
  const isPendienteValidacion = estadoNombre === 'Pendiente de validación';
  const isValidado = estadoNombre === 'Validado';
  const isFinalizado = estadoNombre === 'Finalizado';

  // Solo mostrar Folio y Resultado si el trabajo está Finalizado y se abrió desde "Finalizado" o "Todos"
  const mostrarFolioYResultado =
    isFinalizado && (tabAlAbrir === 'finalizado' || tabAlAbrir === 'todos');

  // Las acciones del pie de modal dependen del tab desde donde se abrió (su propio tab o "Todos") y del estado del trabajo
  const mostrarAccionesBorrador =
    isBorrador && (tabAlAbrir === 'borrador' || tabAlAbrir === 'todos');
  const mostrarAccionesEnRecepcion =
    isEnRecepcion && (tabAlAbrir === 'en_recepcion' || tabAlAbrir === 'todos');
  const mostrarAccionesPendienteValidacion =
    isPendienteValidacion && (tabAlAbrir === 'pendiente_validacion' || tabAlAbrir === 'todos');
  const mostrarAccionesValidado =
    isValidado && (tabAlAbrir === 'validado' || tabAlAbrir === 'todos');
  const mostrarAccionesFinalizado =
    isFinalizado && (tabAlAbrir === 'finalizado' || tabAlAbrir === 'todos');
  const mostrarAvisoCambioDeTab = cambioDeEstadoEnSesion && tabAlAbrir !== 'todos';

  const canEditar = canEditarTrabajo(estadoNombre, trabajo);
  const canEliminar = canEliminarTrabajo(estadoNombre, trabajo);
  const canEnviar = canEnviarTrabajo ? canEnviarTrabajo(estadoNombre, trabajo) : canEditar;
  const canGestionarRecepcion = userCanRecibirDocumentos || isSecretariaGrupoUser;
  const canRechazarEnRecepcion = canRechazarTrabajo
    ? canRechazarTrabajo(estadoNombre)
    : canGestionarRecepcion;
  const canRechazarEnPendiente = canRechazarTrabajo
    ? canRechazarTrabajo(estadoNombre)
    : userCanValidarTrabajo;
  const puedeVerMotivoRechazo =
    !!trabajo.mensajeRechazo &&
    (canVerMotivoRechazo ? canVerMotivoRechazo(trabajo) : true);

  const participantesRaw = trabajo.academicos || trabajo.ParticipantesTrabajos || [];
  const participantes = [...participantesRaw].sort((a: any, b: any) => {
    const rolA = a.RolDeParticipacion?.NombreRol || a.Rol_de_participacion?.NombreRol || '';
    const rolB = b.RolDeParticipacion?.NombreRol || b.Rol_de_participacion?.NombreRol || '';
    return getRolPriority(rolA) - getRolPriority(rolB);
  });

  const participantesExternosRaw: any[] =
    trabajo.participantesExternos ||
    (trabajo as any).ParticipantesExternosTrabajos ||
    [];
  const participantesExternos = [...participantesExternosRaw].sort((a: any, b: any) => {
    const rolA = a.RolDeParticipacion?.NombreRol || a.Rol_de_participacion?.NombreRol || '';
    const rolB = b.RolDeParticipacion?.NombreRol || b.Rol_de_participacion?.NombreRol || '';
    return getRolPriority(rolA) - getRolPriority(rolB);
  });

  const estudiantes = trabajo.estudiantes || trabajo.EstudianteTrabajos || [];
  const horarioDefensa = formatHorarioDefensa(trabajo.Fecha_defensa, trabajo.Fecha_fin_defensa);

  const renderEstadoBadge = () => {
    if (trabajo.mensajeRechazo && puedeVerMotivoRechazo && (isBorrador || isEnRecepcion)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-800 font-bold text-xs border border-red-200">
          <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
          Rechazado
        </span>
      );
    }
    if (isValidado) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
          Validado
        </span>
      );
    }
    if (isFinalizado) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200 text-slate-800 font-bold text-xs border border-slate-300">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-600" />
          Finalizado
        </span>
      );
    }
    if (isPendienteValidacion) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 font-bold text-xs border border-indigo-200">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
          Pendiente de validación
        </span>
      );
    }
    if (isEnRecepcion) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-[#003882] font-bold text-xs border border-blue-200">
          <span className="w-1.5 h-1.5 rounded-full bg-[#003882]" />
          En recepción
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-bold text-xs border border-amber-300">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        En borrador
      </span>
    );
  };

  const folioDisplay = formatFolioDisplay(trabajo);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detalle-trabajo-titulo"
    >
      <div
        className="w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-2xl text-slate-800 relative transition-all my-auto max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="space-y-2 pr-4">
            <div className="flex flex-wrap items-center gap-2">
              {renderEstadoBadge()}

              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-blue-100/90 text-[#1e40af] font-semibold text-xs">
                {trabajo.Modalidad || 'Tesis'}
              </span>

              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-200/75 text-slate-700 font-semibold text-xs">
                {trabajo.Carrera?.NombreCarrera || 'Ingeniería de Software'}
              </span>
            </div>

            <h2
              id="detalle-trabajo-titulo"
              className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug"
            >
              {trabajo.Titulo}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/80 transition-colors cursor-pointer shrink-0"
            aria-label="Cerrar detalle del trabajo"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Alerta de Observaciones / Rechazo si existe y el usuario actual tiene permiso para verla */}
          {(isBorrador || isEnRecepcion) && puedeVerMotivoRechazo && trabajo.mensajeRechazo && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-red-100 text-red-700 shrink-0 mt-0.5">
                  <MessageSquareWarning className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-red-900 uppercase tracking-wider">
                    {isEnRecepcion
                      ? 'Observaciones de la Secretaría de la Facultad'
                      : 'Observaciones del rechazo (Secretaría de Grupo)'}
                  </h4>
                  <p className="text-xs text-red-800 leading-relaxed whitespace-pre-wrap">
                    {trabajo.mensajeRechazo.Mensaje}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onAbrirVerMotivo(trabajo)}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-red-100 text-red-700 border border-red-300 font-bold text-xs transition-colors shrink-0 self-end sm:self-center cursor-pointer"
              >
                Ver detalle
              </button>
            </div>
          )}

          <div
            className={`grid grid-cols-1 ${
              mostrarFolioYResultado ? 'sm:grid-cols-3' : 'sm:grid-cols-1'
            } gap-3.5`}
          >
            {mostrarFolioYResultado && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 space-y-1">
                <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                  <BookOpen className="w-3.5 h-3.5 text-[#003882]" />
                  <span>Libro / Folio de Acta</span>
                </div>
                <p
                  className={`text-sm font-bold ${
                    folioDisplay === 'Sin asignar'
                      ? 'text-slate-400 italic font-normal'
                      : 'text-slate-900'
                  }`}
                >
                  {folioDisplay}
                </p>
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                <Calendar className="w-3.5 h-3.5 text-[#00873e]" />
                <span>Defensa Recepcional</span>
              </div>
              {trabajo.Fecha_defensa ? (
                <div
                  className={
                    mostrarFolioYResultado
                      ? 'space-y-0.5'
                      : 'flex flex-wrap items-center gap-x-5 gap-y-1 pt-0.5'
                  }
                >
                  <p className="text-xs font-bold text-slate-900">
                    {formatFechaCompleta(trabajo.Fecha_defensa)}
                  </p>
                  {horarioDefensa && (
                    <p className="text-[11px] text-slate-600 flex items-center gap-1 font-medium">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>{horarioDefensa}</span>
                    </p>
                  )}
                  {trabajo.Lugar?.Nombre && (
                    <p className="text-[11px] text-emerald-800 font-semibold flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#00873e]" />
                      <span>{trabajo.Lugar.Nombre}</span>
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-400 italic">Por programar</p>
              )}
            </div>

            {mostrarFolioYResultado && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 space-y-1">
                <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                  <Award className="w-3.5 h-3.5 text-amber-600" />
                  <span>Resultado Obtenido</span>
                </div>
                <p
                  className={`text-xs sm:text-sm font-bold leading-snug ${
                    !trabajo.Resultado || trabajo.Resultado === 'Pendiente'
                      ? 'text-slate-400 italic font-normal'
                      : 'text-emerald-800'
                  }`}
                >
                  {trabajo.Resultado && trabajo.Resultado !== 'Pendiente'
                    ? trabajo.Resultado
                    : 'Pendiente'}
                </p>
              </div>
            )}
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="bg-slate-100/80 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-[#003882]" />
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Estudiante(s) ({estudiantes.length})
                </h3>
              </div>

              {!isBorrador && trabajo.checklistCompleto !== undefined && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                    trabajo.checklistCompleto
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {trabajo.checklistCompleto ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" /> Documentación completa
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3 h-3" /> Documentación en proceso
                    </>
                  )}
                </span>
              )}
            </div>

            {estudiantes.length > 0 ? (
              <div className="divide-y divide-slate-200/70 bg-white">
                {estudiantes.map((item: any, idx: number) => {
                  const est = item.Estudiante || item;
                  const nombre =
                    est?.NombreCompleto ||
                    `${est?.Nombre || ''} ${est?.ApellidoP || ''} ${est?.ApellidoM || ''}`.trim() ||
                    'Estudiante asignado';
                  const matricula = est?.Matricula || item?.Matricula || 'Sin matrícula';
                  const correo = est?.CorreoInstitucional;

                  return (
                    <div
                      key={item.Id_EstudianteTrabajo || matricula || idx}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-slate-900">{nombre}</p>
                        {correo && <p className="text-[11px] text-slate-500">{correo}</p>}
                      </div>
                      <span className="inline-flex items-center self-start sm:self-center px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-mono font-bold text-xs">
                        {matricula}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 text-center text-xs text-slate-400 italic bg-white">
                No hay estudiantes asignados a este trabajo recepcional.
              </div>
            )}
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="bg-slate-100/80 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00873e]" />
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Comité Académico y Jurado ({participantes.length + participantesExternos.length})
                </h3>
              </div>
              {mostrarFolioYResultado && userCanGenerarConstancia && (
                <span className="text-[11px] text-slate-500 font-medium">
                  Seleccione un académico para descargar su constancia
                </span>
              )}
            </div>

            {participantes.length > 0 || participantesExternos.length > 0 ? (
              <div className="divide-y divide-slate-200/70 bg-white">
                {participantes.map((p: any, idx: number) => {
                  const nombreDocente =
                    `${p.Academico?.Nombre || ''} ${p.Academico?.ApellidoP || ''} ${p.Academico?.ApellidoM || ''}`.trim() ||
                    'Docente FEI';
                  const rolNombre =
                    p.RolDeParticipacion?.NombreRol ||
                    p.Rol_de_participacion?.NombreRol ||
                    'Participante';
                  const correoDocente = p.Academico?.CorreoInstitucional;

                  return (
                    <div
                      key={p.Id_Participacion || idx}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="space-y-0.5">
                        <p className="text-xs sm:text-sm font-bold text-slate-900">
                          {nombreDocente}
                        </p>
                        {correoDocente && (
                          <p className="text-[11px] text-slate-500">{correoDocente}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 self-start sm:self-center">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-bold text-[11px] uppercase tracking-tight">
                          {rolNombre}
                        </span>

                        {mostrarFolioYResultado && userCanGenerarConstancia && (
                          <button
                            type="button"
                            onClick={() => onSolicitarConstancia(trabajo, p)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#003882] border border-blue-200 font-bold text-xs transition-all cursor-pointer active:scale-95"
                            title={`Generar constancia en PDF para ${nombreDocente}`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Constancia PDF</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {participantesExternos.map((pe: any, idx: number) => {
                  const ext = pe.ParticipanteExterno || pe;
                  const nombreExterno =
                    `${ext.Nombre || ''} ${ext.ApellidoP || ''} ${ext.ApellidoM || ''}`.trim() ||
                    'Participante Externo';
                  const institucion = ext.Institucion;
                  const correoExterno = ext.CorreoElectronico;
                  const rolNombre =
                    pe.RolDeParticipacion?.NombreRol ||
                    pe.Rol_de_participacion?.NombreRol ||
                    'Codirector';

                  return (
                    <div
                      key={pe.Id_ParticipanteExtTrabajo || `ext-${idx}`}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 transition-colors bg-blue-50/15"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <p className="text-xs sm:text-sm font-bold text-slate-900">
                            {nombreExterno}
                          </p>
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
                            Externo
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {[institucion, correoExterno].filter(Boolean).join(' • ') || 'Asesor externo'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 self-start sm:self-center">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-blue-100 border border-blue-200 text-[#003882] font-bold text-[11px] uppercase tracking-tight">
                          {rolNombre}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 text-center text-xs text-slate-400 italic bg-white">
                No se han asignado integrantes del comité académico.
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
          >
            Cerrar
          </button>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {/* Si el trabajo cambió de estado habiéndose abierto desde un tab específico, indicar el cambio sin mostrar las acciones del siguiente tab */}
            {mostrarAvisoCambioDeTab && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Estado actualizado a: {estadoNombre}</span>
              </span>
            )}

            {mostrarAccionesBorrador && (
              <>
                {puedeVerMotivoRechazo && trabajo.mensajeRechazo && (
                  <button
                    type="button"
                    onClick={() => onAbrirVerMotivo(trabajo)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-800 text-white font-bold text-xs transition-all cursor-pointer shadow-2xs"
                  >
                    <MessageSquareWarning className="w-4 h-4" />
                    <span>Ver observaciones</span>
                  </button>
                )}

                {canEliminar && (
                  <button
                    type="button"
                    onClick={() => onEliminar(trabajo.Id_TrabajoR)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-all cursor-pointer shadow-2xs"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Eliminar</span>
                  </button>
                )}

                {canEditar && (
                  <button
                    type="button"
                    onClick={() => onEditar(trabajo)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f39c12] hover:bg-[#d68910] text-white font-bold text-xs transition-all cursor-pointer shadow-2xs"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Editar</span>
                  </button>
                )}

                {canEnviar && (
                  <button
                    type="button"
                    onClick={() => onEnviar(trabajo.Id_TrabajoR)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold text-xs transition-all cursor-pointer shadow-xs"
                  >
                    <Send className="w-4 h-4" />
                    <span>Enviar a recepción</span>
                  </button>
                )}
              </>
            )}

            {mostrarAccionesEnRecepcion && (
              <>
                {puedeVerMotivoRechazo && trabajo.mensajeRechazo && (
                  <button
                    type="button"
                    onClick={() => onAbrirVerMotivo(trabajo)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-800 text-white font-bold text-xs transition-all cursor-pointer shadow-2xs"
                  >
                    <MessageSquareWarning className="w-4 h-4" />
                    <span>Ver observaciones</span>
                  </button>
                )}

                {/* Documentos: editable para Secretaría de Grupo, Secretaría Académica y Admin */}
                <button
                  type="button"
                  onClick={() => onAbrirDocumentos(trabajo)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer shadow-2xs ${
                    canGestionarRecepcion
                      ? 'bg-[#003882] hover:bg-[#00275c] text-white'
                      : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
                  }`}
                >
                  <Files className={`w-4 h-4 ${canGestionarRecepcion ? 'text-white' : 'text-[#003882]'}`} />
                  <span>{canGestionarRecepcion ? 'Administrar documentos' : 'Ver documentos'}</span>
                </button>

                {/* Editar: permitido para Secretaría de Grupo, Secretaría Académica y Admin */}
                {canEditar && (
                  <button
                    type="button"
                    onClick={() => onEditar(trabajo)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f39c12] hover:bg-[#d68910] text-white font-bold text-xs transition-all cursor-pointer shadow-2xs"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Editar</span>
                  </button>
                )}

                {/* Rechazar en recepción (CU-05) */}
                {canRechazarEnRecepcion && (
                  <button
                    type="button"
                    onClick={() => onAbrirRechazar(trabajo)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-all cursor-pointer shadow-2xs"
                  >
                    <X className="w-4 h-4 stroke-[2.5]" />
                    <span>Rechazar</span>
                  </button>
                )}

                {/* Preasignar folio y enviar a validación (CU-03: Secretaría de Grupo, Secretaría Académica y Admin) */}
                {canGestionarRecepcion && (
                  <>
                    {trabajo.checklistCompleto && onAbrirAsignarFolio && (
                      <button
                        type="button"
                        onClick={() => onAbrirAsignarFolio(trabajo)}
                        title="Asignar o editar número de folio opcionalmente"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-800 text-white font-bold text-xs transition-all cursor-pointer shadow-xs"
                      >
                        <BookOpen className="w-4 h-4 text-emerald-400" />
                        <span>
                          {tieneFolioAsignado(trabajo)
                            ? 'Editar folio'
                            : 'Agregar folio'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={!trabajo.checklistCompleto}
                      onClick={() => onEnviarAFacultad(trabajo)}
                      title={
                        trabajo.checklistCompleto
                          ? 'Enviar trabajo a validación de la Secretaría de la Facultad'
                          : 'Solo se puede enviar a validación si ya se terminó de llenar la lista de documentos'
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00873e] hover:bg-[#007033] text-white font-bold text-xs transition-all cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Send className="w-4 h-4" />
                      <span>Enviar a validación</span>
                    </button>
                  </>
                )}
              </>
            )}

            {mostrarAccionesPendienteValidacion && (
              <>
                {/* Todos pueden consultar los documentos en modo solo lectura */}
                <button
                  type="button"
                  onClick={() => onAbrirDocumentos(trabajo)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs transition-all cursor-pointer"
                >
                  <Files className="w-4 h-4 text-[#003882]" />
                  <span>Ver documentos</span>
                </button>

                {/* Secretaría de Grupo, Secretaría Académica y Admin pueden editar */}
                {canEditar && (
                  <button
                    type="button"
                    onClick={() => onEditar(trabajo)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f39c12] hover:bg-[#d68910] text-white font-bold text-xs transition-all cursor-pointer shadow-2xs"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Editar</span>
                  </button>
                )}

                {/* Solo Secretaría Académica y Admin pueden validar o regresar el trabajo a Secretaría de Grupo */}
                {canRechazarEnPendiente && (
                  <button
                    type="button"
                    onClick={() => onAbrirRechazar(trabajo)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-all cursor-pointer shadow-2xs"
                    title="Regresar trabajo a la Secretaría de Grupo con observaciones"
                  >
                    <X className="w-4 h-4 stroke-[2.5]" />
                    <span>Rechazar</span>
                  </button>
                )}

                {userCanValidarTrabajo && (
                  <button
                    type="button"
                    onClick={() => onAceptar(trabajo)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00873e] hover:bg-[#007033] text-white font-bold text-xs transition-all cursor-pointer shadow-xs"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    <span>Validar trabajo</span>
                  </button>
                )}
              </>
            )}

            {mostrarAccionesValidado && (
              <>
                <button
                  type="button"
                  onClick={() => onAbrirDocumentos(trabajo)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs transition-all cursor-pointer"
                >
                  <Files className="w-4 h-4 text-[#003882]" />
                  <span>Ver documentos</span>
                </button>

                {/* Únicamente ambas secretarías (grupo y facultad) pueden editar o finalizar */}
                {canEditar && (
                  <button
                    type="button"
                    onClick={() => onEditar(trabajo)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f39c12] hover:bg-[#d68910] text-white font-bold text-xs transition-all cursor-pointer shadow-2xs"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Editar</span>
                  </button>
                )}

                {userCanFinalizarTrabajo && (
                  <button
                    type="button"
                    onClick={() => onAbrirFinalizar(trabajo)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00873e] hover:bg-[#007033] text-white font-bold text-xs transition-all cursor-pointer shadow-xs"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Finalizar trabajo</span>
                  </button>
                )}
              </>
            )}

            {mostrarAccionesFinalizado && (
              <>
                <button
                  type="button"
                  onClick={() => onAbrirDocumentos(trabajo)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs transition-all cursor-pointer"
                >
                  <Files className="w-4 h-4 text-[#003882]" />
                  <span>Ver documentos</span>
                </button>

                {/* Solo la Secretaría de la Facultad puede editar */}
                {canEditar && (
                  <button
                    type="button"
                    onClick={() => onEditar(trabajo)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f39c12] hover:bg-[#d68910] text-white font-bold text-xs transition-all cursor-pointer shadow-2xs"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Editar</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
