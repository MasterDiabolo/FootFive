import type { Match, MatchPlayer, TeamSide } from './types';

/**
 * Gardien tournant : toutes les X minutes de jeu, le joueur suivant de chaque équipe passe au but,
 * dans l'ordre de la liste, en boucle. Tout est calculé à partir du temps de jeu : rien à
 * enregistrer, et une pause ou une fermeture de l'application ne décale rien.
 */

/** Rythmes proposés, en minutes (0 : pas de rappel). */
export const KEEPER_CHOICES = [0, 3, 5, 8, 10, 15] as const;

export interface KeeperState {
  /** Numéro du tour de garde, à partir de 0. */
  shift: number;
  /** Gardien actuel de chaque équipe. */
  keepers: Record<TeamSide, string>;
  /** Temps de jeu restant avant le prochain changement ; null s'il n'y en a plus avant la fin. */
  nextInMs: number | null;
}

type KeeperMatch = Pick<Match, 'keeperMinutes' | 'plannedDurationMs'>;

export const keeperIntervalMs = (match: Pick<Match, 'keeperMinutes'>) => match.keeperMinutes * 60_000;

/** Gardiens pendant le tour `shift`. */
export function keepersAt(players: readonly MatchPlayer[], shift: number): Record<TeamSide, string> {
  const of = (team: TeamSide) => {
    const list = players.filter((p) => p.team === team).sort((a, b) => a.position - b.position);
    return list.length === 0 ? '' : list[shift % list.length].nickname;
  };
  return { A: of('A'), B: of('B') };
}

/** null : pas de gardien tournant pour ce match, ou personne à faire tourner. */
export function keeperState(
  match: KeeperMatch,
  players: readonly MatchPlayer[],
  elapsedMs: number,
): KeeperState | null {
  const interval = keeperIntervalMs(match);
  if (interval <= 0 || !canRotate(players)) return null;
  // Au coup de sifflet final, on reste sur le dernier tour commencé.
  const last = Math.max(0, Math.ceil(match.plannedDurationMs / interval) - 1);
  const shift = Math.min(last, Math.floor(elapsedMs / interval));
  return {
    shift,
    keepers: keepersAt(players, shift),
    nextInMs: shift >= last ? null : (shift + 1) * interval - elapsedMs,
  };
}

/** Au moins une équipe a deux joueurs. */
export const canRotate = (players: readonly Pick<MatchPlayer, 'team'>[]) =>
  (['A', 'B'] as const).some((team) => players.filter((p) => p.team === team).length > 1);
