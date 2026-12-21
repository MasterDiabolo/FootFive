import * as clock from '@/domain/clock';
import type { Goal, TeamSide } from '@/domain/types';
import { t } from '@/i18n/i18n';

import type { Db } from './db';
import { newId } from './ids';
import { finishExpiredMatch, getMatch, MatchError, toGoal, type GoalRow } from './matchRepository';

export interface GoalCapture {
  /** Temps de jeu figé au moment de l'appui sur BUT. */
  elapsedMs: number;
  /** Heure réelle de l'appui sur BUT. */
  recordedAt: number;
}

/**
 * Fige l'instant du but au moment de l'appui sur le bouton, avant le choix du buteur.
 * Renvoie null si le match est terminé (aucun nouveau but possible).
 */
export function captureGoalMoment(db: Db, matchId: string, now: number): GoalCapture | null {
  const match = finishExpiredMatch(db, matchId, now);
  if (match.status === 'finished') return null;
  return { elapsedMs: clock.elapsedMs(match, now), recordedAt: now };
}

export interface AddGoalInput extends GoalCapture {
  matchId: string;
  playerId: string;
  team: TeamSide;
}

/**
 * Enregistre un but. Refusé si l'appui sur BUT a eu lieu après la fin du match ;
 * accepté si le chrono a atteint zéro pendant le choix du buteur, puisque le but
 * a été déclaré avant la fin.
 */
export function addGoal(db: Db, input: AddGoalInput, now: number): Goal {
  return db.transaction(() => {
    const match = finishExpiredMatch(db, input.matchId, now);
    if (match.status === 'finished' && (match.endedAt === null || input.recordedAt > match.endedAt)) {
      throw new MatchError(t('Le match est terminé : impossible d’ajouter un but.'));
    }
    assertPlayerInMatch(db, input.matchId, input.playerId);
    const goal: Goal = {
      id: newId(),
      matchId: input.matchId,
      playerId: input.playerId,
      team: input.team,
      elapsedMs: Math.min(Math.max(0, Math.round(input.elapsedMs)), match.plannedDurationMs),
      recordedAt: input.recordedAt,
      updatedAt: null,
      assistPlayerId: null,
    };
    db.run(
      `INSERT INTO goals (id, match_id, player_id, team, elapsed_ms, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [goal.id, goal.matchId, goal.playerId, goal.team, goal.elapsedMs, goal.recordedAt],
    );
    return goal;
  });
}

/**
 * Corrige l'attribution d'un but (buteur et/ou équipe). La minute ne change pas.
 * La passe est gardée si elle reste possible (coéquipier du nouveau buteur), sinon retirée.
 */
export function updateGoal(
  db: Db,
  goalId: string,
  change: { playerId: string; team: TeamSide },
  now: number,
): void {
  const row = db.get<{ match_id: string }>('SELECT match_id FROM goals WHERE id = ?', [goalId]);
  if (!row) throw new MatchError(t('But introuvable.'));
  assertPlayerInMatch(db, row.match_id, change.playerId);
  db.transaction(() => {
    db.run('UPDATE goals SET player_id = ?, team = ?, updated_at = ? WHERE id = ?', [
      change.playerId,
      change.team,
      now,
      goalId,
    ]);
    const goal = requireGoal(db, goalId);
    if (goal.assistPlayerId !== null && !canAssist(db, goal, goal.assistPlayerId)) {
      db.run('UPDATE goals SET assist_player_id = NULL WHERE id = ?', [goalId]);
    }
  });
}

/** Ajoute, change ou retire (null) la passe décisive d'un but. */
export function setAssist(db: Db, goalId: string, assistPlayerId: string | null, now: number): void {
  const goal = requireGoal(db, goalId);
  if (assistPlayerId !== null && !canAssist(db, goal, assistPlayerId)) {
    throw new MatchError(t('Le passeur doit être un coéquipier du buteur.'));
  }
  db.run('UPDATE goals SET assist_player_id = ?, updated_at = ? WHERE id = ?', [assistPlayerId, now, goalId]);
}

export function deleteGoal(db: Db, goalId: string): void {
  db.run('DELETE FROM goals WHERE id = ?', [goalId]);
}

/** Remet un but annulé par erreur, à l'identique (même minute, même passeur). */
export function restoreGoal(db: Db, goal: Goal): void {
  if (!getMatch(db, goal.matchId)) throw new MatchError(t('Match introuvable.'));
  db.run(
    `INSERT OR IGNORE INTO goals (id, match_id, player_id, team, elapsed_ms, recorded_at, updated_at, assist_player_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      goal.id,
      goal.matchId,
      goal.playerId,
      goal.team,
      goal.elapsedMs,
      goal.recordedAt,
      goal.updatedAt,
      goal.assistPlayerId,
    ],
  );
}

function requireGoal(db: Db, goalId: string): Goal {
  const row = db.get<GoalRow>('SELECT * FROM goals WHERE id = ?', [goalId]);
  if (!row) throw new MatchError(t('But introuvable.'));
  return toGoal(row);
}

/** Le passeur joue dans l'équipe qui marque, tout comme le buteur, et n'est pas le buteur. */
function canAssist(db: Db, goal: Goal, playerId: string): boolean {
  if (playerId === goal.playerId) return false;
  const teamOf = (id: string) =>
    db.get<{ team: TeamSide }>('SELECT team FROM match_players WHERE match_id = ? AND player_id = ?', [
      goal.matchId,
      id,
    ])?.team;
  return teamOf(goal.playerId) === goal.team && teamOf(playerId) === goal.team;
}

export function assertPlayerInMatch(db: Db, matchId: string, playerId: string) {
  if (!getMatch(db, matchId)) throw new MatchError(t('Match introuvable.'));
  const inMatch = db.get('SELECT 1 FROM match_players WHERE match_id = ? AND player_id = ?', [
    matchId,
    playerId,
  ]);
  if (!inMatch) throw new MatchError(t('Ce joueur ne participe pas au match.'));
}
