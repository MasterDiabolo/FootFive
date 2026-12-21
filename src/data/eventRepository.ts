import type { EventKind, MatchEvent } from '@/domain/types';
import { t } from '@/i18n/i18n';

import type { Db } from './db';
import { assertPlayerInMatch, type GoalCapture } from './goalRepository';
import { newId } from './ids';
import { finishExpiredMatch, MatchError } from './matchRepository';

export interface AddEventInput extends GoalCapture {
  matchId: string;
  playerId: string;
  kind: EventKind;
}

/** Note une faute ou un carton, à l'instant où le bouton a été touché. Refusé après la fin du match. */
export function addEvent(db: Db, input: AddEventInput, now: number): MatchEvent {
  return db.transaction(() => {
    const match = finishExpiredMatch(db, input.matchId, now);
    if (match.status === 'finished' && (match.endedAt === null || input.recordedAt > match.endedAt)) {
      throw new MatchError(t('Le match est terminé : impossible d’ajouter une faute ou un carton.'));
    }
    assertPlayerInMatch(db, input.matchId, input.playerId);
    const event: MatchEvent = {
      id: newId(),
      matchId: input.matchId,
      playerId: input.playerId,
      kind: input.kind,
      elapsedMs: Math.min(Math.max(0, Math.round(input.elapsedMs)), match.plannedDurationMs),
      recordedAt: input.recordedAt,
    };
    db.run(
      `INSERT INTO match_events (id, match_id, player_id, kind, elapsed_ms, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [event.id, event.matchId, event.playerId, event.kind, event.elapsedMs, event.recordedAt],
    );
    return event;
  });
}

export function deleteEvent(db: Db, eventId: string): void {
  db.run('DELETE FROM match_events WHERE id = ?', [eventId]);
}
