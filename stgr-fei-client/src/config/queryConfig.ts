/**
 * Políticas de caché (staleTime / gcTime) para TanStack Query
 * diferenciadas según la volatilidad de cada recurso en SGTR-FEI.
 */
export const QUERY_STALE_TIME = {
  /** Catálogos prácticamente inmutables durante la sesión (títulos de estudio, periodos escolares) */
  STATIC_CATALOG: 10 * 60 * 1000,
  /** Catálogos semi-estáticos administrados con baja frecuencia (académicos, estudiantes, cursos, secretarias) */
  SEMI_STATIC: 2 * 60 * 1000,
  /** Datos operativos del flujo de trabajos recepcionales y checklists */
  OPERATIONAL: 30 * 1000,
  /** Validaciones de alta volatilidad en tiempo real (agenda de defensas, ocupación de folios) */
  REALTIME_VALIDATION: 10 * 1000,
} as const;

export const QUERY_GC_TIME = 5 * 60 * 1000;
