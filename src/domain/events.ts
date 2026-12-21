import { msg } from '@/i18n/i18n';

import { footballMinute } from './minute';
import type { EventKind, Match, MatchEvent, MatchPlayer, TeamSide } from './types';

/** Fautes et cartons. Ils sont seulement notés : aucun effet sur le score ni sur les équipes. */

export const EVENT_KINDS: readonly EventKind[] = ['foul', 'yellow', 'red'];

export const EVENT_LABEL: Record<EventKind, string> = {
  foul: msg('Faute'),
  yellow: msg('Carton jaune'),
  red: msg('Carton rouge'),
};

export const EVENT_ICON: Record<EventKind, string> = { foul: '⚠️', yellow: '🟨', red: '🟥' };

export interface EventRow {
  event: MatchEvent;
  minute: number;
  nickname: string;
  team: TeamSide;
}

/** Fautes et cartons dans l'ordre du match. */
export function buildEventRows(
  match: Pick<Match, 'plannedDurationMs'>,
  players: readonly MatchPlayer[],
  events: readonly MatchEvent[],
): EventRow[] {
  const byId = new Map(players.map((p) => [p.playerId, p]));
  return [...events]
    .sort((a, b) => a.elapsedMs - b.elapsedMs || a.recordedAt - b.recordedAt)
    .map((event) => ({
      event,
      minute: footballMinute(event.elapsedMs, match.plannedDurationMs),
      nickname: byId.get(event.playerId)?.nickname ?? '?',
      team: byId.get(event.playerId)?.team ?? 'A',
    }));
}

/** Fautes de chaque équipe. Un carton sanctionne une faute déjà notée ou non : il n'en ajoute pas. */
export function teamFouls(rows: readonly EventRow[]): Record<TeamSide, number> {
  const count = (team: TeamSide) => rows.filter((r) => r.event.kind === 'foul' && r.team === team).length;
  return { A: count('A'), B: count('B') };
}
