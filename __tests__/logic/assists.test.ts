import { exportBackup, importBackup, parseBackup } from '@/data/backupRepository';
import { addGoal, deleteGoal, restoreGoal, setAssist, updateGoal } from '@/data/goalRepository';
import { createMatch, finishMatchManually, getMatchDetails } from '@/data/matchRepository';
import { MIGRATIONS, migrate } from '@/data/migrations';
import { buildShareText } from '@/domain/shareText';
import { buildTimeline, rankScorers } from '@/domain/stats';

import { createTestDb } from '../helpers/testDb';

const T0 = 1_800_000_000_000;

function setup() {
  const db = createTestDb();
  const match = createMatch(
    db,
    {
      durationMinutes: 40,
      teamNames: { A: 'Verts', B: 'Rouges' },
      players: [
        { nickname: 'Ana', team: 'A' },
        { nickname: 'Cleo', team: 'A' },
        { nickname: 'Dan', team: 'A' },
        { nickname: 'Bilal', team: 'B' },
      ],
    },
    T0,
  );
  const id = (name: string) =>
    getMatchDetails(db, match.id)!.players.find((p) => p.nickname === name)!.playerId;
  const goal = (name: string, team: 'A' | 'B') =>
    addGoal(
      db,
      { matchId: match.id, playerId: id(name), team, elapsedMs: 130_000, recordedAt: T0 + 130_000 },
      T0 + 131_000,
    );
  const goals = () => getMatchDetails(db, match.id)!.goals;
  return { db, match, id, goal, goals };
}

test('passe : ajoutée, changée, retirée ; comptée pour le passeur et pas comme un but', () => {
  const { db, match, id, goal, goals } = setup();
  const g = goal('Ana', 'A');
  expect(goals()[0].assistPlayerId).toBeNull();
  setAssist(db, g.id, id('Cleo'), T0);
  const { players } = getMatchDetails(db, match.id)!;
  const cleo = rankScorers(players, goals()).find((r) => r.nickname === 'Cleo');
  expect(cleo).toMatchObject({ goals: 0, assists: 1 });
  expect(buildTimeline(match, players, goals())[0]).toMatchObject({ nickname: 'Ana', assist: 'Cleo' });
  setAssist(db, g.id, null, T0);
  expect(goals()[0].assistPlayerId).toBeNull();
});

test('passe refusée : soi-même, un adversaire, ou un but contre son camp', () => {
  const { db, id, goal } = setup();
  const g = goal('Ana', 'A');
  expect(() => setAssist(db, g.id, id('Ana'), T0)).toThrow('coéquipier');
  expect(() => setAssist(db, g.id, id('Bilal'), T0)).toThrow('coéquipier');
  const own = goal('Bilal', 'A');
  expect(() => setAssist(db, own.id, id('Ana'), T0)).toThrow('coéquipier');
});

test('corriger le buteur : la passe reste si elle est possible, sinon elle est retirée', () => {
  const { db, id, goal, goals } = setup();
  const g = goal('Ana', 'A');
  setAssist(db, g.id, id('Cleo'), T0);
  updateGoal(db, g.id, { playerId: id('Dan'), team: 'A' }, T0);
  expect(goals()[0].assistPlayerId).toBe(id('Cleo'));
  updateGoal(db, g.id, { playerId: id('Cleo'), team: 'A' }, T0);
  expect(goals()[0].assistPlayerId).toBeNull();
});

test('annuler puis rétablir un but : identique, et une seule fois', () => {
  const { db, id, goal, goals } = setup();
  const g = goal('Ana', 'A');
  setAssist(db, g.id, id('Cleo'), T0);
  const before = goals();
  deleteGoal(db, g.id);
  expect(goals()).toEqual([]);
  restoreGoal(db, before[0]);
  restoreGoal(db, before[0]);
  expect(goals()).toEqual(before);
});

test('partage et sauvegarde gardent la passe ; une ancienne sauvegarde reste lisible', () => {
  const { db, match, id, goal, goals } = setup();
  setAssist(db, goal('Ana', 'A').id, id('Cleo'), T0);
  finishMatchManually(db, match.id, T0 + 600_000);
  const text = buildShareText(getMatchDetails(db, match.id)!, 600_000);
  expect(text).toContain("03' – Ana (passe de Cleo) · 1-0");
  expect(text).toContain('Cleo (Verts) : 0 but, 1 passe');

  const backup = JSON.parse(JSON.stringify(exportBackup(db, T0)));
  const other = createTestDb();
  importBackup(other, parseBackup(JSON.stringify(backup)));
  expect(getMatchDetails(other, match.id)!.goals).toEqual(goals());

  backup.version = 1;
  delete backup.goals[0].assistPlayerId;
  const old = createTestDb();
  importBackup(old, parseBackup(JSON.stringify(backup)));
  expect(getMatchDetails(old, match.id)!.goals[0].assistPlayerId).toBeNull();
});

test('mise à jour depuis la version installée (schéma 4) : aucun but perdu', () => {
  const db = createTestDb();
  const { raw } = db;
  raw.exec('PRAGMA foreign_keys = OFF;');
  const tables = raw
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite%'")
    .all() as { name: string }[];
  tables.forEach((x) => raw.exec(`DROP TABLE ${x.name}`));
  MIGRATIONS.slice(0, 4).forEach((sql) => raw.exec(sql));
  raw.exec(`PRAGMA user_version = 4;
    INSERT INTO players VALUES ('p1', 'Ana', 'ana', 1), ('p2', 'Bilal', 'bilal', 1);
    INSERT INTO matches (id, status, planned_duration_ms, created_at, started_at, team_a_name, team_b_name)
      VALUES ('m1', 'finished', 600000, 1, 1, 'Verts', 'Rouges');
    INSERT INTO match_players VALUES ('m1', 'p1', 'Ana', 'A', 0), ('m1', 'p2', 'Bilal', 'B', 1);
    INSERT INTO goals (id, match_id, player_id, team, elapsed_ms, recorded_at) VALUES ('g1', 'm1', 'p1', 'A', 5, 5);`);
  migrate(db);
  const details = getMatchDetails(db, 'm1')!;
  expect(details.goals).toHaveLength(1);
  expect(details.goals[0]).toMatchObject({ playerId: 'p1', assistPlayerId: null });
  expect(details.players).toHaveLength(2);
});
