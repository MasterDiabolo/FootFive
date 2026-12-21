import { exportBackup, importBackup, parseBackup } from '@/data/backupRepository';
import { addEvent } from '@/data/eventRepository';
import { addGoal, setAssist } from '@/data/goalRepository';
import { createMatch, finishMatchManually, getMatchDetails, setMatchMvp } from '@/data/matchRepository';
import { getGlobalStats, getPlayerProfile, getTrophiesWonIn } from '@/data/statsRepository';
import { goalEvolution } from '@/domain/evolution';
import { matchMvps } from '@/domain/mvp';
import { buildShareCard } from '@/domain/shareCard';
import { buildShareText } from '@/domain/shareText';
import { TROPHIES } from '@/domain/trophies';

import { createTestDb } from '../helpers/testDb';

const MIN = 60_000;
const T0 = 1_800_000_000_000;
type Side = 'A' | 'B';
/** [buteur, équipe qui marque, passeur] */
type GoalSpec = [string, Side, string?];

function world() {
  const db = createTestDb();
  let n = 0;
  /** `a` et `b` : joueurs de chaque équipe. */
  const play = (a: string[], b: string[], goals: GoalSpec[] = [], end = true) => {
    const start = T0 + n++ * 1000 * MIN;
    const { id } = createMatch(
      db,
      {
        durationMinutes: 40,
        teamNames: { A: 'Verts', B: 'Rouges' },
        players: [
          ...a.map((nickname) => ({ nickname, team: 'A' as const })),
          ...b.map((nickname) => ({ nickname, team: 'B' as const })),
        ],
      },
      start,
    );
    const pid = (name: string) => getMatchDetails(db, id)!.players.find((p) => p.nickname === name)!.playerId;
    goals.forEach(([name, team, assist], i) => {
      const at = start + (i + 1) * MIN;
      const goal = addGoal(
        db,
        { matchId: id, playerId: pid(name), team, elapsedMs: (i + 1) * MIN, recordedAt: at },
        at,
      );
      if (assist) setAssist(db, goal.id, pid(assist), at);
    });
    const card = (name: string, kind: 'foul' | 'yellow' | 'red') =>
      addEvent(
        db,
        { matchId: id, playerId: pid(name), kind, elapsedMs: 1, recordedAt: start + 20 * MIN },
        start + 20 * MIN,
      );
    if (end) finishMatchManually(db, id, start + 30 * MIN);
    const mvps = () => matchMvps(getMatchDetails(db, id)!).map((p) => p.nickname);
    return { id, pid, mvps, card, finish: () => finishMatchManually(db, id, start + 30 * MIN) };
  };
  return { db, play };
}

describe('homme du match', () => {
  it('calcul : buts, passes, victoire, cartons ; vide sans but', () => {
    const { play } = world();
    // Ana : 2 buts + victoire = 8 ; Cleo : 2 passes + victoire = 6 ; Bilal : 1 but = 3
    const win: GoalSpec[] = [
      ['Ana', 'A', 'Cleo'],
      ['Ana', 'A', 'Cleo'],
      ['Bilal', 'B'],
    ];
    expect(play(['Ana', 'Cleo'], ['Bilal'], win).mvps()).toEqual(['Ana']);
    expect(play(['Ana'], ['Bilal']).mvps()).toEqual([]);
    // Un but contre son camp ne désigne personne.
    expect(play(['Ana'], ['Bilal'], [['Bilal', 'A']]).mvps()).toEqual([]);
    const carded = play(['Ana', 'Cleo'], ['Bilal'], win, false);
    expect(carded.mvps()).toEqual([]); // match pas fini
    carded.card('Ana', 'red');
    carded.finish();
    expect(carded.mvps()).toEqual(['Cleo']);
  });

  it('égalité : le vainqueur d’abord, puis ex æquo', () => {
    const { play } = world();
    expect(
      play(
        ['Ana', 'Cleo'],
        ['Bilal'],
        [
          ['Ana', 'A'],
          ['Cleo', 'A'],
        ],
      ).mvps(),
    ).toEqual(['Ana', 'Cleo']);
    expect(
      play(
        ['Ana'],
        ['Bilal'],
        [
          ['Ana', 'A'],
          ['Bilal', 'B'],
        ],
      ).mvps(),
    ).toEqual(['Ana', 'Bilal']);
  });

  it('choix des joueurs : prioritaire, annulable, limité aux participants, sauvegardé et partagé', () => {
    const { db, play } = world();
    const m = play(['Ana'], ['Bilal'], [['Ana', 'A']]);
    const other = play(['Zoe'], ['Yan']);
    setMatchMvp(db, m.id, m.pid('Bilal'));
    expect(m.mvps()).toEqual(['Bilal']);
    expect(() => setMatchMvp(db, m.id, other.pid('Zoe'))).toThrow('ne participe pas');
    const details = getMatchDetails(db, m.id)!;
    expect(buildShareText(details, MIN)).toContain('⭐ Homme du match : Bilal');
    expect(buildShareCard(details, MIN).mvp).toBe('Bilal');
    const copy = createTestDb();
    importBackup(copy, parseBackup(JSON.stringify(exportBackup(db, T0))));
    expect(getMatchDetails(copy, m.id)).toEqual(details);
    expect(getGlobalStats(copy)).toEqual(getGlobalStats(db));
    setMatchMvp(db, m.id, null);
    expect(m.mvps()).toEqual(['Ana']);
  });
});

it('duos : même équipe seulement, classés par victoires ensemble', () => {
  const { db, play } = world();
  play(['Ana', 'Cleo'], ['Bilal', 'Dan'], [['Ana', 'A']]);
  play(['Ana', 'Cleo'], ['Bilal', 'Dan'], [['Ana', 'A']]);
  play(['Ana', 'Dan'], ['Bilal', 'Cleo'], [['Dan', 'A']]);
  play(['Ana', 'Cleo'], ['Bilal', 'Dan'], [['Bilal', 'B']]);
  const { duos } = getGlobalStats(db);
  expect(duos.map((d) => [d.players.map((p) => p.nickname).join('+'), d.wins, d.matches])).toEqual([
    ['Ana+Cleo', 2, 3],
    ['Ana+Dan', 1, 1],
    ['Bilal+Dan', 1, 3],
    ['Bilal+Cleo', 0, 1],
  ]);
});

it('passeurs, cartons, évolution et trophées d’un joueur', () => {
  const { db, play } = world();
  play(['Ana', 'Cleo'], ['Bilal'], [['Ana', 'A', 'Cleo']]);
  play(['Ana', 'Cleo'], ['Bilal']);
  play(['Ana', 'Cleo'], ['Bilal'], [['Ana', 'A']]);
  play(['Ana', 'Cleo'], ['Bilal'], [['Ana', 'A']]);
  const last = play(
    ['Ana', 'Cleo'],
    ['Bilal'],
    [
      ['Ana', 'A'],
      ['Ana', 'A', 'Cleo'],
      ['Ana', 'A'],
    ],
    false,
  );
  last.card('Ana', 'yellow');
  last.card('Ana', 'foul');
  last.finish();

  const stats = getGlobalStats(db);
  expect(stats.passers[0]).toMatchObject({ rank: 1, item: { nickname: 'Cleo', assists: 2, goals: 0 } });
  const ana = getPlayerProfile(db, last.pid('Ana'))!;
  expect(ana.career).toMatchObject({ yellowCards: 1, redCards: 0, fouls: 1, goals: 6 });
  expect(ana.mvpCount).toBe(4);
  expect(goalEvolution(ana.records).map((p) => [p.goals, p.average])).toEqual([
    [1, 1],
    [0, 0.5],
    [1, 2 / 3],
    [1, 0.75],
    [3, 1.2],
  ]);
  const trophy = (id: string) => ana.trophies.find((x) => x.trophy.id === id)!;
  expect(ana.trophies).toHaveLength(TROPHIES.length);
  expect(trophy('hat-trick').wonIn).toBe(last.id);
  // Le match nul du début coupe la série : elle repart de zéro et atteint 3 au dernier match.
  expect(trophy('streak-3').wonIn).toBe(last.id);
  expect(trophy('streak-5')).toMatchObject({ progress: 3, wonIn: null });
  expect(trophy('goals-10')).toMatchObject({ progress: 6, wonIn: null });
  const won = getTrophiesWonIn(db, last.id).map((x) => `${x.nickname} ${x.trophy.id}`);
  expect(won.sort()).toEqual(['Ana hat-trick', 'Ana streak-3', 'Cleo streak-3']);
});
