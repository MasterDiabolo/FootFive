import { exportBackup, importBackup, parseBackup } from '@/data/backupRepository';
import {
  createMatch,
  createRematch,
  finishExpiredMatch,
  getMatchDetails,
  pauseMatch,
  resumeMatch,
} from '@/data/matchRepository';
import { keeperState } from '@/domain/keeper';
import { planKeeperAlerts } from '@/domain/matchEndAlert';

import { createTestDb } from '../helpers/testDb';

const MIN = 60_000;
const T0 = 1_800_000_000_000;
const prefs = { endWhistle: true, vibrations: true };

function setup(keeperMinutes: number, halfTime = false, solo = false) {
  const db = createTestDb();
  const names = solo ? ['Ana'] : ['Ana', 'Cleo', 'Dan'];
  const match = createMatch(
    db,
    {
      durationMinutes: 20,
      keeperMinutes,
      halfTime,
      teamNames: { A: 'Verts', B: 'Rouges' },
      players: [
        ...names.map((nickname) => ({ nickname, team: 'A' as const })),
        { nickname: 'Bilal', team: 'B' as const },
      ],
    },
    T0,
  );
  const details = () => getMatchDetails(db, match.id)!;
  const at = (min: number) => keeperState(details().match, details().players, min * MIN);
  return { db, match, details, at };
}

test('les gardiens tournent dans l’ordre de la liste, en boucle, jusqu’à la fin', () => {
  const { at } = setup(5);
  expect(at(0)).toEqual({ shift: 0, keepers: { A: 'Ana', B: 'Bilal' }, nextInMs: 5 * MIN });
  expect(at(4.5)).toMatchObject({ keepers: { A: 'Ana' }, nextInMs: MIN / 2 });
  expect(at(5)).toMatchObject({ shift: 1, keepers: { A: 'Cleo' } });
  expect(at(12)).toMatchObject({ keepers: { A: 'Dan' } });
  expect(at(16)).toMatchObject({ shift: 3, keepers: { A: 'Ana' }, nextInMs: null });
  expect(at(20)).toMatchObject({ shift: 3, nextInMs: null });
});

test('rien sans rythme choisi, ni quand personne ne peut tourner', () => {
  expect(setup(0).at(3)).toBeNull();
  expect(setup(5, false, true).at(3)).toBeNull();
});

test('alertes écran éteint : à l’heure exacte, décalées par une pause, jamais à la mi-temps ni à la fin', () => {
  const { db, match, details } = setup(5);
  const minutes = (now: number) => planKeeperAlerts(details(), prefs, now).map((p) => (p.at - T0) / MIN);
  expect(minutes(T0)).toEqual([5, 10, 15]);
  expect(planKeeperAlerts(details(), prefs, T0)[0]).toMatchObject({
    title: 'Changement de gardien',
    body: '🧤 Verts : Cleo · Rouges : Bilal',
  });
  pauseMatch(db, match.id, T0 + 7 * MIN);
  expect(minutes(T0 + 8 * MIN)).toEqual([]);
  resumeMatch(db, match.id, T0 + 10 * MIN); // 3 minutes de pause
  expect(minutes(T0 + 10 * MIN)).toEqual([13, 18]);
  expect(planKeeperAlerts(details(), { endWhistle: false, vibrations: false }, T0)).toEqual([]);

  const half = setup(5, true);
  expect(planKeeperAlerts(half.details(), prefs, T0).map((p) => (p.at - T0) / MIN)).toEqual([5]);
});

test('revanche et sauvegarde gardent le rythme', () => {
  const { db, match, details } = setup(8);
  finishExpiredMatch(db, match.id, T0 + 20 * MIN);
  const other = createTestDb();
  importBackup(other, parseBackup(JSON.stringify(exportBackup(db, T0))));
  expect(getMatchDetails(other, match.id)).toEqual(details());
  expect(createRematch(db, match.id, T0 + 30 * MIN).keeperMinutes).toBe(8);
});
