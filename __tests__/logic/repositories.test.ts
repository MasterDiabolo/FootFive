import * as goals from '@/data/goalRepository';
import * as matches from '@/data/matchRepository';
import { findOrCreatePlayer, listKnownPlayers } from '@/data/playerRepository';
import { getGlobalStats } from '@/data/statsRepository';
import type { Db } from '@/data/db';

import { createTestDb } from '../helpers/testDb';

const MIN = 60_000;
const T0 = 1_766_246_400_000;

const input = (durationMinutes = 40): matches.NewMatchInput => ({
  durationMinutes,
  teamNames: { A: 'Verts', B: '' },
  players: [
    { nickname: 'Kylian', team: 'A' },
    { nickname: 'Lucas', team: 'B' },
    { nickname: 'Mehdi', team: 'A' },
    { nickname: 'Thomas', team: 'B' },
  ],
});

const playerId = (db: Db, matchId: string, nickname: string) =>
  matches.getMatchDetails(db, matchId)!.players.find((p) => p.nickname === nickname)!.playerId;

/** Simule l'enchaînement réel : appui sur BUT, puis choix du buteur quelques secondes plus tard. */
function scoreGoal(db: Db, matchId: string, nickname: string, pressAt: number, pickDelayMs = 3000) {
  const capture = goals.captureGoalMoment(db, matchId, pressAt);
  if (!capture) throw new Error('match terminé');
  const pid = playerId(db, matchId, nickname);
  const team = matches.getMatchDetails(db, matchId)!.players.find((p) => p.playerId === pid)!.team;
  return goals.addGoal(db, { matchId, playerId: pid, team, ...capture }, pressAt + pickDelayMs);
}

describe('création de match', () => {
  it('crée le match, les joueurs avec des identifiants uniques, et démarre le chrono', () => {
    const db = createTestDb();
    const m = matches.createMatch(db, input(), T0);
    expect(m.status).toBe('running');
    expect(m.plannedDurationMs).toBe(40 * MIN);
    expect(m.runningSince).toBe(T0);
    expect(m.teamAName).toBe('Verts');
    expect(m.teamBName).toBe('Équipe B');
    const details = matches.getMatchDetails(db, m.id)!;
    expect(details.players.map((p) => [p.nickname, p.team])).toEqual([
      ['Kylian', 'A'],
      ['Lucas', 'B'],
      ['Mehdi', 'A'],
      ['Thomas', 'B'],
    ]);
    expect(new Set(details.players.map((p) => p.playerId)).size).toBe(4);
  });

  it('refuse moins de deux joueurs ou une équipe vide', () => {
    const db = createTestDb();
    expect(() =>
      matches.createMatch(db, { ...input(), players: [{ nickname: 'Solo', team: 'A' }] }, T0),
    ).toThrow(matches.MatchError);
    expect(() =>
      matches.createMatch(
        db,
        {
          ...input(),
          players: [
            { nickname: 'A1', team: 'A' },
            { nickname: 'A2', team: 'A' },
          ],
        },
        T0,
      ),
    ).toThrow('Chaque équipe');
  });

  it('refuse les doublons sans rien écrire en base (transaction annulée)', () => {
    const db = createTestDb();
    expect(() =>
      matches.createMatch(
        db,
        {
          ...input(),
          players: [
            { nickname: 'Lucas', team: 'A' },
            { nickname: 'LUCAS', team: 'B' },
          ],
        },
        T0,
      ),
    ).toThrow('double');
    expect(db.get<{ n: number }>('SELECT COUNT(*) AS n FROM matches')!.n).toBe(0);
  });

  it('réutilise le même joueur d’un match à l’autre (même surnom, casse ou accents différents)', () => {
    const db = createTestDb();
    const p1 = findOrCreatePlayer(db, 'Mehdi', T0);
    const p2 = findOrCreatePlayer(db, ' méhdi ', T0 + 1);
    expect(p2.id).toBe(p1.id);
    expect(p2.nickname).toBe('méhdi');
    const m1 = matches.createMatch(db, input(), T0);
    const m2 = matches.createMatch(db, input(), T0 + 50 * MIN);
    expect(playerId(db, m1.id, 'Kylian')).toBe(playerId(db, m2.id, 'Kylian'));
    expect(listKnownPlayers(db)[0].nickname).toMatch(/Kylian|Lucas|Mehdi|Thomas/);
  });
});

describe('chronomètre persistant', () => {
  it('pause et reprise sont enregistrées et le temps reste exact', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(), T0);
    matches.pauseMatch(db, id, T0 + 10 * MIN);
    const paused = matches.getMatch(db, id)!;
    expect(paused.status).toBe('paused');
    expect(paused.elapsedBeforePauseMs).toBe(10 * MIN);
    matches.resumeMatch(db, id, T0 + 12 * MIN);
    const resumed = matches.getMatch(db, id)!;
    expect(resumed.status).toBe('running');
    expect(resumed.runningSince).toBe(T0 + 12 * MIN);
  });

  it('retrouve le match en cours après une fermeture de l’application', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(), T0);
    scoreGoal(db, id, 'Kylian', T0 + 2 * MIN);
    // « Redémarrage » : on relit tout depuis la base
    const active = matches.getActiveMatch(db)!;
    expect(active.id).toBe(id);
    expect(matches.getMatchDetails(db, id)!.goals).toHaveLength(1);
  });

  it('termine automatiquement le match à l’instant exact du zéro, même constaté plus tard', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(5), T0);
    matches.pauseMatch(db, id, T0 + 1 * MIN);
    matches.resumeMatch(db, id, T0 + 3 * MIN);
    // l'application revient au premier plan 20 minutes après la fin
    const finished = matches.finishExpiredMatch(db, id, T0 + 30 * MIN);
    expect(finished.status).toBe('finished');
    expect(finished.endReason).toBe('timer');
    expect(finished.endedAt).toBe(T0 + 7 * MIN); // 5 min de jeu + 2 min de pause
    expect(finished.playedDurationMs).toBe(5 * MIN);
    expect(matches.getActiveMatch(db)).toBeUndefined();
  });

  it('ne termine pas un match dont le temps n’est pas écoulé', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(5), T0);
    expect(matches.finishExpiredMatch(db, id, T0 + 5 * MIN - 1).status).toBe('running');
  });

  it('fin manuelle : enregistre la durée réellement jouée', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(), T0);
    matches.pauseMatch(db, id, T0 + 20 * MIN);
    const m = matches.finishMatchManually(db, id, T0 + 25 * MIN);
    expect(m.status).toBe('finished');
    expect(m.endReason).toBe('manual');
    expect(m.playedDurationMs).toBe(20 * MIN);
  });
});

describe('buts', () => {
  it('enregistre la minute de l’appui sur BUT, pas celle du choix du buteur', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(), T0);
    // appui à 02:50, buteur choisi 15 secondes plus tard (03:05)
    const g = scoreGoal(db, id, 'Kylian', T0 + 2 * MIN + 50_000, 15_000);
    expect(g.elapsedMs).toBe(2 * MIN + 50_000);
    expect(g.recordedAt).toBe(T0 + 2 * MIN + 50_000);
  });

  it('enregistre plusieurs buts rapprochés séparément', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(), T0);
    scoreGoal(db, id, 'Kylian', T0 + 60_000, 500);
    scoreGoal(db, id, 'Lucas', T0 + 61_000, 500);
    scoreGoal(db, id, 'Kylian', T0 + 61_200, 500);
    const list = matches.getMatchDetails(db, id)!.goals;
    expect(list).toHaveLength(3);
    expect(new Set(list.map((g) => g.id)).size).toBe(3);
  });

  it('associe chaque but au bon match, au bon joueur et à la bonne équipe', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(), T0);
    const g = scoreGoal(db, id, 'Lucas', T0 + 5 * MIN);
    expect(g.matchId).toBe(id);
    expect(g.playerId).toBe(playerId(db, id, 'Lucas'));
    expect(g.team).toBe('B');
  });

  it('permet un but pendant la pause, à la minute de la pause', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(), T0);
    matches.pauseMatch(db, id, T0 + 9 * MIN);
    const g = scoreGoal(db, id, 'Mehdi', T0 + 11 * MIN);
    expect(g.elapsedMs).toBe(9 * MIN);
  });

  it('refuse un but après la fin du match', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(5), T0);
    expect(goals.captureGoalMoment(db, id, T0 + 6 * MIN)).toBeNull();
    const pid = playerId(db, id, 'Kylian');
    expect(() =>
      goals.addGoal(
        db,
        { matchId: id, playerId: pid, team: 'A', elapsedMs: 5 * MIN, recordedAt: T0 + 6 * MIN },
        T0 + 6 * MIN,
      ),
    ).toThrow('terminé');
  });

  it('accepte un but déclaré juste avant la fin même si le buteur est choisi après', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(5), T0);
    const g = scoreGoal(db, id, 'Thomas', T0 + 5 * MIN - 2000, 6000);
    expect(g.elapsedMs).toBe(5 * MIN - 2000);
    expect(matches.getMatch(db, id)!.status).toBe('finished');
  });

  it('refuse un joueur qui ne participe pas au match', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(), T0);
    const outsider = findOrCreatePlayer(db, 'Intrus', T0);
    expect(() =>
      goals.addGoal(db, { matchId: id, playerId: outsider.id, team: 'A', elapsedMs: 0, recordedAt: T0 }, T0),
    ).toThrow('ne participe pas');
  });

  it('corrige l’attribution d’un but sans changer sa minute', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(), T0);
    const g = scoreGoal(db, id, 'Kylian', T0 + 4 * MIN);
    goals.updateGoal(db, g.id, { playerId: playerId(db, id, 'Lucas'), team: 'B' }, T0 + 5 * MIN);
    const [fixed] = matches.getMatchDetails(db, id)!.goals;
    expect(fixed.playerId).toBe(playerId(db, id, 'Lucas'));
    expect(fixed.team).toBe('B');
    expect(fixed.elapsedMs).toBe(4 * MIN);
    expect(fixed.updatedAt).toBe(T0 + 5 * MIN);
  });

  it('supprime un but', () => {
    const db = createTestDb();
    const { id } = matches.createMatch(db, input(), T0);
    const g = scoreGoal(db, id, 'Kylian', T0 + 4 * MIN);
    goals.deleteGoal(db, g.id);
    expect(matches.getMatchDetails(db, id)!.goals).toHaveLength(0);
  });
});

describe('historique et statistiques générales', () => {
  function playFinishedMatch(db: Db, start: number, scorers: string[]) {
    const { id } = matches.createMatch(db, input(), start);
    scorers.forEach((name, i) => scoreGoal(db, id, name, start + (i + 1) * MIN));
    matches.finishMatchManually(db, id, start + 30 * MIN);
    return id;
  }

  it('liste les matchs terminés du plus récent au plus ancien, avec leurs chiffres', () => {
    const db = createTestDb();
    const first = playFinishedMatch(db, T0, ['Kylian', 'Lucas']);
    const second = playFinishedMatch(db, T0 + 2 * 60 * MIN, ['Mehdi']);
    matches.createMatch(db, input(), T0 + 5 * 60 * MIN); // en cours : non listé
    const list = matches.listFinishedMatches(db);
    expect(list.map((m) => m.id)).toEqual([second, first]);
    expect(list[1]).toMatchObject({
      playerCount: 4,
      goalCount: 2,
      scoreA: 1,
      scoreB: 1,
      playedDurationMs: 30 * MIN,
    });
  });

  it('supprime un match avec ses buts et ses participants', () => {
    const db = createTestDb();
    const id = playFinishedMatch(db, T0, ['Kylian']);
    matches.deleteMatch(db, id);
    expect(matches.getMatchDetails(db, id)).toBeUndefined();
    expect(db.get<{ n: number }>('SELECT COUNT(*) AS n FROM goals')!.n).toBe(0);
    expect(db.get<{ n: number }>('SELECT COUNT(*) AS n FROM match_players')!.n).toBe(0);
  });

  it('cumule buts et victoires par joueur', () => {
    const db = createTestDb();
    playFinishedMatch(db, T0, ['Kylian', 'Kylian', 'Lucas']); // A gagne 2-1
    playFinishedMatch(db, T0 + 2 * 60 * MIN, ['Lucas', 'Thomas']); // B gagne 0-2
    const stats = getGlobalStats(db);
    expect(stats.matchCount).toBe(2);
    expect(stats.goalCount).toBe(5);
    expect(stats.averageGoals).toBe(2.5);
    const kylian = stats.players.find((p) => p.nickname === 'Kylian')!;
    const lucas = stats.players.find((p) => p.nickname === 'Lucas')!;
    expect(kylian).toMatchObject({ matches: 2, goals: 2, wins: 1, rank: 1 });
    expect(lucas).toMatchObject({ matches: 2, goals: 2, wins: 1, rank: 1 });
    expect(stats.players.find((p) => p.nickname === 'Mehdi')).toMatchObject({ goals: 0, wins: 1, rank: 4 });
  });
});

describe('migrations', () => {
  it('sont idempotentes', () => {
    const db = createTestDb();
    const { migrate, SCHEMA_VERSION } = require('@/data/migrations');
    expect(() => migrate(db)).not.toThrow();
    expect(SCHEMA_VERSION).toBe(5);
    expect(db.get<{ user_version: number }>('PRAGMA user_version')!.user_version).toBe(SCHEMA_VERSION);
  });
});
