import * as clock from '@/domain/clock';

const MIN = 60_000;
const start = 1_700_000_000_000;
const fresh = (planned = 40 * MIN): clock.ClockState => ({
  plannedDurationMs: planned,
  elapsedBeforePauseMs: 0,
  runningSince: start,
});

describe('chronomètre', () => {
  it('calcule le temps écoulé et restant depuis la référence temporelle', () => {
    const s = fresh();
    expect(clock.elapsedMs(s, start)).toBe(0);
    expect(clock.elapsedMs(s, start + 90_000)).toBe(90_000);
    expect(clock.remainingMs(s, start + 90_000)).toBe(40 * MIN - 90_000);
  });

  it('reste juste après une longue absence (arrière-plan, écran éteint) sans aucun tick', () => {
    const s = fresh();
    // Aucune mise à jour pendant 17 minutes et 3 secondes : le calcul repose uniquement sur l'horodatage.
    expect(clock.elapsedMs(s, start + 17 * MIN + 3000)).toBe(17 * MIN + 3000);
  });

  it('plafonne le temps écoulé à la durée prévue', () => {
    const s = fresh(5 * MIN);
    expect(clock.elapsedMs(s, start + 60 * MIN)).toBe(5 * MIN);
    expect(clock.remainingMs(s, start + 60 * MIN)).toBe(0);
    expect(clock.isExpired(s, start + 5 * MIN)).toBe(true);
    expect(clock.isExpired(s, start + 5 * MIN - 1)).toBe(false);
  });

  it('met en pause et reprend sans compter le temps de pause', () => {
    let s = fresh();
    s = clock.pause(s, start + 10 * MIN);
    expect(clock.isRunning(s)).toBe(false);
    expect(clock.elapsedMs(s, start + 25 * MIN)).toBe(10 * MIN); // figé pendant la pause
    s = clock.resume(s, start + 25 * MIN);
    expect(clock.elapsedMs(s, start + 26 * MIN)).toBe(11 * MIN);
    s = clock.pause(s, start + 30 * MIN);
    s = clock.resume(s, start + 31 * MIN);
    expect(clock.elapsedMs(s, start + 31 * MIN + 500)).toBe(15 * MIN + 500);
  });

  it('pause et reprise répétées sont idempotentes', () => {
    const s = fresh();
    const p = clock.pause(s, start + 1000);
    expect(clock.pause(p, start + 5000)).toEqual(p);
    const r = clock.resume(p, start + 6000);
    expect(clock.resume(r, start + 9000)).toEqual(r);
  });

  it("calcule l'instant exact de fin, pauses comprises", () => {
    let s = fresh(40 * MIN);
    expect(clock.expiryTimestamp(s)).toBe(start + 40 * MIN);
    s = clock.pause(s, start + 10 * MIN);
    expect(clock.expiryTimestamp(s)).toBeNull();
    s = clock.resume(s, start + 13 * MIN);
    expect(clock.expiryTimestamp(s)).toBe(start + 43 * MIN);
  });

  it('ne compte pas de temps négatif si l’horloge recule', () => {
    expect(clock.elapsedMs(fresh(), start - 5000)).toBe(0);
  });

  it('formate au format MM:SS', () => {
    expect(clock.formatElapsed(0)).toBe('00:00');
    expect(clock.formatElapsed(59_999)).toBe('00:59');
    expect(clock.formatElapsed(125_000)).toBe('02:05');
    expect(clock.formatElapsed(120 * MIN)).toBe('120:00');
    // le compte à rebours n'affiche 00:00 qu'à la fin réelle
    expect(clock.formatRemaining(40 * MIN)).toBe('40:00');
    expect(clock.formatRemaining(40 * MIN - 1)).toBe('40:00');
    expect(clock.formatRemaining(400)).toBe('00:01');
    expect(clock.formatRemaining(0)).toBe('00:00');
  });

  it('formate une durée lisible', () => {
    expect(clock.formatDuration(40 * MIN)).toBe('40 min');
    expect(clock.formatDuration(37 * MIN + 12_000)).toBe('37 min 12 s');
    expect(clock.formatDuration(45_000)).toBe('45 s');
  });
});
