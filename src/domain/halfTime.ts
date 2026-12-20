import { elapsedMs, type ClockState } from './clock';

/**
 * Mi-temps facultative : le chrono s'arrête tout seul à la moitié du temps prévu, puis l'équipe
 * relance la deuxième mi-temps quand elle veut.
 * - none : pas de mi-temps pour ce match
 * - pending : première mi-temps en cours (ou en pause), la coupure est à venir
 * - break : c'est la mi-temps (chrono arrêté à la moitié pile)
 * - done : deuxième mi-temps lancée
 */
export type HalfTimeState = 'none' | 'pending' | 'break' | 'done';

export const HALF_TIME_STATES: readonly HalfTimeState[] = ['none', 'pending', 'break', 'done'];

export const parseHalfTimeState = (value: string | null | undefined): HalfTimeState =>
  (HALF_TIME_STATES as readonly string[]).includes(value ?? '') ? (value as HalfTimeState) : 'none';

export interface HalfTimeClock extends ClockState {
  halfTime: HalfTimeState;
  extraTimeMs: number;
}

/** Temps de jeu de la coupure : la moitié de la durée prévue au départ (sans prolongation). */
export const halfTimePoint = (m: Pick<HalfTimeClock, 'plannedDurationMs' | 'extraTimeMs'>) =>
  Math.floor((m.plannedDurationMs - m.extraTimeMs) / 2);

/** Instant exact de la mi-temps, ou null (pas de mi-temps à venir, ou chrono arrêté). */
export function halfTimeTimestamp(m: HalfTimeClock): number | null {
  if (m.halfTime !== 'pending' || m.runningSince === null) return null;
  return m.runningSince + Math.max(0, halfTimePoint(m) - m.elapsedBeforePauseMs);
}

/** La mi-temps aurait dû commencer (le chrono a passé la moitié sans s'arrêter). */
export const isHalfTimeDue = (m: HalfTimeClock, now: number) =>
  m.halfTime === 'pending' && m.runningSince !== null && elapsedMs(m, now) >= halfTimePoint(m);
