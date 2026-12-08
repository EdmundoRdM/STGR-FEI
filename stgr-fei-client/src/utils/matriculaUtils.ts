const matriculaCollator = new Intl.Collator('es-MX', {
  numeric: true,
  sensitivity: 'base',
});

const extraerCohorteMatricula = (matricula: string): number | null => {
  const match = matricula.trim().match(/^z?s(\d{2})/i);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isNaN(parsed) ? null : parsed;
};

export function compararMatriculasDescendente(matA?: string | null, matB?: string | null): number {
  const a = String(matA || '').trim().toUpperCase();
  const b = String(matB || '').trim().toUpperCase();

  if (a === b) return 0;

  const cohorteA = extraerCohorteMatricula(a);
  const cohorteB = extraerCohorteMatricula(b);

  if (cohorteA !== null && cohorteB !== null && cohorteA !== cohorteB) {
    return cohorteB - cohorteA;
  }

  const nucleoA = a.replace(/^Z?S/i, '');
  const nucleoB = b.replace(/^Z?S/i, '');

  const cmpNucleo = matriculaCollator.compare(nucleoB, nucleoA);
  if (cmpNucleo !== 0) return cmpNucleo;

  return matriculaCollator.compare(b, a);
}
