import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { dimScreen, restoreScreen } from './brightness';

/**
 * Baisse la luminosité au minimum après `delayMs` sans toucher l'écran.
 * Renvoie la fonction à appeler à chaque toucher : elle rétablit la luminosité et relance le délai.
 * `delayMs` null : pas de baisse (et la luminosité est rétablie si elle était baissée).
 * La luminosité est aussi rétablie quand l'application passe en arrière-plan ou que l'écran se ferme.
 */
export function useAutoDim(delayMs: number | null): () => void {
  const dimmed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const undim = useCallback(() => {
    if (!dimmed.current) return;
    dimmed.current = false;
    restoreScreen();
  }, []);

  const poke = useCallback(() => {
    undim();
    clear();
    if (delayMs === null) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      dimmed.current = true;
      dimScreen();
    }, delayMs);
  }, [clear, delayMs, undim]);

  useEffect(() => {
    poke();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') poke();
      else {
        clear();
        undim();
      }
    });
    return () => {
      sub.remove();
      clear();
      undim();
    };
  }, [clear, poke, undim]);

  return poke;
}
