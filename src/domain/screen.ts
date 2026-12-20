/** Comportement de l'écran pendant un match. */

/** Délais proposés avant de baisser la luminosité, en secondes. 0 : jamais. */
export const DIM_DELAYS = [0, 30, 60, 120] as const;
export type DimDelay = (typeof DIM_DELAYS)[number];

export interface ScreenPreferences {
  /** L'écran ne se met pas en veille pendant le match. */
  keepAwake: boolean;
  /** Sans toucher l'écran pendant ce délai, la luminosité passe au minimum. 0 : jamais. */
  dimAfterSec: DimDelay;
}

export const DEFAULT_SCREEN_PREFERENCES: ScreenPreferences = {
  keepAwake: true,
  dimAfterSec: 60,
};

export function parseDimDelay(value: string | undefined): DimDelay {
  const n = Number(value);
  return (DIM_DELAYS as readonly number[]).includes(n) && value !== undefined && value !== ''
    ? (n as DimDelay)
    : DEFAULT_SCREEN_PREFERENCES.dimAfterSec;
}

export function dimDelayLabel(delay: DimDelay): string {
  if (delay === 0) return 'Jamais';
  if (delay < 60) return `Après ${delay} s sans toucher l’écran`;
  const minutes = delay / 60;
  return `Après ${minutes} min sans toucher l’écran`;
}

/**
 * Délai effectif de mise en veille de la luminosité pendant le match, en millisecondes.
 * null : pas de baisse (écran laissé au système, réglage « Jamais », ou match terminé).
 */
export function dimDelayMs(prefs: ScreenPreferences, matchOver: boolean): number | null {
  if (matchOver || !prefs.keepAwake || prefs.dimAfterSec === 0) return null;
  return prefs.dimAfterSec * 1000;
}
