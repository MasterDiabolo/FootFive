import * as d from '@/domain/duration';
import { footballMinute, formatMinute, goalMinuteLabel } from '@/domain/minute';

describe('minute de jeu (convention football)', () => {
  it.each([
    [0, 1],
    [59_999, 1],
    [60_000, 2],
    [130_000, 3], // 02:10 -> 3'
    [17 * 60_000 + 30_000, 18],
  ])("%i ms -> %i'", (ms, minute) => {
    expect(footballMinute(ms)).toBe(minute);
  });

  it('plafonne à la dernière minute du match', () => {
    expect(footballMinute(40 * 60_000, 40 * 60_000)).toBe(40);
    expect(footballMinute(39 * 60_000 + 59_000, 40 * 60_000)).toBe(40);
  });

  it('affiche la minute sur deux chiffres', () => {
    expect(formatMinute(3)).toBe("03'");
    expect(formatMinute(112)).toBe("112'");
    expect(goalMinuteLabel(130_000)).toBe("03'");
  });
});

describe('durée du match', () => {
  it('vaut 40 minutes par défaut et avance par tranches de 5', () => {
    expect(d.DURATION_DEFAULT_MIN).toBe(40);
    expect(d.increaseDuration(40)).toBe(45);
    expect(d.decreaseDuration(40)).toBe(35);
  });

  it('reste entre 5 et 120 minutes', () => {
    expect(d.decreaseDuration(5)).toBe(5);
    expect(d.increaseDuration(120)).toBe(120);
    expect(d.canDecrease(5)).toBe(false);
    expect(d.canIncrease(120)).toBe(false);
    expect(d.canIncrease(115)).toBe(true);
    expect(d.clampDuration(500)).toBe(120);
  });
});
