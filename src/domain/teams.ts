import type { TeamSide } from './types';
import { msg, t } from '@/i18n/i18n';

export const DEFAULT_TEAM_NAMES: Record<TeamSide, string> = { A: msg('Équipe A'), B: msg('Équipe B') };

export const TEAM_NAME_MAX_LENGTH = 16;

/** Équipe à attribuer à un nouveau joueur : celle qui en compte le moins (A en cas d'égalité). */
export function teamForNewPlayer(teams: readonly TeamSide[]): TeamSide {
  const a = teams.filter((t) => t === 'A').length;
  const b = teams.length - a;
  return b < a ? 'B' : 'A';
}

/**
 * Répartit aléatoirement les joueurs en deux équipes équilibrées
 * (écart d'au plus un joueur). Renvoie l'équipe de chaque joueur, dans l'ordre.
 */
export function shuffleTeams(count: number, random: () => number = Math.random): TeamSide[] {
  const indexes = Array.from({ length: count }, (_, i) => i);
  for (let i = indexes.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [indexes[i], indexes[j]] = [indexes[j], indexes[i]];
  }
  const result: TeamSide[] = new Array(count);
  const firstTeam: TeamSide = random() < 0.5 ? 'A' : 'B';
  indexes.forEach((playerIndex, order) => {
    const even = order % 2 === 0;
    result[playerIndex] = even ? firstTeam : firstTeam === 'A' ? 'B' : 'A';
  });
  return result;
}

export interface TeamsCheck {
  ok: boolean;
  countA: number;
  countB: number;
}

/** Il faut au moins un joueur dans chaque équipe pour lancer un match. */
export function checkTeams(teams: readonly TeamSide[]): TeamsCheck {
  const countA = teams.filter((t) => t === 'A').length;
  const countB = teams.length - countA;
  return { ok: countA >= 1 && countB >= 1, countA, countB };
}

export function cleanTeamName(raw: string, side: TeamSide): string {
  const value = raw.trim().replace(/\s+/g, ' ').slice(0, TEAM_NAME_MAX_LENGTH);
  return value.length > 0 ? value : t(DEFAULT_TEAM_NAMES[side]);
}
