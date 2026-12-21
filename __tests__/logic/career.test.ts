import { addGoal, captureGoalMoment } from '@/data/goalRepository';
import { createMatch, finishMatchManually, getMatchDetails } from '@/data/matchRepository';
import { getGlobalStats, getPlayerProfile } from '@/data/statsRepository';
import type { Db } from '@/data/db';
import {
  computeCareer,
  formatAverage,
  formatPercent,
  joinNames,
  ordinal,
  rankGeneral,
  rankScorers,
  topScorers,
  type Career,
  type PlayerMatchRecord,
} from '@/domain/career';
import type { TeamSide } from '@/domain/types';

import { createTestDb } from '../helpers/testDb';

const MIN = 60_000;
const T0 = 1_766_246_400_000;

const rec = (
  startedAt: number,
  scoreFor: number,
  scoreAgainst: number,
  goals = 0,
  ownGoals = 0,
): PlayerMatchRecord => ({
  matchId: `m${startedAt}`,
  playerId: 'p1',
  nickname: 'Ana',
  startedAt,
  team: 'A',
  teamName: 'Verts',
  opponentName: 'Rouges',
  scoreFor,
  scoreAgainst,
  goals,
  ownGoals,
  assists: 0,
  fouls: 0,
  yellowCards: 0,
  redCards: 0,
  mvpVote: null,
});

const career = (nickname: string, c: Partial<Career>): Career => ({
  playerId: nickname,
  nickname,
  matches: 1,
  wins: 0,
  draws: 0,
  losses: 0,
  goals: 0,
  ownGoals: 0,
  assists: 0,
  fouls: 0,
  yellowCards: 0,
  redCards: 0,
  points: 0,
  goalsPerMatch: 0,
  winRate: 0,
  bestMatchGoals: 0,
  form: [],
  ...c,
});

describe('bilan d’un joueur', () => {
  it('compte victoires, nuls, défaites, points, moyenne et record', () => {
    const c = computeCareer('p1', 'Ana', [
      rec(T0, 3, 1, 2), // victoire, 2 buts
      rec(T0 + 1, 1, 1, 0, 1), // nul, 1 contre son camp
      rec(T0 + 2, 0, 2), // défaite
      rec(T0 + 3, 2, 0, 1), // victoire
    ]);
    expect(c).toMatchObject({
      matches: 4,
      wins: 2,
      draws: 1,
      losses: 1,
      goals: 3,
      ownGoals: 1,
      points: 7,
      goalsPerMatch: 0.75,
      winRate: 0.5,
      bestMatchGoals: 2,
    });
    // forme : du plus récent au plus ancien
    expect(c.form).toEqual(['win', 'loss', 'draw', 'win']);
  });

  it('garde les 5 derniers résultats seulement, et un bilan vide sans match', () => {
    const records = [0, 1, 2, 3, 4, 5, 6].map((i) => rec(T0 + i, i === 6 ? 0 : 1, i === 6 ? 1 : 0));
    expect(computeCareer('p1', 'Ana', records).form).toEqual(['loss', 'win', 'win', 'win', 'win']);
    expect(computeCareer('p1', 'Ana', [])).toMatchObject({
      matches: 0,
      goalsPerMatch: 0,
      winRate: 0,
      form: [],
    });
  });
});

describe('classements', () => {
  const careers = [
    career('Bilal', { goals: 3, matches: 3, goalsPerMatch: 1, points: 3, winRate: 1 / 3 }),
    career('Ana', { goals: 3, matches: 2, goalsPerMatch: 1.5, points: 6, winRate: 1 }),
    career('Seb', { goals: 0, matches: 2, points: 6, winRate: 1 }),
    career('Zak', { goals: 1, matches: 2, goalsPerMatch: 0.5, points: 4, winRate: 0.5 }),
  ];

  it('buteurs : buts, puis moyenne ; égalité de buts = même rang', () => {
    expect(rankScorers(careers).map((r) => [r.rank, r.item.nickname])).toEqual([
      [1, 'Ana'],
      [1, 'Bilal'],
      [3, 'Zak'],
      [4, 'Seb'],
    ]);
  });

  it('général : points, puis taux de victoire, puis buts', () => {
    expect(rankGeneral(careers).map((r) => [r.rank, r.item.nickname])).toEqual([
      [1, 'Ana'],
      [1, 'Seb'], // mêmes points et même taux : même rang, départagés à l'affichage par les buts
      [3, 'Zak'],
      [4, 'Bilal'],
    ]);
  });

  it('meilleurs buteurs, avec égalités ; personne si aucun but', () => {
    expect(topScorers(careers).map((c) => c.nickname)).toEqual(['Ana', 'Bilal']);
    expect(topScorers([career('Seb', {})])).toEqual([]);
  });

  it('formate les nombres et les noms en français', () => {
    expect(formatPercent(2 / 3)).toBe('67 %');
    expect(formatAverage(1.25)).toBe('1,3');
    expect(formatAverage(2)).toBe('2');
    expect(joinNames(['Ana'])).toBe('Ana');
    expect(joinNames(['Ana', 'Bilal'])).toBe('Ana et Bilal');
    expect(joinNames(['Ana', 'Bilal', 'Seb'])).toBe('Ana, Bilal et Seb');
    expect(ordinal(1)).toBe('1er');
    expect(ordinal(3)).toBe('3e');
  });
});

describe('statistiques en base', () => {
  const teams = { A: 'Verts', B: 'Rouges' };
  const squad: { nickname: string; team: TeamSide }[] = [
    { nickname: 'Kylian', team: 'A' },
    { nickname: 'Lucas', team: 'B' },
    { nickname: 'Mehdi', team: 'A' },
    { nickname: 'Thomas', team: 'B' },
  ];

  /** Match terminé ; chaque but : [buteur, équipe qui en profite]. */
  function play(db: Db, start: number, goals: [string, TeamSide][]) {
    const { id } = createMatch(db, { durationMinutes: 40, teamNames: teams, players: squad }, start);
    goals.forEach(([name, team], i) => {
      const capture = captureGoalMoment(db, id, start + (i + 1) * MIN)!;
      const pid = getMatchDetails(db, id)!.players.find((p) => p.nickname === name)!.playerId;
      addGoal(db, { matchId: id, playerId: pid, team, ...capture }, start + (i + 1) * MIN + 1000);
    });
    finishMatchManually(db, id, start + 30 * MIN);
    return id;
  }

  it('calcule le bilan de chacun, y compris nuls et buts contre son camp', () => {
    const db = createTestDb();
    play(db, T0, [
      ['Kylian', 'A'],
      ['Kylian', 'A'],
      ['Lucas', 'B'],
    ]); // Verts 2-1
    play(db, T0 + 2 * 60 * MIN, [
      ['Lucas', 'B'],
      ['Mehdi', 'B'],
    ]); // 0-2, Mehdi contre son camp
    play(db, T0 + 4 * 60 * MIN, []); // 0-0
    // Un match en cours ne compte pas.
    createMatch(db, { durationMinutes: 40, teamNames: teams, players: squad }, T0 + 6 * 60 * MIN);

    const stats = getGlobalStats(db);
    const kylian = stats.careers.find((c) => c.nickname === 'Kylian')!;
    expect(kylian).toMatchObject({ matches: 3, wins: 1, draws: 1, losses: 1, goals: 2, points: 4 });
    expect(kylian.form).toEqual(['draw', 'loss', 'win']);
    const mehdi = stats.careers.find((c) => c.nickname === 'Mehdi')!;
    expect(mehdi).toMatchObject({ goals: 0, ownGoals: 1 });
    const lucas = stats.careers.find((c) => c.nickname === 'Lucas')!;
    expect(lucas).toMatchObject({ wins: 1, draws: 1, losses: 1, goals: 2, points: 4 });

    expect(stats.scorers.map((r) => [r.rank, r.item.nickname])).toEqual([
      [1, 'Kylian'],
      [1, 'Lucas'],
      [3, 'Mehdi'],
      [3, 'Thomas'],
    ]);
    expect(stats.general[0].item.points).toBe(4);
  });

  it('donne la fiche d’un joueur avec ses matchs du plus récent au plus ancien', () => {
    const db = createTestDb();
    const first = play(db, T0, [['Kylian', 'A']]);
    const second = play(db, T0 + 2 * 60 * MIN, [
      ['Thomas', 'B'],
      ['Kylian', 'A'],
      ['Kylian', 'A'],
    ]);
    const kylianId = getMatchDetails(db, first)!.players.find((p) => p.nickname === 'Kylian')!.playerId;

    const profile = getPlayerProfile(db, kylianId)!;
    expect(profile.career).toMatchObject({ matches: 2, wins: 2, goals: 3, bestMatchGoals: 2, winRate: 1 });
    expect(profile.records.map((r) => r.matchId)).toEqual([second, first]);
    expect(profile.records[0]).toMatchObject({
      teamName: 'Verts',
      opponentName: 'Rouges',
      scoreFor: 2,
      scoreAgainst: 1,
      goals: 2,
    });
    expect(profile).toMatchObject({ scorerRank: 1, generalRank: 1, playerCount: 4 });
    expect(getPlayerProfile(db, 'inconnu')).toBeUndefined();
  });
});
