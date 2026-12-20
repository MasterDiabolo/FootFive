const MINUTE_MS = 60_000;

/**
 * Minute de jeu selon la convention du football : un but marqué entre 00:00 et
 * 00:59 est inscrit à la 1re minute, un but à 02:10 à la 3e minute.
 * Plafonnée à la dernière minute du match (un but à 40:00 pile reste 40').
 */
export function footballMinute(elapsedMs: number, plannedDurationMs?: number): number {
  const minute = Math.floor(Math.max(0, elapsedMs) / MINUTE_MS) + 1;
  if (plannedDurationMs === undefined) return minute;
  const lastMinute = Math.max(1, Math.ceil(plannedDurationMs / MINUTE_MS));
  return Math.min(minute, lastMinute);
}

export function formatMinute(minute: number): string {
  return `${String(minute).padStart(2, '0')}'`;
}

export const goalMinuteLabel = (elapsedMs: number, plannedDurationMs?: number) =>
  formatMinute(footballMinute(elapsedMs, plannedDurationMs));
