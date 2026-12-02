import type { jsPDF as JsPDFInstance } from 'jspdf';
import type { TrabajoRecepcional, Participante } from '@/domain/models/trabajo.types';
import type { DirectorEnTurno } from '@/domain/models/documento.types';

interface SanitizeOptions {
  allowNewlines?: boolean;
  maxLength?: number;
  fallback?: string;
}

const stripControlChars = (input: string, allowNewlines: boolean): string => {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (allowNewlines && code === 10) {
      out += '\n';
      continue;
    }
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      out += ' ';
      continue;
    }
    out += input[i];
  }
  return out;
};

/**
 * Sanitiza texto proveniente de formularios o API antes de renderizarlo en jsPDF.
 * Elimina caracteres de control, marcas bidireccionales ocultas y posibles fragmentos HTML/scripts.
 */
export const sanitizePdfText = (
  value: unknown,
  { allowNewlines = false, maxLength = 250, fallback = '' }: SanitizeOptions = {}
): string => {
  if (value === null || value === undefined) return fallback;

  let text = stripControlChars(String(value), allowNewlines)
    // Eliminar overrides bidireccionales Unicode (prevención de spoofing de texto)
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    // Eliminar etiquetas HTML simples si existieran en datos legados
    .replace(/<[^>]*>/g, '')
    // Normalizar caracteres de reemplazo
    .replace(/\uFFFD/g, '');

  if (allowNewlines) {
    text = text
      .split(/\r?\n/)
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
  } else {
    text = text.replace(/\s+/g, ' ').trim();
  }

  if (!text) return fallback;
  return text.length > maxLength ? `${text.slice(0, maxLength - 3).trim()}...` : text;
};

const sanitizePdfFileName = (nombre: string, rol: string): string => {
  const cleanPart = (val: string, fallback: string) =>
    val
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || fallback;

  return `Constancia_${cleanPart(nombre, 'Docente')}_${cleanPart(rol, 'Participante')}.pdf`;
};

/**
 * Obtiene el nombre completo con la abreviatura del título de estudio del Director en Turno
 * (ej. "Mtro. Zoylo Morales Romero", "Dr. ...", "Lic. ...")
 */
export const formatearFirmaDirectorEnTurno = (director: DirectorEnTurno): string => {
  const nombre = sanitizePdfText(director?.NombreCompleto, { maxLength: 140 });
  const tituloObj = director?.TituloEstudio || director?.Titulo_Estudio;
  let abreviatura = sanitizePdfText(tituloObj?.Abreviatura, { maxLength: 20 });

  if (!abreviatura) {
    const nombreTitulo = sanitizePdfText(tituloObj?.NombreTitulo, { maxLength: 50 }).toLowerCase();
    const idTitulo = Number(director?.Id_Titulo ?? tituloObj?.Id_Titulo);
    if (idTitulo === 1 || nombreTitulo.includes('licencia')) {
      abreviatura = 'Lic.';
    } else if (idTitulo === 2 || nombreTitulo.includes('maestr')) {
      abreviatura = 'Mtro.';
    } else if (idTitulo === 3 || nombreTitulo.includes('doctor')) {
      abreviatura = 'Dr.';
    }
  }

  if (!abreviatura) return nombre;
  if (nombre.toLowerCase().startsWith(abreviatura.toLowerCase())) {
    return nombre;
  }
  return `${abreviatura} ${nombre}`.trim();
};

/**
 * Formatea la fecha de generación en español formal (ej. "9 de octubre de 2026")
 */
export const getFechaGeneracionTexto = (fechaActual = new Date()): string => {
  const meses = [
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
  const dia = fechaActual.getDate();
  const mes = meses[fechaActual.getMonth()];
  const anio = fechaActual.getFullYear();
  return `${dia} de ${mes} de ${anio}`;
};

/**
 * Helper para extraer únicamente la fecha de defensa (YYYY-MM-DD o formato legible)
 */
export const formatearFechaDefensa = (fechaRaw?: string | null): string => {
  const str = sanitizePdfText(fechaRaw, { maxLength: 40 });
  if (!str) return 'Por definir';
  if (str.includes('T')) {
    return str.split('T')[0];
  }
  if (str.includes(' ')) {
    return str.split(' ')[0];
  }
  return str;
};

interface TextSegment {
  text: string;
  bold?: boolean;
  underline?: boolean;
}

/**
 * Renderiza párrafos con partes en negrita y subrayadas con salto de línea automático
 * para garantizar que el texto respete estrictamente los márgenes derecho e izquierdo.
 */
function renderFormattedParagraph(
  doc: JsPDFInstance,
  segments: TextSegment[],
  startX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
): number {
  let currentX = startX;
  let currentY = startY;

  for (const seg of segments) {
    doc.setFont('helvetica', seg.bold ? 'bold' : 'normal');
    const words = seg.text.split(/(\s+)/);

    for (const word of words) {
      if (!word) continue;
      const wordWidth = doc.getTextWidth(word);

      if (currentX + wordWidth > startX + maxWidth && word.trim() !== '') {
        currentX = startX;
        currentY += lineHeight;
      }

      doc.text(word, currentX, currentY);

      if (seg.underline && word.trim() !== '') {
        doc.setLineWidth(0.6);
        doc.line(currentX, currentY + 1.5, currentX + wordWidth, currentY + 1.5);
      }

      currentX += wordWidth;
    }
  }

  return currentY;
}

/**
 * Genera y descarga de forma diferida (lazy) el documento oficial de Constancia de Trabajo Recepcional en PDF,
 * validando y sanitizando los datos de entrada antes de construir el archivo.
 */
export const generarConstanciaParticipacionPDF = async (
  trabajo: TrabajoRecepcional,
  participante: Participante,
  directorEnTurno: DirectorEnTurno
): Promise<void> => {
  if (!trabajo || !participante || !directorEnTurno) {
    throw new Error('Faltan datos obligatorios para generar la constancia PDF.');
  }

  const firmaDirector = formatearFirmaDirectorEnTurno(directorEnTurno);
  if (!firmaDirector) {
    throw new Error('No se cuenta con el nombre válido del Director en Turno vigente.');
  }

  // Carga diferida de jsPDF, jspdf-autotable y el logotipo base64 para no inflar el bundle inicial
  const [{ jsPDF }, { default: autoTable }, { LOGO_UV_CONSTANCIA_BASE64 }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    import('./constanciaLogo'),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const nombreDocenteRaw = `${participante.Academico?.Nombre || ''} ${participante.Academico?.ApellidoP || ''} ${participante.Academico?.ApellidoM || ''}`;
  const nombreDocente = sanitizePdfText(nombreDocenteRaw, {
    maxLength: 140,
    fallback: 'DOCENTE PARTICIPANTE',
  });

  const rolDocente = sanitizePdfText(
    participante.RolDeParticipacion?.NombreRol ||
      participante.Rol_de_participacion?.NombreRol ||
      'DIRECTOR',
    { maxLength: 60, fallback: 'DIRECTOR' }
  ).toUpperCase();

  const carrera = sanitizePdfText(trabajo.Carrera?.NombreCarrera, {
    maxLength: 120,
    fallback: 'Ingeniería de Software',
  });

  const listaEstudiantes =
    trabajo.estudiantes && trabajo.estudiantes.length > 0
      ? trabajo.estudiantes
      : trabajo.EstudianteTrabajos || [];

  const nombresEstudiantes = listaEstudiantes
    .map((e: any) =>
      sanitizePdfText(e.Estudiante?.NombreCompleto || e.Estudiante?.Matricula || '', {
        maxLength: 120,
      })
    )
    .filter(Boolean);

  const estudiantesTexto =
    nombresEstudiantes.length > 0 ? nombresEstudiantes.join('\n') : 'Estudiante Asignado';

  const tituloSanitizado = sanitizePdfText(trabajo.Titulo, {
    maxLength: 280,
    fallback: 'Trabajo Recepcional',
  });
  const titulo = `"${tituloSanitizado}"`;

  const modalidad = sanitizePdfText(trabajo.Modalidad, {
    maxLength: 80,
    fallback: 'Tesis',
  });
  const fechaDefensa = formatearFechaDefensa(trabajo.Fecha_defensa);
  const resultado = sanitizePdfText(
    trabajo.Resultado && trabajo.Resultado !== 'Pendiente'
      ? trabajo.Resultado
      : 'APROBADA POR MAYORÍA',
    { maxLength: 100, fallback: 'APROBADA POR MAYORÍA' }
  );

  const fechaGeneracion = getFechaGeneracionTexto();

  try {
    doc.addImage(LOGO_UV_CONSTANCIA_BASE64, 'JPEG', 410, 25, 115, 98);
  } catch (err) {
    console.warn('No se pudo cargar la imagen del logo en el PDF:', err);
  }

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Dirección', 525, 132, { align: 'right' });
  doc.text('Facultad de Estadística e Informática', 525, 144, { align: 'right' });
  doc.setFontSize(7);
  doc.text('Región Xalapa', 525, 153, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Constancia', 525, 172, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  const sidebarLines = [
    'Av. Xalapa casi esq.',
    'Av. Ávila Camacho s/n.',
    'Col. Obrero Campesina,',
    'C.P. 91020.',
    'Xalapa-Enríquez,',
    'Veracruz, México',
    '',
    'Teléfono',
    '01(228) 8421700',
    'Ext. 14155',
    '',
    'Correos Electrónicos',
    'zmorales@uv.mx',
    'fei@uv.mx',
    '',
    'Internet',
    'https://www.uv.mx/fei/',
  ];

  let sideY = 270;
  sidebarLines.forEach((line) => {
    if (line.includes('@')) {
      doc.setTextColor(0, 56, 130);
    } else {
      doc.setTextColor(70, 70, 70);
    }
    doc.text(line, 115, sideY, { align: 'right' });
    sideY += 10.5;
  });

  doc.setTextColor(0, 0, 0);
  const mainX = 135;
  const contentWidth = 395;
  const rightEdge = mainX + contentWidth;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('A quien corresponda:', mainX, 220);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('El que suscribe, Director de la Facultad de Estadística e Informática de la', mainX, 245);
  doc.text('Universidad Veracruzana', mainX, 258);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('HACE CONSTAR', (mainX + rightEdge) / 2, 290, { align: 'center' });

  doc.setFontSize(10.5);
  const introSegments: TextSegment[] = [
    { text: 'que ' },
    { text: nombreDocente, bold: true, underline: true },
    { text: ' fungió como ' },
    { text: rolDocente, bold: true, underline: true },
    { text: ' en el siguiente trabajo recepcional de la Licenciatura en ' },
    { text: `${carrera}:`, bold: true, underline: true },
  ];

  const endIntroY = renderFormattedParagraph(
    doc,
    introSegments,
    mainX,
    318,
    contentWidth,
    14
  );

  const tableStartY = endIntroY + 20;

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: mainX, right: 612 - rightEdge },
    head: [
      [
        'Nombre(s)\ndel (los)\nalumno(s)',
        'Título del\nTrabajo',
        'Modalidad',
        'Fecha de\npresentación',
        'Resultado\nobtenido en la\ndefensa',
      ],
    ],
    body: [[estudiantesTexto, titulo, modalidad, fechaDefensa, resultado]],
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: 5,
      lineWidth: 0.5,
      lineColor: [100, 100, 100],
      textColor: [0, 0, 0],
      valign: 'middle',
      halign: 'center',
    },
    headStyles: {
      fontStyle: 'bold',
      lineWidth: 0.5,
      lineColor: [100, 100, 100],
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontSize: 8.5,
    },
    columnStyles: {
      0: { cellWidth: 80, halign: 'center' },
      1: { cellWidth: 120, halign: 'center' },
      2: { cellWidth: 60, halign: 'center' },
      3: { cellWidth: 65, halign: 'center' },
      4: { cellWidth: 70, halign: 'center', fontStyle: 'bold' },
    },
  });

  const finalTableY = (doc as any).lastAutoTable?.finalY || tableStartY + 80;
  const afterTableY = finalTableY + 28;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);

  const closingSegments: TextSegment[] = [
    { text: 'Se extiende la presente a petición de la interesada y para los fines legales que a ésta convenga a ' },
    { text: fechaGeneracion, bold: true, underline: true },
    { text: ', en la ciudad de Xalapa, Veracruz.' },
  ];

  const endClosingY = renderFormattedParagraph(
    doc,
    closingSegments,
    mainX,
    afterTableY,
    contentWidth,
    14
  );

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.text('“Lis de Veracruz: Arte, Ciencia, Luz”', mainX, endClosingY + 40);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(firmaDirector, mainX, endClosingY + 80);
  doc.setFont('helvetica', 'normal');
  doc.text('Director', mainX, endClosingY + 93);

  const fileName = sanitizePdfFileName(nombreDocente, rolDocente);
  doc.save(fileName);
};
