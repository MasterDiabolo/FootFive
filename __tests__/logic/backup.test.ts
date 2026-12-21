import {
  BACKUP_VERSION,
  BackupError,
  backupFileName,
  exportBackup,
  importBackup,
  parseBackup,
  previewImport,
} from '@/data/backupRepository';
import { addGoal } from '@/data/goalRepository';
import {
  createMatch,
  extendMatch,
  finishExpiredMatch,
  finishMatchManually,
  getMatchDetails,
} from '@/data/matchRepository';
import { SCHEMA_VERSION } from '@/data/migrations';
import { getGlobalStats } from '@/data/statsRepository';

import { createTestDb } from '../helpers/testDb';

const MIN = 60_000;
const T0 = new Date('2026-12-20T18:00:00Z').getTime();
type TestDb = ReturnType<typeof createTestDb>;

function play(db: TestDb, at: number, lineup: [string, 'A' | 'B'][], scorers: string[], halfTime = false) {
  const m = createMatch(
    db,
    {
      durationMinutes: 40,
      teamNames: { A: 'Verts', B: 'Rouges' },
      players: lineup.map(([nickname, team]) => ({ nickname, team })),
      halfTime,
    },
    at,
  );
  const players = getMatchDetails(db, m.id)!.players;
  scorers.forEach((name, i) => {
    const p = players.find((x) => x.nickname === name)!;
    const t = at + (i + 1) * MIN;
    addGoal(
      db,
      { matchId: m.id, playerId: p.playerId, team: p.team, elapsedMs: (i + 1) * MIN, recordedAt: t },
      t,
    );
  });
  return m.id;
}

const counts = (db: TestDb) =>
  ['players', 'matches', 'match_players', 'goals'].map(
    (t) => db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`)!.n,
  );

function source() {
  const db = createTestDb();
  const a = play(
    db,
    T0,
    [
      ['Ana', 'A'],
      ['Bilal', 'B'],
      ['Zoé', 'A'],
    ],
    ['Ana', 'Ana', 'Bilal'],
  );
  finishMatchManually(db, a, T0 + 20 * MIN);
  const b = play(
    db,
    T0 + 60 * MIN,
    [
      ['Ana', 'B'],
      ['Bilal', 'A'],
    ],
    ['Bilal'],
    true,
  );
  finishExpiredMatch(db, b, T0 + 60 * MIN + 21 * MIN); // mi-temps
  finishMatchManually(db, b, T0 + 60 * MIN + 30 * MIN);
  return db;
}

describe('sauvegarde', () => {
  it('nom de fichier daté', () => {
    expect(backupFileName(new Date(2026, 11, 21, 9, 5).getTime())).toBe('five-sauvegarde-2026-12-21.json');
  });

  it('exporte joueurs et matchs terminés, sans le match en cours', () => {
    const db = source();
    play(
      db,
      T0 + 200 * MIN,
      [
        ['Ana', 'A'],
        ['Chris', 'B'],
      ],
      ['Chris'],
    ); // en cours
    const backup = exportBackup(db, T0 + 300 * MIN);
    expect(backup).toMatchObject({
      format: 'five-backup',
      version: BACKUP_VERSION,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: T0 + 300 * MIN,
    });
    expect(backup.matches).toHaveLength(2);
    expect(backup.matchPlayers).toHaveLength(5);
    expect(backup.goals).toHaveLength(4);
    expect(backup.matches[1]).toMatchObject({
      halfTime: 'break',
      endReason: 'manual',
      playedDurationMs: 20 * MIN,
    });
    // Le fichier relu est identique (aller-retour JSON)
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
  });

  it('restaure tout dans un téléphone vide, avec les mêmes statistiques', () => {
    const from = source();
    const to = createTestDb();
    const backup = parseBackup(JSON.stringify(exportBackup(from, T0)));
    expect(previewImport(to, backup)).toEqual({ newMatches: 2, knownMatches: 0 });
    expect(importBackup(to, backup)).toEqual({
      matchesAdded: 2,
      matchesSkipped: 0,
      playersAdded: 3,
      goalsAdded: 4,
    });
    expect(counts(to)).toEqual(counts(from));
    expect(getGlobalStats(to)).toEqual(getGlobalStats(from));
  });

  it('restaurer deux fois ne change rien', () => {
    const from = source();
    const to = createTestDb();
    const backup = exportBackup(from, T0);
    importBackup(to, backup);
    const before = counts(to);
    expect(previewImport(to, backup)).toEqual({ newMatches: 0, knownMatches: 2 });
    expect(importBackup(to, backup)).toEqual({
      matchesAdded: 0,
      matchesSkipped: 2,
      playersAdded: 0,
      goalsAdded: 0,
    });
    expect(counts(to)).toEqual(before);
  });

  it('fusionne sans rien supprimer : un même surnom désigne le même joueur', () => {
    const from = source();
    const to = createTestDb();
    const mine = play(
      to,
      T0 - 500 * MIN,
      [
        ['ana', 'A'],
        ['Karim', 'B'],
      ],
      ['Karim'],
    );
    finishMatchManually(to, mine, T0 - 480 * MIN);
    const myMatch = JSON.stringify(getMatchDetails(to, mine));

    const result = importBackup(to, exportBackup(from, T0));
    expect(result).toEqual({ matchesAdded: 2, matchesSkipped: 0, playersAdded: 2, goalsAdded: 4 }); // Bilal, Zoé
    expect(JSON.stringify(getMatchDetails(to, mine))).toBe(myMatch); // mon match intact
    const stats = getGlobalStats(to);
    const ana = stats.careers.find((c) => c.nickname.toLowerCase() === 'ana')!;
    expect(ana).toMatchObject({ matches: 3, goals: 2 }); // ses matchs d'ici et ceux du fichier
    expect(stats.careers).toHaveLength(4); // ana, Karim, Bilal, Zoé
  });

  it('un match en cours sur ce téléphone n’empêche pas de restaurer', () => {
    const to = createTestDb();
    play(
      to,
      T0 + 900 * MIN,
      [
        ['Ana', 'A'],
        ['Bilal', 'B'],
      ],
      [],
    );
    expect(importBackup(to, exportBackup(source(), T0)).matchesAdded).toBe(2);
  });

  it('garde la prolongation', () => {
    const from = createTestDb();
    const id = play(
      from,
      T0,
      [
        ['Ana', 'A'],
        ['Bilal', 'B'],
      ],
      ['Ana'],
    );
    finishExpiredMatch(from, id, T0 + 41 * MIN);
    extendMatch(from, id, 5, T0 + 42 * MIN);
    finishMatchManually(from, id, T0 + 44 * MIN);
    const to = createTestDb();
    importBackup(to, exportBackup(from, T0));
    expect(getMatchDetails(to, id)!.match).toEqual(getMatchDetails(from, id)!.match);
  });

  it('refuse un fichier qui n’est pas une sauvegarde, sans rien écrire', () => {
    const good = exportBackup(source(), T0);
    const bad = (change: (b: Record<string, unknown>) => void) => {
      const copy = JSON.parse(JSON.stringify(good));
      change(copy);
      return JSON.stringify(copy);
    };
    expect(() => parseBackup('pas du json')).toThrow(BackupError);
    expect(() => parseBackup('{"format":"autre"}')).toThrow(
      'Ce fichier n’est pas une sauvegarde Five valide.',
    );
    expect(() => parseBackup(bad((b) => (b.version = 3)))).toThrow('version plus récente');
    expect(() =>
      parseBackup(bad((b) => ((b.goals as { matchId: string }[])[0].matchId = 'inconnu'))),
    ).toThrow('(but)');
    expect(() => parseBackup(bad((b) => ((b.matches as { teamAName: unknown }[])[0].teamAName = 3)))).toThrow(
      '(match)',
    );
    expect(() => parseBackup(bad((b) => ((b.matchPlayers as { team: string }[])[0].team = 'C')))).toThrow(
      '(participant)',
    );
    expect(() => parseBackup(bad((b) => delete b.players))).toThrow(BackupError);
    expect(() =>
      parseBackup(bad((b) => (b.matches = [...(b.matches as object[]), (b.matches as object[])[0]]))),
    ).toThrow('double');
  });
});
