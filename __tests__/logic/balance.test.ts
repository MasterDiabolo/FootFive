import { balanceTeams, groupAverages, playerRating, PRIOR_MATCHES, strengthGap } from '@/domain/balance';
import type { Career } from '@/domain/career';
import { balancePlayers, emptyDraft, lineupSignature, type Draft } from '@/features/newMatch/draft';

/** Générateur pseudo-aléatoire reproductible. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}

const career = (c: Partial<Career>): Career => ({
  playerId: 'x',
  nickname: 'x',
  matches: 0,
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

/** Meilleur écart possible, par force brute sur toutes les répartitions. */
function bestGap(ratings: number[]): number {
  const n = ratings.length;
  const total = ratings.reduce((s, r) => s + r, 0);
  let best = Infinity;
  for (let mask = 0; mask < 1 << n; mask++) {
    let count = 0;
    let sum = 0;
    for (let i = 0; i < n; i++) if (mask & (1 << i)) (count++, (sum += ratings[i]));
    if (count === Math.floor(n / 2)) best = Math.min(best, Math.abs(total - 2 * sum));
  }
  return best;
}

describe('niveau d’un joueur', () => {
  const avg = { pointsPerMatch: 1.5, goalsPerMatch: 1 };

  it('un joueur sans match a le niveau moyen', () => {
    expect(playerRating(undefined, avg)).toBeCloseTo(1.5 + 0.5 * 1);
    expect(playerRating(career({}), avg)).toBeCloseTo(2);
  });

  it('les chiffres sont tirés vers la moyenne quand il y a peu de matchs', () => {
    const oneWin = playerRating(career({ matches: 1, points: 3, goals: 2 }), avg);
    const tenWins = playerRating(career({ matches: 10, points: 30, goals: 20 }), avg);
    expect(oneWin).toBeCloseTo((3 + PRIOR_MATCHES * 1.5) / 4 + 0.5 * ((2 + PRIOR_MATCHES) / 4));
    expect(oneWin).toBeGreaterThan(2);
    expect(tenWins).toBeGreaterThan(oneWin);
    const tenLosses = playerRating(career({ matches: 10, points: 0, goals: 0 }), avg);
    expect(tenLosses).toBeLessThan(2);
  });

  it('moyennes du groupe, ou valeurs de départ si personne n’a joué', () => {
    expect(groupAverages([])).toEqual({ pointsPerMatch: 1.5, goalsPerMatch: 0.5 });
    expect(
      groupAverages([
        career({ matches: 2, points: 6, goals: 2 }),
        career({ matches: 1, points: 0, goals: 0 }),
      ]),
    ).toEqual({ pointsPerMatch: 1.5, goalsPerMatch: 0.5 });
  });
});

describe('équipes équilibrées', () => {
  it.each([2, 3, 4, 5, 7, 10, 11])('%i joueurs : tailles à un près et meilleur écart possible', (n) => {
    const random = seeded(n);
    for (let round = 0; round < 20; round++) {
      const ratings = Array.from({ length: n }, () => Math.round(random() * 40) / 10);
      const { teams, strength } = balanceTeams(ratings, random);
      const a = teams.filter((t) => t === 'A').length;
      expect(Math.abs(a - (n - a))).toBeLessThanOrEqual(1);
      expect(strength.A + strength.B).toBeCloseTo(ratings.reduce((s, r) => s + r, 0));
      expect(Math.abs(strength.A - strength.B)).toBeLessThanOrEqual(bestGap(ratings) + 0.05 + 1e-9);
    }
  });

  it('sépare les deux meilleurs joueurs', () => {
    const { teams } = balanceTeams([5, 5, 1, 1], seeded(1));
    expect(teams[0]).not.toBe(teams[1]);
  });

  it('propose des compositions différentes quand plusieurs sont aussi bonnes', () => {
    const random = seeded(3);
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) seen.add(balanceTeams([2, 2, 2, 2, 2, 2], random).teams.join(''));
    expect(seen.size).toBeGreaterThan(5);
  });

  it('reste correct au-delà de 16 joueurs (répartition gloutonne)', () => {
    const ratings = Array.from({ length: 20 }, (_, i) => 1 + (i % 7) * 0.3);
    const { teams, strength } = balanceTeams(ratings, seeded(9));
    expect(teams.filter((t) => t === 'A').length).toBe(10);
    expect(strengthGap(strength)).toBeLessThan(0.05);
  });

  it('calcule l’écart en pourcentage de l’équipe la plus forte', () => {
    expect(strengthGap({ A: 10, B: 9 })).toBeCloseTo(0.1);
    expect(strengthGap({ A: 0, B: 0 })).toBe(0);
  });

  it('s’applique au brouillon du match, sans toucher aux joueurs ni aux noms d’équipes', () => {
    const draft: Draft = {
      ...emptyDraft(),
      teamNames: { A: 'Verts', B: 'Rouges' },
      players: ['Ana', 'Bilal', 'Seb', 'Zak'].map((nickname, i) => ({ key: `k${i}`, nickname, team: 'A' })),
    };
    const levels: Record<string, number> = { Ana: 5, Bilal: 5, Seb: 1, Zak: 1 };
    const { draft: balanced, strength } = balancePlayers(draft, (n) => levels[n], seeded(2));
    expect(balanced.teamNames).toEqual(draft.teamNames);
    expect(balanced.players.map((p) => p.nickname)).toEqual(['Ana', 'Bilal', 'Seb', 'Zak']);
    const team = (n: string) => balanced.players.find((p) => p.nickname === n)!.team;
    expect(team('Ana')).not.toBe(team('Bilal'));
    expect(strength).toEqual({ A: 6, B: 6 });
    expect(lineupSignature(balanced)).not.toBe(lineupSignature(draft));
  });
});
