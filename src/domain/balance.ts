import type { Career } from './career';
import type { TeamSide } from './types';

/**
 * Équipes équilibrées selon les statistiques.
 *
 * Niveau d'un joueur = points par match (V 3, N 1) + la moitié de ses buts par match.
 * Pour ne pas juger un joueur sur un ou deux matchs, ses chiffres sont tirés vers la moyenne
 * du groupe comme s'il avait joué PRIOR_MATCHES matchs « moyens » de plus. Un joueur sans
 * match terminé a donc exactement le niveau moyen.
 */
export const PRIOR_MATCHES = 3;
export const GOAL_WEIGHT = 0.5;

/** Valeurs de départ quand personne n'a encore joué. */
const DEFAULT_AVERAGES = { pointsPerMatch: 1.5, goalsPerMatch: 0.5 };

export interface GroupAverages {
  pointsPerMatch: number;
  goalsPerMatch: number;
}

export function groupAverages(careers: readonly Career[]): GroupAverages {
  const played = careers.filter((c) => c.matches > 0);
  if (played.length === 0) return DEFAULT_AVERAGES;
  const mean = (f: (c: Career) => number) => played.reduce((s, c) => s + f(c), 0) / played.length;
  return {
    pointsPerMatch: mean((c) => c.points / c.matches),
    goalsPerMatch: mean((c) => c.goals / c.matches),
  };
}

export function playerRating(career: Career | undefined, avg: GroupAverages): number {
  const matches = career?.matches ?? 0;
  const points = career?.points ?? 0;
  const goals = career?.goals ?? 0;
  const ppm = (points + PRIOR_MATCHES * avg.pointsPerMatch) / (matches + PRIOR_MATCHES);
  const gpm = (goals + PRIOR_MATCHES * avg.goalsPerMatch) / (matches + PRIOR_MATCHES);
  return ppm + GOAL_WEIGHT * gpm;
}

export interface BalanceResult {
  /** Équipe de chaque joueur, dans l'ordre des niveaux reçus. */
  teams: TeamSide[];
  /** Somme des niveaux de chaque équipe. */
  strength: Record<TeamSide, number>;
}

/** Au-delà, on ne teste plus toutes les répartitions possibles (trop nombreuses). */
const EXHAUSTIVE_MAX = 16;
/** Deux répartitions dont l'écart diffère de moins que ça sont jugées aussi bonnes. */
const TOLERANCE = 0.05;

/**
 * Répartit les joueurs en deux équipes de même taille (à un joueur près) dont les niveaux
 * cumulés sont les plus proches possible. Parmi les répartitions aussi bonnes, une est tirée
 * au hasard : appuyer de nouveau propose une autre composition équilibrée.
 */
export function balanceTeams(ratings: readonly number[], random: () => number = Math.random): BalanceResult {
  const n = ratings.length;
  const total = ratings.reduce((s, r) => s + r, 0);
  const smallSize = Math.floor(n / 2);

  let smallTeam: number[];
  if (n <= EXHAUSTIVE_MAX) {
    const candidates: { members: number[]; gap: number }[] = [];
    let best = Infinity;
    forEachCombination(n, smallSize, (members) => {
      const sum = members.reduce((s, i) => s + ratings[i], 0);
      const gap = Math.abs(total - 2 * sum);
      if (gap < best - TOLERANCE) {
        best = gap;
      }
      if (gap <= best + TOLERANCE) candidates.push({ members: [...members], gap });
    });
    const good = candidates.filter((c) => c.gap <= best + TOLERANCE);
    smallTeam = good[Math.floor(random() * good.length)]?.members ?? [];
  } else {
    smallTeam = greedySmallTeam(ratings, smallSize, random);
  }

  // Équipe A ou B pour le petit groupe : au hasard, pour varier.
  const smallSide: TeamSide = random() < 0.5 ? 'A' : 'B';
  const bigSide: TeamSide = smallSide === 'A' ? 'B' : 'A';
  const inSmall = new Set(smallTeam);
  const teams = ratings.map((_, i) => (inSmall.has(i) ? smallSide : bigSide));
  const strength = { A: 0, B: 0 };
  teams.forEach((t, i) => (strength[t] += ratings[i]));
  return { teams, strength };
}

/** Appelle `visit` pour chaque groupe de `k` indices parmi 0..n-1 (le tableau est réutilisé). */
function forEachCombination(n: number, k: number, visit: (members: number[]) => void) {
  const members: number[] = [];
  const walk = (start: number) => {
    if (members.length === k) {
      visit(members);
      return;
    }
    for (let i = start; i <= n - (k - members.length); i++) {
      members.push(i);
      walk(i + 1);
      members.pop();
    }
  };
  walk(0);
}

/** Grands groupes : du plus fort au plus faible, chacun va dans l'équipe la moins forte. */
function greedySmallTeam(ratings: readonly number[], smallSize: number, random: () => number): number[] {
  const order = ratings.map((r, i) => ({ r, i, tie: random() })).sort((a, b) => b.r - a.r || a.tie - b.tie);
  const bigSize = ratings.length - smallSize;
  const small: number[] = [];
  let smallSum = 0;
  let bigCount = 0;
  let bigSum = 0;
  for (const { r, i } of order) {
    const smallFull = small.length >= smallSize;
    const bigFull = bigCount >= bigSize;
    if (!smallFull && (bigFull || smallSum <= bigSum)) {
      small.push(i);
      smallSum += r;
    } else {
      bigCount++;
      bigSum += r;
    }
  }
  return small;
}

/**
 * Écart de niveau entre les deux équipes, en pourcentage de la plus forte (0 % = parfait).
 * Les niveaux sont cumulés : à 5 contre 4, l'équipe à 4 reçoit des joueurs plus forts.
 */
export function strengthGap(strength: Record<TeamSide, number>): number {
  const strongest = Math.max(strength.A, strength.B);
  if (strongest <= 0) return 0;
  return Math.abs(strength.A - strength.B) / strongest;
}
