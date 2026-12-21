import type { PlayerMatchRecord } from './career';

export interface EvolutionPoint {
  matchId: string;
  startedAt: number;
  goals: number;
  /** Moyenne de buts par match depuis le premier match, ce match compris. */
  average: number;
}

/** Buts d'un joueur match après match, du plus ancien au plus récent. */
export function goalEvolution(records: readonly PlayerMatchRecord[]): EvolutionPoint[] {
  let total = 0;
  return [...records]
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((r, i) => {
      total += r.goals;
      return { matchId: r.matchId, startedAt: r.startedAt, goals: r.goals, average: total / (i + 1) };
    });
}
