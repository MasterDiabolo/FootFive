import { msg } from '@/i18n/i18n';

import { resultOf, type PlayerMatchRecord } from './career';

/**
 * Trophées d'un joueur, recalculés à partir de ses matchs : rien n'est enregistré, et supprimer ou
 * restaurer un match met les trophées à jour tout seul.
 */

/** Ce que le joueur a accumulé, match après match. */
interface Progress {
  matches: number;
  goals: number;
  assists: number;
  mvps: number;
  /** Plus de buts dans un seul match. */
  bestGoals: number;
  streak: number;
  bestStreak: number;
}

export interface TrophyDefinition {
  id: string;
  icon: string;
  name: string;
  description: string;
  target: number;
  measure: (p: Progress) => number;
}

export const TROPHIES: readonly TrophyDefinition[] = [
  {
    id: 'first-goal',
    icon: '⚽',
    name: msg('Premier but'),
    description: msg('Marquer un premier but'),
    target: 1,
    measure: (p) => p.goals,
  },
  {
    id: 'hat-trick',
    icon: '🎩',
    name: msg('Triplé'),
    description: msg('3 buts dans un match'),
    target: 3,
    measure: (p) => p.bestGoals,
  },
  {
    id: 'five-goals',
    icon: '🖐️',
    name: msg('Quintuplé'),
    description: msg('5 buts dans un match'),
    target: 5,
    measure: (p) => p.bestGoals,
  },
  {
    id: 'streak-3',
    icon: '🔥',
    name: msg('En feu'),
    description: msg('3 victoires de suite'),
    target: 3,
    measure: (p) => p.bestStreak,
  },
  {
    id: 'streak-5',
    icon: '🚀',
    name: msg('Inarrêtable'),
    description: msg('5 victoires de suite'),
    target: 5,
    measure: (p) => p.bestStreak,
  },
  {
    id: 'mvp',
    icon: '⭐',
    name: msg('Homme du match'),
    description: msg('Homme du match une fois'),
    target: 1,
    measure: (p) => p.mvps,
  },
  {
    id: 'mvp-5',
    icon: '👑',
    name: msg('Patron'),
    description: msg('Homme du match 5 fois'),
    target: 5,
    measure: (p) => p.mvps,
  },
  {
    id: 'assists-5',
    icon: '👟',
    name: msg('Passeur'),
    description: msg('5 passes décisives'),
    target: 5,
    measure: (p) => p.assists,
  },
  {
    id: 'goals-10',
    icon: '🥅',
    name: msg('Buteur'),
    description: msg('10 buts au total'),
    target: 10,
    measure: (p) => p.goals,
  },
  {
    id: 'goals-50',
    icon: '💯',
    name: msg('Légende'),
    description: msg('50 buts au total'),
    target: 50,
    measure: (p) => p.goals,
  },
  {
    id: 'matches-10',
    icon: '📅',
    name: msg('Habitué'),
    description: msg('10 matchs joués'),
    target: 10,
    measure: (p) => p.matches,
  },
  {
    id: 'matches-50',
    icon: '🏟️',
    name: msg('Pilier'),
    description: msg('50 matchs joués'),
    target: 50,
    measure: (p) => p.matches,
  },
];

export interface PlayerTrophy {
  trophy: TrophyDefinition;
  /** Avancement, plafonné à l'objectif. */
  progress: number;
  /** Match pendant lequel il a été gagné, ou null. */
  wonIn: string | null;
}

/** `mvpMatches` : matchs où ce joueur est homme du match. */
export function computeTrophies(
  records: readonly PlayerMatchRecord[],
  mvpMatches: ReadonlySet<string>,
): PlayerTrophy[] {
  const p: Progress = { matches: 0, goals: 0, assists: 0, mvps: 0, bestGoals: 0, streak: 0, bestStreak: 0 };
  const won = new Map<string, string>();
  for (const r of [...records].sort((a, b) => a.startedAt - b.startedAt)) {
    p.matches += 1;
    p.goals += r.goals;
    p.assists += r.assists;
    p.bestGoals = Math.max(p.bestGoals, r.goals);
    p.streak = resultOf(r) === 'win' ? p.streak + 1 : 0;
    p.bestStreak = Math.max(p.bestStreak, p.streak);
    if (mvpMatches.has(r.matchId)) p.mvps += 1;
    for (const x of TROPHIES) {
      if (!won.has(x.id) && x.measure(p) >= x.target) won.set(x.id, r.matchId);
    }
  }
  return TROPHIES.map((trophy) => ({
    trophy,
    progress: Math.min(trophy.target, trophy.measure(p)),
    wonIn: won.get(trophy.id) ?? null,
  }));
}
