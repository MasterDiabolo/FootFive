import { buildShareText } from '@/domain/shareText';
import { buildTimeline, matchOutcome, rankScorers, teamScore } from '@/domain/stats';
import type { Goal, Match, MatchPlayer, TeamSide } from '@/domain/types';

const MIN = 60_000;
const players: MatchPlayer[] = [
  { matchId: 'm', playerId: 'k', nickname: 'Kylian', team: 'A', position: 0 },
  { matchId: 'm', playerId: 'l', nickname: 'Lucas', team: 'B', position: 1 },
  { matchId: 'm', playerId: 'me', nickname: 'Mehdi', team: 'A', position: 2 },
  { matchId: 'm', playerId: 't', nickname: 'Thomas', team: 'B', position: 3 },
  { matchId: 'm', playerId: 'z', nickname: 'Zoé', team: 'B', position: 4 },
];
let n = 0;
const goal = (playerId: string, team: TeamSide, elapsedMs: number): Goal => ({
  id: `g${n++}`,
  matchId: 'm',
  playerId,
  team,
  elapsedMs,
  recordedAt: 1000 + elapsedMs,
  updatedAt: null,
  assistPlayerId: null,
});
const match: Match = {
  id: 'm',
  status: 'finished',
  plannedDurationMs: 40 * MIN,
  createdAt: 0,
  startedAt: Date.UTC(2026, 11, 20, 18, 0),
  endedAt: 0,
  elapsedBeforePauseMs: 40 * MIN,
  runningSince: null,
  playedDurationMs: 40 * MIN,
  endReason: 'timer',
  teamAName: 'Verts',
  teamBName: 'Blancs',
  extraTimeMs: 0,
  halfTime: 'none',
  keeperMinutes: 0,
  mvpPlayerId: null,
  photoFile: null,
};

// Ordre d'insertion volontairement mélangé
const goals = [
  goal('k', 'A', 17 * MIN + 10_000), // 18'
  goal('k', 'A', 2 * MIN + 30_000), // 03'
  goal('me', 'A', 11 * MIN), // 12'
  goal('l', 'B', 7 * MIN + 5_000), // 08'
  goal('k', 'A', 24 * MIN + 1_000), // 25'
];

describe('classement des buteurs', () => {
  it('trie par nombre de buts décroissant et inclut les joueurs sans but', () => {
    const ranking = rankScorers(players, goals);
    expect(ranking.map((r) => [r.nickname, r.goals])).toEqual([
      ['Kylian', 3],
      ['Lucas', 1],
      ['Mehdi', 1],
      ['Thomas', 0],
      ['Zoé', 0],
    ]);
  });

  it('place les ex æquo au même rang (1, 2, 2, 4, 4)', () => {
    expect(rankScorers(players, goals).map((r) => r.rank)).toEqual([1, 2, 2, 4, 4]);
  });

  it('ne compte pas un but contre son camp au buteur, mais bien à l’équipe adverse', () => {
    const withOwnGoal = [...goals, goal('t', 'A', 30 * MIN)]; // Thomas (B) marque pour A
    const thomas = rankScorers(players, withOwnGoal).find((r) => r.playerId === 't')!;
    expect(thomas.goals).toBe(0);
    expect(thomas.ownGoals).toBe(1);
    expect(teamScore(withOwnGoal)).toEqual({ A: 5, B: 1 });
  });
});

describe('score et historique', () => {
  it('calcule le score et le vainqueur', () => {
    expect(teamScore(goals)).toEqual({ A: 4, B: 1 });
    expect(matchOutcome(goals)).toBe('A');
    expect(matchOutcome([])).toBe('draw');
  });

  it('construit l’historique chronologique avec les buts cumulés', () => {
    const t = buildTimeline(match, players, goals);
    expect(t.map((r) => [r.minute, r.nickname, r.playerTotal])).toEqual([
      [3, 'Kylian', 1],
      [8, 'Lucas', 1],
      [12, 'Mehdi', 1],
      [18, 'Kylian', 2],
      [25, 'Kylian', 3],
    ]);
    expect(t.map((r) => `${r.score.A}-${r.score.B}`)).toEqual(['1-0', '1-1', '2-1', '3-1', '4-1']);
  });

  it('produit un texte de partage lisible', () => {
    const text = buildShareText({ match, players, goals, events: [] }, 40 * MIN);
    expect(text).toContain('Verts 4 – 1 Blancs');
    expect(text).toContain('Victoire : Verts');
    expect(text).toContain('1. Kylian (Verts) : 3 buts');
    expect(text).toContain('2. Lucas (Blancs) : 1 but');
    expect(text).toContain('2. Mehdi (Verts) : 1 but');
    expect(text).toContain("03' – Kylian · 1-0");
    expect(text).toContain('40 min jouées sur 40 min');
  });
});
