import { addGoal, captureGoalMoment } from '@/data/goalRepository';
import {
  createMatch,
  createRematch,
  finishExpiredMatch,
  finishMatchManually,
  getMatch,
  getMatchDetails,
  pauseMatch,
  resumeMatch,
} from '@/data/matchRepository';
import * as clock from '@/domain/clock';
import { halfTimePoint, halfTimeTimestamp, isHalfTimeDue, parseHalfTimeState } from '@/domain/halfTime';
import { planMatchEndAlert } from '@/domain/matchEndAlert';

import { createTestDb } from '../helpers/testDb';

const MIN = 60_000;
const T0 = 1_766_246_400_000;
const prefs = { endWhistle: true, vibrations: true };

function start(halfTime = true, minutes = 40) {
  const db = createTestDb();
  const m = createMatch(
    db,
    {
      durationMinutes: minutes,
      teamNames: { A: 'Verts', B: 'Rouges' },
      players: [
        { nickname: 'Ana', team: 'A' },
        { nickname: 'Bilal', team: 'B' },
      ],
      halfTime,
    },
    T0,
  );
  return { db, id: m.id };
}

describe('mi-temps (calculs)', () => {
  it('tombe à la moitié du temps prévu au départ', () => {
    expect(halfTimePoint({ plannedDurationMs: 40 * MIN, extraTimeMs: 0 })).toBe(20 * MIN);
    expect(halfTimePoint({ plannedDurationMs: 25 * MIN, extraTimeMs: 0 })).toBe(12.5 * MIN);
    expect(halfTimePoint({ plannedDurationMs: 45 * MIN, extraTimeMs: 5 * MIN })).toBe(20 * MIN);
    const m = {
      plannedDurationMs: 40 * MIN,
      extraTimeMs: 0,
      elapsedBeforePauseMs: 5 * MIN,
      runningSince: T0,
      halfTime: 'pending' as const,
    };
    expect(halfTimeTimestamp(m)).toBe(T0 + 15 * MIN);
    expect(isHalfTimeDue(m, T0 + 15 * MIN - 1)).toBe(false);
    expect(isHalfTimeDue(m, T0 + 15 * MIN)).toBe(true);
    expect(halfTimeTimestamp({ ...m, halfTime: 'done' })).toBeNull();
    expect(halfTimeTimestamp({ ...m, runningSince: null })).toBeNull();
    expect(parseHalfTimeState('break')).toBe('break');
    expect(parseHalfTimeState('nimporte')).toBe('none');
  });
});

describe('mi-temps (match)', () => {
  it('sans mi-temps, rien ne change', () => {
    const { db, id } = start(false);
    expect(getMatch(db, id)!.halfTime).toBe('none');
    expect(finishExpiredMatch(db, id, T0 + 30 * MIN).status).toBe('running');
  });

  it('arrête le chrono à 20:00 pile, même constaté plus tard', () => {
    const { db, id } = start();
    expect(getMatch(db, id)!.halfTime).toBe('pending');
    expect(finishExpiredMatch(db, id, T0 + 19 * MIN).status).toBe('running');
    const m = finishExpiredMatch(db, id, T0 + 26 * MIN); // application rouverte 6 min après
    expect(m).toMatchObject({
      status: 'paused',
      halfTime: 'break',
      elapsedBeforePauseMs: 20 * MIN,
      runningSince: null,
    });
    expect(clock.elapsedMs(m, T0 + 60 * MIN)).toBe(20 * MIN);
  });

  it('même fermée tout le match, l’application reprend à la mi-temps (pas de fin directe)', () => {
    const { db, id } = start();
    expect(finishExpiredMatch(db, id, T0 + 90 * MIN)).toMatchObject({ status: 'paused', halfTime: 'break' });
  });

  it('la 2e mi-temps repart de 20:00 et le match finit à 40:00', () => {
    const { db, id } = start();
    finishExpiredMatch(db, id, T0 + 21 * MIN);
    const second = resumeMatch(db, id, T0 + 30 * MIN); // 9 min de pause
    expect(second).toMatchObject({ status: 'running', halfTime: 'done' });
    expect(clock.expiryTimestamp(second)).toBe(T0 + 50 * MIN);
    // une pause normale pendant la 2e mi-temps ne redéclenche pas la mi-temps
    pauseMatch(db, id, T0 + 35 * MIN);
    expect(resumeMatch(db, id, T0 + 36 * MIN).halfTime).toBe('done');
    expect(finishExpiredMatch(db, id, T0 + 51 * MIN)).toMatchObject({
      status: 'finished',
      playedDurationMs: 40 * MIN,
      endReason: 'timer',
    });
  });

  it('une pause en 1re mi-temps décale la mi-temps d’autant', () => {
    const { db, id } = start();
    pauseMatch(db, id, T0 + 10 * MIN);
    const m = resumeMatch(db, id, T0 + 13 * MIN);
    expect(m.halfTime).toBe('pending');
    expect(halfTimeTimestamp(m)).toBe(T0 + 23 * MIN);
    // pause demandée après la moitié : c'est la mi-temps, à 20:00 pile
    expect(pauseMatch(db, id, T0 + 25 * MIN)).toMatchObject({
      halfTime: 'break',
      elapsedBeforePauseMs: 20 * MIN,
    });
  });

  it('un but pendant la mi-temps est compté à la 20e minute', () => {
    const { db, id } = start();
    const capture = captureGoalMoment(db, id, T0 + 22 * MIN)!;
    expect(capture.elapsedMs).toBe(20 * MIN);
    const ana = getMatchDetails(db, id)!.players[0];
    addGoal(db, { matchId: id, playerId: ana.playerId, team: 'A', ...capture }, T0 + 22 * MIN);
    expect(getMatchDetails(db, id)!.goals).toHaveLength(1);
  });

  it('fin manuelle pendant la mi-temps : 20 min jouées', () => {
    const { db, id } = start();
    expect(finishMatchManually(db, id, T0 + 25 * MIN)).toMatchObject({
      status: 'finished',
      playedDurationMs: 20 * MIN,
      endReason: 'manual',
    });
  });

  it('la revanche garde la mi-temps', () => {
    const { db, id } = start();
    finishMatchManually(db, id, T0 + 5 * MIN);
    expect(createRematch(db, id, T0 + 6 * MIN).halfTime).toBe('pending');
  });
});

describe('alerte écran éteint avec mi-temps', () => {
  it('programme d’abord la mi-temps, puis la fin une fois la 2e mi-temps lancée', () => {
    const { db, id } = start();
    const first = planMatchEndAlert(getMatchDetails(db, id), prefs, T0 + MIN)!;
    expect(first).toMatchObject({ at: T0 + 20 * MIN, title: 'Mi-temps' });
    expect(first.body).toBe('Fin de la première mi-temps. Verts 0 – 0 Rouges');
    finishExpiredMatch(db, id, T0 + 21 * MIN);
    expect(planMatchEndAlert(getMatchDetails(db, id), prefs, T0 + 21 * MIN)).toBeNull(); // en pause
    resumeMatch(db, id, T0 + 25 * MIN);
    expect(planMatchEndAlert(getMatchDetails(db, id), prefs, T0 + 26 * MIN)).toMatchObject({
      at: T0 + 45 * MIN,
      title: 'Fin du match',
    });
  });
});
