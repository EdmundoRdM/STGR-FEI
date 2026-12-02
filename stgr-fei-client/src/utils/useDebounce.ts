import { useState, useEffect } from 'react';

/**
 * Retrasa la propagación de un valor cambiante hasta que transcurre `delayMs`
 * sin nuevas actualizaciones. Útil para evitar ráfagas HTTP en validaciones en tiempo real.
 */
export function useDebounce<T>(value: T, delayMs = 350): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMs]);

  return debouncedValue;
}
