import { useEffect, useRef } from 'react';

interface UseAltTabGuardOptions {
  active: boolean;
  onViolation: () => void;
  debounceMs?: number;
}

/**
 * Fires onViolation whenever the user switches tabs, minimizes, or focuses another window
 * during an active Quiz or Multiplayer battle. Debounced so visibilitychange + blur count once.
 */
export function useAltTabGuard({ active, onViolation, debounceMs = 1500 }: UseAltTabGuardOptions) {
  const lastStrikeAtRef = useRef<number>(0);
  const callbackRef = useRef(onViolation);
  callbackRef.current = onViolation;

  useEffect(() => {
    if (!active) return;

    const trigger = () => {
      const now = Date.now();
      if (now - lastStrikeAtRef.current < debounceMs) return;
      lastStrikeAtRef.current = now;
      callbackRef.current();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        trigger();
      }
    };

    const handleBlur = () => {
      // Ignore blur when switching to an element inside the same page
      window.setTimeout(() => {
        if (!document.hasFocus()) {
          trigger();
        }
      }, 60);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
    };
  }, [active, debounceMs]);
}
