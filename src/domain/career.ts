import type { TeamSide } from './types';
import { getLanguage, locale, msg, t } from '@/i18n/i18n';

/** Ce qu'un joueur a vécu dans un match terminé. */
export interface PlayerMatchRecord {
  matchId: string;
  playerId: string;
  nickname: string;
  startedAt: number;
  team: TeamSide;
  teamName: string;
  opponentName: string;
  scoreFor: number;
  scoreAgainst: number;
  /** Buts marqués pour son équipe (les buts contre son camp n'y sont pas). */
  goals: number;
  ownGoals: number;
  assists: number;
  fouls: number;
  yellowCards: number;
  redCards: number;
  /** Homme du match choisi par les joueurs pour ce match, ou null. */
  mvpVote: string | null;
}

export type MatchResult = 'win' | 'draw' | 'loss';

export const resultOf = (r: Pick<PlayerMatchRecord, 'scoreFor' | 'scoreAgainst'>): MatchResult =>
  r.scoreFor > r.scoreAgainst ? 'win' : r.scoreFor < r.scoreAgainst ? 'loss' : 'draw';

export const RESULT_LETTER: Record<MatchResult, string> = { win: msg('V'), draw: msg('N'), loss: msg('D') };
export const RESULT_LABEL: Record<MatchResult, string> = {
  win: msg('Victoire'),
  draw: msg('Match nul'),
  loss: msg('Défaite'),
};

/** Points du classement général, comme au football : victoire 3, nul 1, défaite 0. */
export const POINTS: Record<MatchResult, number> = { win: 3, draw: 1, loss: 0 };

export interface Career {
  playerId: string;
  nickname: string;
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  goals: number;
  ownGoals: number;
  assists: number;
  fouls: number;
  yellowCards: number;
  redCards: number;
  points: number;
  /** Buts par match joué. */
  goalsPerMatch: number;
  /** Part des matchs gagnés, entre 0 et 1. */
  winRate: number;
  /** Le plus de buts marqués dans un seul match. */
  bestMatchGoals: number;
  /** Résultats des derniers matchs, du plus récent au plus ancien (5 au plus). */
  form: MatchResult[];
}

/** Bilan d'un joueur à partir de ses matchs (dans n'importe quel ordre). */
export function computeCareer(
  playerId: string,
  nickname: string,
  records: readonly PlayerMatchRecord[],
): Career {
  const sorted = [...records].sort((a, b) => b.startedAt - a.startedAt);
  const results = sorted.map(resultOf);
  const count = (r: MatchResult) => results.filter((x) => x === r).length;
  const wins = count('win');
  const draws = count('draw');
  const losses = count('loss');
  const total = (of: (r: PlayerMatchRecord) => number) => sorted.reduce((sum, r) => sum + of(r), 0);
  const goals = total((r) => r.goals);
  const matches = sorted.length;
  return {
    playerId,
    nickname,
    matches,
    wins,
    draws,
    losses,
    goals,
    ownGoals: total((r) => r.ownGoals),
    assists: total((r) => r.assists),
    fouls: total((r) => r.fouls),
    yellowCards: total((r) => r.yellowCards),
    redCards: total((r) => r.redCards),
    points: wins * POINTS.win + draws * POINTS.draw,
    goalsPerMatch: matches === 0 ? 0 : goals / matches,
    winRate: matches === 0 ? 0 : wins / matches,
    bestMatchGoals: sorted.reduce((best, r) => Math.max(best, r.goals), 0),
    form: results.slice(0, 5),
  };
}

/** Regroupe les matchs par joueur et calcule le bilan de chacun. */
export function computeCareers(records: readonly PlayerMatchRecord[]): Career[] {
  const byPlayer = new Map<string, PlayerMatchRecord[]>();
  for (const r of records) {
    const list = byPlayer.get(r.playerId);
    if (list) list.push(r);
    else byPlayer.set(r.playerId, [r]);
  }
  return [...byPlayer.entries()].map(([id, list]) => {
    // Le surnom le plus récent est celui affiché.
    const latest = list.reduce((a, b) => (b.startedAt > a.startedAt ? b : a));
    return computeCareer(id, latest.nickname, list);
  });
}

export interface Ranked<T> {
  rank: number;
  item: T;
}

const byName = (a: Career, b: Career) => a.nickname.localeCompare(b.nickname, 'fr', { sensitivity: 'base' });

/** Attribue les rangs : deux joueurs à égalité sur la clé partagent le même rang (1, 1, 3…). */
function rankBy(sorted: Career[], key: (c: Career) => string): Ranked<Career>[] {
  const out: Ranked<Career>[] = [];
  sorted.forEach((item, i) => {
    const prev = out[i - 1];
    out.push({ item, rank: prev && key(prev.item) === key(item) ? prev.rank : i + 1 });
  });
  return out;
}

/** Classement des buteurs : buts, puis moyenne par match (moins de matchs = mieux), puis nom. */
export function rankScorers(careers: readonly Career[]): Ranked<Career>[] {
  const sorted = [...careers].sort(
    (a, b) => b.goals - a.goals || b.goalsPerMatch - a.goalsPerMatch || byName(a, b),
  );
  return rankBy(sorted, (c) => `${c.goals}`);
}

/** Classement des passeurs : passes décisives, puis moins de matchs, puis nom. */
export function rankAssists(careers: readonly Career[]): Ranked<Career>[] {
  const sorted = [...careers].sort((a, b) => b.assists - a.assists || a.matches - b.matches || byName(a, b));
  return rankBy(sorted, (c) => `${c.assists}`);
}

/**
 * Classement général : points (V 3, N 1, D 0), puis taux de victoire, puis buts, puis nom.
 * Deux joueurs partagent un rang s'ils ont les mêmes points et le même taux de victoire.
 */
export function rankGeneral(careers: readonly Career[]): Ranked<Career>[] {
  const sorted = [...careers].sort(
    (a, b) => b.points - a.points || b.winRate - a.winRate || b.goals - a.goals || byName(a, b),
  );
  return rankBy(sorted, (c) => `${c.points}/${c.winRate}`);
}

/** Meilleurs buteurs (plusieurs en cas d'égalité) ; vide si personne n'a marqué. */
export function topScorers(careers: readonly Career[]): Career[] {
  const best = Math.max(0, ...careers.map((c) => c.goals));
  if (best === 0) return [];
  return careers.filter((c) => c.goals === best).sort(byName);
}

export const formatPercent = (rate: number) => t('{n} %', { n: Math.round(rate * 100) });

export const formatAverage = (value: number) =>
  value.toLocaleString(locale(), { minimumFractionDigits: 0, maximumFractionDigits: 1 });

/** « Ana », « Ana et Bilal », « Ana, Bilal et Seb ». */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return t('{names} et {last}', { names: names.slice(0, -1).join(', '), last: names[names.length - 1] });
}

export function ordinal(rank: number): string {
  if (getLanguage() === 'fr') return rank === 1 ? '1er' : `${rank}e`;
  const lastTwo = rank % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${rank}th`;
  return `${rank}${['th', 'st', 'nd', 'rd'][rank % 10] ?? 'th'}`;
}
