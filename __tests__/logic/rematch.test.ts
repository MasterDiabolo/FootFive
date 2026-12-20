import { addGoal, captureGoalMoment } from '@/data/goalRepository';
import {
  createMatch,
  createRematch,
  extendMatch,
  finishExpiredMatch,
  finishMatchManually,
  getActiveMatch,
  getMatchDetails,
  initialDurationMinutes,
  MatchError,
} from '@/data/matchRepository';
import Database from 'better-sqlite3';

import type { Db, SqlValue } from '@/data/db';
import { MIGRATIONS, migrate } from '@/data/migrations';
import { buildShareText } from '@/domain/shareText';
import * as clock from '@/domain/clock';

import { createTestDb } from '../helpers/testDb';

const MIN = 60_000;
const T0 = 1_766_246_400_000;

function setup() {
  const db = createTestDb();
  const m = createMatch(
    db,
    {
      durationMinutes: 10,
      teamNames: { A: 'Verts', B: 'Rouges' },
      players: [
        { nickname: 'Ana', team: 'A' },
        { nickname: 'Bilal', team: 'B' },
        { nickname: 'Seb', team: 'A' },
      ],
    },
    T0,
  );
  return { db, id: m.id };
}

describe('revanche', () => {
  it('relance un match avec les mêmes joueurs, équipes, noms et durée', () => {
    const { db, id } = setup();
    finishExpiredMatch(db, id, T0 + 10 * MIN);
    const next = createRematch(db, id, T0 + 11 * MIN);
    expect(next.status).toBe('running');
    expect(next.plannedDurationMs).toBe(10 * MIN);
    expect(next.startedAt).toBe(T0 + 11 * MIN);
    expect(next).toMatchObject({ teamAName: 'Verts', teamBName: 'Rouges', extraTimeMs: 0 });
    const before = getMatchDetails(db, id)!.players.map((p) => [p.playerId, p.team]);
    const after = getMatchDetails(db, next.id)!.players.map((p) => [p.playerId, p.team]);
    expect(after).toEqual(before);
    expect(getMatchDetails(db, next.id)!.goals).toEqual([]);
  });

  it('reprend la durée prévue au départ, sans la prolongation', () => {
    const { db, id } = setup();
    finishExpiredMatch(db, id, T0 + 10 * MIN);
    extendMatch(db, id, 5, T0 + 11 * MIN);
    finishExpiredMatch(db, id, T0 + 16 * MIN);
    expect(initialDurationMinutes(getMatchDetails(db, id)!.match)).toBe(10);
    expect(createRematch(db, id, T0 + 17 * MIN).plannedDurationMs).toBe(10 * MIN);
  });

  it('est refusée si un match est en cours ou si le match n’est pas fini', () => {
    const { db, id } = setup();
    expect(() => createRematch(db, id, T0 + MIN)).toThrow(MatchError);
    finishMatchManually(db, id, T0 + 2 * MIN);
    createRematch(db, id, T0 + 3 * MIN);
    expect(() => createRematch(db, id, T0 + 4 * MIN)).toThrow('Un match est déjà en cours.');
  });
});

describe('prolongation', () => {
  it('relance le chrono depuis la fin, garde les buts et compte le temps ajouté', () => {
    const { db, id } = setup();
    const capture = captureGoalMoment(db, id, T0 + 3 * MIN)!;
    const ana = getMatchDetails(db, id)!.players[0];
    addGoal(db, { matchId: id, playerId: ana.playerId, team: 'A', ...capture }, T0 + 3 * MIN);
    finishExpiredMatch(db, id, T0 + 12 * MIN); // fin à T0 + 10 min, constatée plus tard

    const m = extendMatch(db, id, 5, T0 + 13 * MIN);
    expect(m).toMatchObject({
      status: 'running',
      plannedDurationMs: 15 * MIN,
      elapsedBeforePauseMs: 10 * MIN,
      runningSince: T0 + 13 * MIN,
      endedAt: null,
      endReason: null,
      extraTimeMs: 5 * MIN,
    });
    expect(clock.remainingMs(m, T0 + 13 * MIN)).toBe(5 * MIN);
    expect(clock.expiryTimestamp(m)).toBe(T0 + 18 * MIN);
    expect(getActiveMatch(db)?.id).toBe(id);
    expect(getMatchDetails(db, id)!.goals).toHaveLength(1);

    // Fin de la prolongation : 15 min jouées, et une deuxième prolongation s'ajoute.
    const ended = finishExpiredMatch(db, id, T0 + 18 * MIN);
    expect(ended).toMatchObject({ status: 'finished', playedDurationMs: 15 * MIN, endedAt: T0 + 18 * MIN });
    expect(extendMatch(db, id, 2, T0 + 19 * MIN).extraTimeMs).toBe(7 * MIN);
    finishExpiredMatch(db, id, T0 + 21 * MIN);
    const details = getMatchDetails(db, id)!;
    expect(buildShareText(details, details.match.playedDurationMs!)).toContain('dont 7 min de prolongation');
  });

  it('est refusée pour un match arrêté à la main, en cours, ou qui n’est pas le dernier', () => {
    const { db, id } = setup();
    expect(() => extendMatch(db, id, 5, T0 + MIN)).toThrow(MatchError);
    finishMatchManually(db, id, T0 + 2 * MIN);
    expect(() => extendMatch(db, id, 5, T0 + 3 * MIN)).toThrow('allé au bout du temps');

    const other = setup();
    finishExpiredMatch(other.db, other.id, T0 + 10 * MIN);
    const next = createRematch(other.db, other.id, T0 + 11 * MIN);
    expect(() => extendMatch(other.db, other.id, 5, T0 + 12 * MIN)).toThrow('déjà en cours');
    finishExpiredMatch(other.db, next.id, T0 + 21 * MIN);
    expect(() => extendMatch(other.db, other.id, 5, T0 + 22 * MIN)).toThrow('dernier match');
    expect(() => extendMatch(other.db, next.id, 0, T0 + 22 * MIN)).toThrow('Durée invalide');
  });

  it('la migration v3 garde les matchs d’une base v2 (celle de la version précédente)', () => {
    const raw = new Database(':memory:');
    const db: Db = {
      exec: (sql) => void raw.exec(sql),
      run: (sql, p: SqlValue[] = []) => ({ changes: raw.prepare(sql).run(...p).changes }),
      get: <T>(sql: string, p: SqlValue[] = []) => raw.prepare(sql).get(...p) as T | undefined,
      all: <T>(sql: string, p: SqlValue[] = []) => raw.prepare(sql).all(...p) as T[],
      transaction: <T>(fn: () => T) => raw.transaction(fn)(),
    };
    raw.exec(MIGRATIONS[0]);
    raw.exec(MIGRATIONS[1]);
    raw.exec('PRAGMA user_version = 2;');
    raw.exec(
      "INSERT INTO matches (id, status, planned_duration_ms, created_at, started_at, ended_at, elapsed_before_pause_ms, played_duration_ms, end_reason, team_a_name, team_b_name) VALUES ('m1', 'finished', 600000, 0, 0, 600000, 600000, 600000, 'timer', 'A', 'B')",
    );
    raw.exec("INSERT INTO settings (key, value) VALUES ('theme', 'light')");
    migrate(db);
    expect(db.get<{ user_version: number }>('PRAGMA user_version')!.user_version).toBe(MIGRATIONS.length);
    const m = getMatchDetails(db, 'm1')!.match;
    expect(m).toMatchObject({ extraTimeMs: 0, plannedDurationMs: 600000, status: 'finished' });
    expect(db.get<{ value: string }>("SELECT value FROM settings WHERE key = 'theme'")!.value).toBe('light');
  });
});
