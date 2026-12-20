/**
 * Chronomètre basé sur des horodatages.
 *
 * Rien n'est décompté seconde par seconde : le temps écoulé est toujours
 * recalculé à partir de l'état persistant et de l'heure courante. L'état reste
 * donc juste après une mise en arrière-plan, un écran éteint ou une fermeture
 * de l'application.
 */
export interface ClockState {
  plannedDurationMs: number;
  elapsedBeforePauseMs: number;
  runningSince: number | null;
}

export function elapsedMs(state: ClockState, now: number): number {
  const running = state.runningSince === null ? 0 : Math.max(0, now - state.runningSince);
  return Math.min(state.plannedDurationMs, state.elapsedBeforePauseMs + running);
}

export function remainingMs(state: ClockState, now: number): number {
  return state.plannedDurationMs - elapsedMs(state, now);
}

export function isRunning(state: ClockState): boolean {
  return state.runningSince !== null;
}

export function isExpired(state: ClockState, now: number): boolean {
  return elapsedMs(state, now) >= state.plannedDurationMs;
}

/** Instant exact où le chrono atteint zéro, ou null s'il est arrêté. */
export function expiryTimestamp(state: ClockState): number | null {
  if (state.runningSince === null) return null;
  return state.runningSince + (state.plannedDurationMs - state.elapsedBeforePauseMs);
}

export function pause(state: ClockState, now: number): ClockState {
  if (state.runningSince === null) return state;
  return { ...state, elapsedBeforePauseMs: elapsedMs(state, now), runningSince: null };
}

export function resume(state: ClockState, now: number): ClockState {
  if (state.runningSince !== null || isExpired(state, now)) return state;
  return { ...state, runningSince: now };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Formate une durée en MM:SS (les minutes peuvent dépasser 59). */
export function formatClock(ms: number, rounding: 'floor' | 'ceil' = 'floor'): string {
  const raw = Math.max(0, ms) / 1000;
  const totalSeconds = rounding === 'ceil' ? Math.ceil(raw - 1e-9) : Math.floor(raw);
  return `${pad2(Math.floor(totalSeconds / 60))}:${pad2(totalSeconds % 60)}`;
}

/** Compte à rebours : arrondi au supérieur pour n'afficher 00:00 qu'à la fin réelle. */
export const formatRemaining = (ms: number) => formatClock(ms, 'ceil');

/** Temps écoulé : arrondi à l'inférieur, comme un chronomètre classique. */
export const formatElapsed = (ms: number) => formatClock(ms, 'floor');

/** Durée lisible, par ex. « 40 min » ou « 37 min 12 s ». */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.round(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (seconds === 0) return `${minutes} min`;
  if (minutes === 0) return `${seconds} s`;
  return `${minutes} min ${pad2(seconds)} s`;
}
