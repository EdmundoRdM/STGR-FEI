import React from 'react';
import type { TrabajoRecepcional } from '@/domain/models/trabajo.types';
import type { StatusFilter } from '@/controllers/useMaestroLandingController';
import { normalizeEstadoNombre } from '@/utils/roleUtils';
import { formatFolioDisplay, tieneFolioAsignado } from '@/utils/folioUtils';

const MESES_CORTOS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const formatFechaDefensaTabla = (fechaIso?: string | null): string | null => {
  if (!fechaIso) return null;
  const [datePart, timePart] = fechaIso.split('T');
  if (!datePart) return null;

  const parts = datePart.split('-');
  if (parts.length !== 3) return fechaIso;

  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const mesStr = MESES_CORTOS[monthIdx] || parts[1];

  const horaStr = timePart ? timePart.substring(0, 5) : '';
  return horaStr ? `${day} ${mesStr} ${year} - ${horaStr} hrs` : `${day} ${mesStr} ${year}`;
};

/**
 * Formatea una fecha ISO o YYYY-MM-DD al formato dd-mm-aaaa
 */
const formatFechaDdMmYyyy = (fechaRaw?: string | Date | null): string => {
  if (!fechaRaw) {
    const hoy = new Date();
    const dd = String(hoy.getDate()).padStart(2, '0');
    const mm = String(hoy.getMonth() + 1).padStart(2, '0');
    const yyyy = hoy.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }
  const isoStr = fechaRaw instanceof Date ? fechaRaw.toISOString() : String(fechaRaw);
  const datePart = isoStr.split('T')[0].split(' ')[0].trim();
  const parts = datePart.split('-');
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      const [yyyy, mm, dd] = parts;
      return `${dd.padStart(2, '0')}-${mm.padStart(2, '0')}-${yyyy}`;
    }
    if (parts[2].length === 4) {
      return datePart;
    }
  }
  return datePart;
};

/**
 * Obtiene la fecha de cambio de estado en formato dd-mm-aaaa para el trabajo recepcional.
 * Si se solicita el estado 'Validado' (p. ej. en trabajos finalizados), busca primero en el historial.
 */
const getFechaCambioEstadoDdMmYyyy = (
  trabajo: TrabajoRecepcional,
  targetEstado?: string
): string => {
  const historial = trabajo.Estado_TrabajoRecepcionals || [];
  if (targetEstado && historial.length > 0) {
    const encontrado = historial.find((h) => {
      const nom = h.EstadoListum?.EstadoNombre || h.EstadoLista?.EstadoNombre || '';
      return normalizeEstadoNombre(nom) === targetEstado;
    });
    const fechaHist = encontrado?.Fecha_Cambio || encontrado?.Fecha;
    if (fechaHist) {
      return formatFechaDdMmYyyy(fechaHist);
    }
  }

  if (trabajo.Fecha_Cambio_Estado) {
    return formatFechaDdMmYyyy(trabajo.Fecha_Cambio_Estado);
  }

  const primeraFecha = historial[0]?.Fecha_Cambio || historial[0]?.Fecha;
  if (primeraFecha) {
    return formatFechaDdMmYyyy(primeraFecha);
  }

  return formatFechaDdMmYyyy(trabajo.Fecha_defensa);
};

const formatResultadoLegible = (resultado?: string | null): string | null => {
  if (!resultado || resultado.trim() === '' || resultado === 'Pendiente') return null;
  const lower = resultado.toLowerCase();
  return lower
    .replace(/(^\w|\s\w)/g, (m) => m.toUpperCase())
    .replace(/\bDe\b/g, 'de')
    .replace(/\bPor\b/g, 'por')
    .replace(/\bCon\b/g, 'con');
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

interface TrabajoTableRowProps {
  trabajo: TrabajoRecepcional;
  statusFilter?: StatusFilter;
  onAbrirDetalle: (trabajo: TrabajoRecepcional) => void;
  canVerMotivoRechazo?: (trabajo?: TrabajoRecepcional | null) => boolean;
}

export const TrabajoTableRow: React.FC<TrabajoTableRowProps> = ({
  trabajo,
  statusFilter = 'todos',
  onAbrirDetalle,
  canVerMotivoRechazo,
}) => {
  const estadoRaw =
    trabajo.EstadoListum?.EstadoNombre || trabajo.EstadoLista?.EstadoNombre || 'Borrador';
  const estadoNombre = normalizeEstadoNombre(estadoRaw);
  const isBorrador = estadoNombre === 'Borrador';

  const showFolioColumn = statusFilter === 'todos' || statusFilter === 'finalizado';
  const showEstadoColumn = true;

  const puedeVerRechazo = canVerMotivoRechazo
    ? canVerMotivoRechazo(trabajo)
    : !!trabajo.mensajeRechazo;

  const tieneRechazo =
    puedeVerRechazo &&
    !!trabajo.mensajeRechazo &&
    (isBorrador || estadoNombre === 'En recepción');

  const participantesRaw = trabajo.academicos || trabajo.ParticipantesTrabajos || [];
  const participantesExternosRaw: any[] =
    trabajo.participantesExternos ||
    (trabajo as any).ParticipantesExternosTrabajos ||
    [];
  const estudiantes = trabajo.estudiantes || trabajo.EstudianteTrabajos || [];

  const todosParticipantes = [
    ...participantesRaw.map((p: any) => ({
      id: p.Id_Participacion || p.Id_Participante || `int-${p.Numero_Personal}`,
      rolNombre: p.RolDeParticipacion?.NombreRol || p.Rol_de_participacion?.NombreRol || 'Director',
      nombreCompleto: `${p.Academico?.Nombre || ''} ${p.Academico?.ApellidoP || ''} ${p.Academico?.ApellidoM || ''}`.trim() || 'Docente FEI',
      esExterno: false,
    })),
    ...participantesExternosRaw.map((pe: any) => {
      const ext = pe.ParticipanteExterno || pe;
      return {
        id: pe.Id_ParticipanteExtTrabajo || `ext-${ext.Id_ParticipanteExt}`,
        rolNombre: pe.RolDeParticipacion?.NombreRol || pe.Rol_de_participacion?.NombreRol || 'Codirector',
        nombreCompleto: `${ext.Nombre || ''} ${ext.ApellidoP || ''} ${ext.ApellidoM || ''}`.trim() || 'Participante Externo',
        esExterno: true,
      };
    }),
  ];

  const participantesOrdenados = [...todosParticipantes].sort((a, b) => {
    return getRolPriority(a.rolNombre) - getRolPriority(b.rolNombre);
  });

  // Mostrar en la celda principal a Director y Codirector (o hasta 2 integrantes) y agrupar el resto como "+N sinodales"
  const directoresPrincipales = participantesOrdenados.filter((p) => {
    const rol = p.rolNombre.toLowerCase();
    return rol === 'director' || rol === 'codirector';
  });

  const mostrados =
    directoresPrincipales.length > 0
      ? directoresPrincipales.slice(0, 2)
      : participantesOrdenados.slice(0, 1);

  const restantesCount = Math.max(0, participantesOrdenados.length - mostrados.length);

  const fechaDefensaTexto = formatFechaDefensaTabla(trabajo.Fecha_defensa);
  const resultadoTexto = formatResultadoLegible(trabajo.Resultado);

  const renderFolioBadge = () => {
    if (tieneFolioAsignado(trabajo)) {
      return (
        <span className="inline-flex items-center px-3 py-1.5 rounded-md bg-slate-200/80 text-slate-700 font-semibold text-xs whitespace-nowrap">
          {formatFolioDisplay(trabajo)}
        </span>
      );
    }
    return <span className="text-slate-400 italic text-xs pl-2">Sin asignar</span>;
  };

  const renderEstadoBadge = () => {
    if (tieneRechazo) {
      return (
        <span className="inline-flex items-center justify-center px-3.5 py-1 rounded-md bg-red-100 text-red-800 font-bold text-xs whitespace-nowrap">
          Rechazado
        </span>
      );
    }
    if (estadoNombre === 'Validado') {
      return (
        <span className="inline-flex items-center justify-center px-3.5 py-1 rounded-md bg-emerald-100/90 text-emerald-800 font-bold text-xs">
          Validado
        </span>
      );
    }
    if (estadoNombre === 'Finalizado') {
      return (
        <span className="inline-flex items-center justify-center px-4 py-1 rounded-full bg-slate-200 text-slate-700 font-bold text-xs">
          Finalizado
        </span>
      );
    }
    if (estadoNombre === 'Pendiente de validación') {
      return (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-md bg-indigo-100 text-indigo-800 font-bold text-xs whitespace-nowrap">
          Pendiente de validación
        </span>
      );
    }
    if (estadoNombre === 'En recepción') {
      return (
        <span className="inline-flex items-center justify-center px-3.5 py-1 rounded-md bg-blue-100 text-[#003882] font-bold text-xs whitespace-nowrap">
          En recepción
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center px-4 py-1 rounded-full bg-amber-400/90 text-slate-900 font-bold text-xs whitespace-nowrap">
        En borrador
      </span>
    );
  };

  const getTextoFechaEstado = (): string => {
    if (tieneRechazo) {
      const fecha = formatFechaDdMmYyyy(
        trabajo.mensajeRechazo?.Fecha || trabajo.Fecha_Cambio_Estado
      );
      return `Rechazado el día ${fecha}`;
    }

    if (estadoNombre === 'Finalizado') {
      const fecha = getFechaCambioEstadoDdMmYyyy(trabajo, 'Finalizado');
      return `Finalizado el día ${fecha}`;
    }

    if (estadoNombre === 'Validado') {
      const fecha = getFechaCambioEstadoDdMmYyyy(trabajo, 'Validado');
      return `Validado el día ${fecha}`;
    }

    if (estadoNombre === 'Pendiente de validación') {
      const fecha = getFechaCambioEstadoDdMmYyyy(trabajo, 'Pendiente de validación');
      return `Enviado a validación el día ${fecha}`;
    }

    if (estadoNombre === 'En recepción') {
      const fecha = getFechaCambioEstadoDdMmYyyy(trabajo, 'En recepción');
      return `Registrado el día ${fecha}`;
    }

    const fecha = getFechaCambioEstadoDdMmYyyy(trabajo, 'Borrador');
    return `Registrado el día ${fecha}`;
  };

  const renderObservacionesBadge = () =>
    tieneRechazo ? (
      <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full mt-0.5 leading-tight">
        Con observaciones
      </span>
    ) : null;

  const renderEstadoColumnaContenido = () => {
    const esTabTodos = statusFilter === 'todos';

    // En tabs específicos (distintos a "Todos"), ocultar el badge de estado y el resultado;
    // mostrar únicamente la leyenda con la fecha (y el indicador de rechazo si aplica).
    if (!esTabTodos) {
      return (
        <div className="flex flex-col items-start gap-1">
          {tieneRechazo && renderEstadoBadge()}

          <span className="text-xs font-semibold text-slate-700 leading-tight">
            {getTextoFechaEstado()}
          </span>

          {renderObservacionesBadge()}
        </div>
      );
    }

    return (
      <div className="flex flex-col items-start gap-1">
        {renderEstadoBadge()}

        {estadoNombre === 'Finalizado' && resultadoTexto && (
          <span className="text-[11px] text-emerald-800 font-bold leading-tight">
            {resultadoTexto}
          </span>
        )}

        <span className="text-xs font-semibold text-slate-700 leading-tight">
          {getTextoFechaEstado()}
        </span>

        {renderObservacionesBadge()}
      </div>
    );
  };

  return (
    <tr className="hover:bg-slate-50/90 transition-colors border-b border-slate-200/80 last:border-b-0 bg-white">
      {showFolioColumn && (
        <td className="py-4 px-4 align-middle whitespace-nowrap">
          {renderFolioBadge()}
        </td>
      )}

      <td className="py-4 px-4 align-top max-w-md">
        {estudiantes.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {estudiantes.map((e: any, idx: number) => {
              const nombre = e.Estudiante?.NombreCompleto || e.NombreCompleto || '';
              const matricula = e.Estudiante?.Matricula || e.Matricula || '';
              return (
                <span key={matricula || idx} className="inline-flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-slate-900 text-sm leading-snug">
                    {nombre || matricula || 'Alumno'}
                  </span>
                  {nombre && matricula && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 font-mono font-semibold text-[11px] leading-none">
                      {matricula}
                    </span>
                  )}
                  {idx < estudiantes.length - 1 && (
                    <span className="text-slate-400 font-normal">•</span>
                  )}
                </span>
              );
            })}
          </div>
        ) : (
          <div className="font-bold text-slate-900 text-sm leading-snug">
            <span className="text-slate-400 italic font-normal text-xs">Sin alumno asignado</span>
          </div>
        )}

        <p
          className="text-xs text-slate-600 line-clamp-2 leading-relaxed mt-0.5"
          title={trabajo.Titulo}
        >
          {trabajo.Titulo}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded bg-blue-100/80 text-[#1e40af] font-semibold text-[11px]">
            {trabajo.Modalidad || 'Tesis'}
          </span>
          <span className="text-[11px] text-slate-500 font-medium">
            {trabajo.Carrera?.NombreCarrera || 'Ingeniería de Software'}
          </span>
        </div>
      </td>

      <td className="py-4 px-4 align-top">
        {mostrados.length > 0 ? (
          <div className="space-y-1">
            {mostrados.map((p: any, idx: number) => {
              return (
                <div
                  key={p.id || idx}
                  className="text-xs text-slate-700 leading-snug flex items-center gap-1.5 flex-wrap"
                >
                  <span className="font-semibold text-slate-800">{p.rolNombre}:</span>{' '}
                  <span>{p.nombreCompleto}</span>
                  {p.esExterno && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
                      Externo
                    </span>
                  )}
                </div>
              );
            })}

            {restantesCount > 0 && (
              <div className="pt-0.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded bg-slate-200/80 text-slate-700 font-semibold text-[11px]">
                  +{restantesCount} {restantesCount === 1 ? 'sinodal' : 'sinodales'}
                </span>
              </div>
            )}
          </div>
        ) : (
          <span className="text-slate-400 italic text-xs">Sin comité asignado</span>
        )}
      </td>

      <td className="py-4 px-4 align-top whitespace-nowrap">
        {fechaDefensaTexto ? (
          <div className="flex flex-col items-start">
            <span className="text-xs font-medium text-slate-800">
              {fechaDefensaTexto}
            </span>
            {trabajo.Lugar?.Nombre && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded bg-emerald-100/80 text-emerald-800 font-medium text-[11px] mt-1.5">
                {trabajo.Lugar.Nombre}
              </span>
            )}
          </div>
        ) : (
          <span className="text-slate-400 italic text-xs">Por programar</span>
        )}
      </td>

      {showEstadoColumn && (
        <td className="py-4 px-4 align-middle">
          {renderEstadoColumnaContenido()}
        </td>
      )}

      <td className="py-4 px-4 align-middle whitespace-nowrap">
        <button
          type="button"
          onClick={() => onAbrirDetalle(trabajo)}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer shadow-2xs active:scale-[0.98] ${
            isBorrador
              ? 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white border border-transparent'
              : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
          }`}
        >
          Ver detalle
        </button>
      </td>
    </tr>
  );
};
