import { useEffect, useState } from 'react';

/**
 * Heure courante rafraîchie régulièrement, uniquement pour l'affichage.
 * Ce n'est pas un compteur : le temps de jeu est toujours recalculé à partir
 * des horodatages enregistrés.
 */
export function useNow(active: boolean, intervalMs = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [active, intervalMs]);
  return now;
}
