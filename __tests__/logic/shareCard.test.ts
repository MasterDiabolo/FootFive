import { buildShareCard } from '@/domain/shareCard';
import type { Goal, Match, MatchPlayer, TeamSide } from '@/domain/types';

const MIN = 60_000;
const players: MatchPlayer[] = [
  { matchId: 'm', playerId: 'k', nickname: 'Kylian', team: 'A', position: 0 },
  { matchId: 'm', playerId: 'me', nickname: 'Mehdi', team: 'A', position: 1 },
  { matchId: 'm', playerId: 'l', nickname: 'Lucas', team: 'B', position: 2 },
  { matchId: 'm', playerId: 'z', nickname: 'Zoé', team: 'B', position: 3 },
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

describe('image de partage', () => {
  it('regroupe les buts par buteur avec leurs minutes, csc à part', () => {
    const goals = [
      goal('k', 'A', 17 * MIN + 10_000), // 18'
      goal('k', 'A', 2 * MIN + 30_000), // 03'
      goal('l', 'B', 7 * MIN), // 08'
      goal('z', 'A', 30 * MIN), // 31', contre son camp de Zoé : compte pour les Verts
    ];
    const card = buildShareCard({ match, players, goals, events: [] }, 40 * MIN);
    expect(card.teams[0]).toEqual({
      side: 'A',
      name: 'Verts',
      score: 3,
      winner: true,
      scorers: [
        { name: 'Kylian', minutes: "03', 18'" },
        { name: 'Zoé (csc)', minutes: "31'" },
      ],
    });
    expect(card.teams[1]).toMatchObject({
      score: 1,
      winner: false,
      scorers: [{ name: 'Lucas', minutes: "08'" }],
    });
    expect(card.result).toBe('Victoire : Verts');
    expect(card.topScorer).toBe('Kylian · 2 buts');
    expect(card.facts).toBe('40 min · 4 buts · 4 joueurs');
    expect(card.date).toMatch(/décembre 2026/);
  });

  it('match nul, ex æquo et prolongation', () => {
    const goals = [goal('k', 'A', MIN), goal('l', 'B', 2 * MIN)];
    const card = buildShareCard(
      { match: { ...match, extraTimeMs: 5 * MIN }, players, goals, events: [] },
      45 * MIN,
    );
    expect(card.result).toBe('Match nul');
    expect(card.teams.map((t) => t.winner)).toEqual([false, false]);
    expect(card.topScorer).toBe('Kylian et Lucas · 1 but');
    expect(card.facts).toBe('45 min (dont 5 min de prolongation) · 2 buts · 4 joueurs');
  });

  it('sans but : pas de meilleur buteur', () => {
    const card = buildShareCard({ match, players, goals: [], events: [] }, 12 * MIN + 30_000);
    expect(card.topScorer).toBeNull();
    expect(card.teams.every((t) => t.scorers.length === 0)).toBe(true);
    expect(card.facts).toBe('12 min 30 s · 0 but · 4 joueurs');
  });
});
