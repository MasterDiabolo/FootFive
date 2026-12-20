import { useEffect, useEffectEvent } from 'react';
import { AppState } from 'react-native';

/** Appelle `onForeground` à chaque retour de l'application au premier plan. */
export function useAppForeground(onForeground: () => void) {
  const handle = useEffectEvent(onForeground);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') handle();
    });
    return () => sub.remove();
  }, []);
}
