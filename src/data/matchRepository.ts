import * as clock from '@/domain/clock';
import { halfTimePoint, isHalfTimeDue, parseHalfTimeState } from '@/domain/halfTime';
import { cleanTeamName } from '@/domain/teams';
import type {
  EndReason,
  EventKind,
  Goal,
  Match,
  MatchDetails,
  MatchEvent,
  MatchPlayer,
  MatchStatus,
  TeamSide,
} from '@/domain/types';
import { t } from '@/i18n/i18n';

import type { Db } from './db';
import { newId } from './ids';
import { findOrCreatePlayer } from './playerRepository';

interface MatchRow {
  id: string;
  status: MatchStatus;
  planned_duration_ms: number;
  created_at: number;
  started_at: number;
  ended_at: number | null;
  elapsed_before_pause_ms: number;
  running_since: number | null;
  played_duration_ms: number | null;
  end_reason: EndReason | null;
  team_a_name: string;
  team_b_name: string;
  extra_time_ms: number;
  half_time: string;
  keeper_interval_min: number;
  mvp_player_id: string | null;
  photo_file: string | null;
}

interface MatchPlayerRow {
  match_id: string;
  player_id: string;
  nickname_at_match: string;
  team: TeamSide;
  position: number;
}

export interface GoalRow {
  id: string;
  match_id: string;
  player_id: string;
  team: TeamSide;
  elapsed_ms: number;
  recorded_at: number;
  updated_at: number | null;
  assist_player_id: string | null;
}

const toMatch = (r: MatchRow): Match => ({
  id: r.id,
  status: r.status,
  plannedDurationMs: r.planned_duration_ms,
  createdAt: r.created_at,
  startedAt: r.started_at,
  endedAt: r.ended_at,
  elapsedBeforePauseMs: r.elapsed_before_pause_ms,
  runningSince: r.running_since,
  playedDurationMs: r.played_duration_ms,
  endReason: r.end_reason,
  teamAName: r.team_a_name,
  teamBName: r.team_b_name,
  extraTimeMs: r.extra_time_ms,
  halfTime: parseHalfTimeState(r.half_time),
  keeperMinutes: r.keeper_interval_min,
  mvpPlayerId: r.mvp_player_id,
  photoFile: r.photo_file,
});

const toMatchPlayer = (r: MatchPlayerRow): MatchPlayer => ({
  matchId: r.match_id,
  playerId: r.player_id,
  nickname: r.nickname_at_match,
  team: r.team,
  position: r.position,
});

export const toGoal = (r: GoalRow): Goal => ({
  id: r.id,
  matchId: r.match_id,
  playerId: r.player_id,
  team: r.team,
  elapsedMs: r.elapsed_ms,
  recordedAt: r.recorded_at,
  updatedAt: r.updated_at,
  assistPlayerId: r.assist_player_id,
});

interface EventRowDb {
  id: string;
  match_id: string;
  player_id: string;
  kind: EventKind;
  elapsed_ms: number;
  recorded_at: number;
}

const toEvent = (r: EventRowDb): MatchEvent => ({
  id: r.id,
  matchId: r.match_id,
  playerId: r.player_id,
  kind: r.kind,
  elapsedMs: r.elapsed_ms,
  recordedAt: r.recorded_at,
});

export interface NewMatchInput {
  players: { nickname: string; team: TeamSide }[];
  durationMinutes: number;
  teamNames: Record<TeamSide, string>;
  /** Arrêt automatique du chrono à la moitié du temps. */
  halfTime?: boolean;
  /** Gardien tournant : minutes entre deux changements (0 ou absent : aucun rappel). */
  keeperMinutes?: number;
}

export class MatchError extends Error {}

/** Crée le match, ses participants, et démarre le chrono, en une seule transaction. */
export function createMatch(db: Db, input: NewMatchInput, now: number): Match {
  if (input.players.length < 2) throw new MatchError(t('Il faut au moins deux joueurs.'));
  if (!input.players.some((p) => p.team === 'A') || !input.players.some((p) => p.team === 'B')) {
    throw new MatchError(t('Chaque équipe doit compter au moins un joueur.'));
  }
  if (!Number.isInteger(input.durationMinutes) || input.durationMinutes <= 0) {
    throw new MatchError(t('Durée invalide.'));
  }
  const keeperMinutes = input.keeperMinutes ?? 0;
  if (!Number.isInteger(keeperMinutes) || keeperMinutes < 0) throw new MatchError(t('Durée invalide.'));
  return db.transaction(() => {
    const id = newId();
    const plannedDurationMs = input.durationMinutes * 60_000;
    db.run(
      `INSERT INTO matches (id, status, planned_duration_ms, created_at, started_at,
                            elapsed_before_pause_ms, running_since, team_a_name, team_b_name, half_time,
                            keeper_interval_min)
       VALUES (?, 'running', ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
      [
        id,
        plannedDurationMs,
        now,
        now,
        now,
        cleanTeamName(input.teamNames.A, 'A'),
        cleanTeamName(input.teamNames.B, 'B'),
        input.halfTime ? 'pending' : 'none',
        keeperMinutes,
      ],
    );
    const seen = new Set<string>();
    input.players.forEach((p, position) => {
      const player = findOrCreatePlayer(db, p.nickname, now);
      if (seen.has(player.id))
        throw new MatchError(t('Le joueur « {name} » est en double.', { name: player.nickname }));
      seen.add(player.id);
      db.run(
        `INSERT INTO match_players (match_id, player_id, nickname_at_match, team, position)
         VALUES (?, ?, ?, ?, ?)`,
        [id, player.id, player.nickname, p.team, position],
      );
    });
    return getMatch(db, id)!;
  });
}

export function getMatch(db: Db, id: string): Match | undefined {
  const row = db.get<MatchRow>('SELECT * FROM matches WHERE id = ?', [id]);
  return row ? toMatch(row) : undefined;
}

export function getMatchDetails(db: Db, id: string): MatchDetails | undefined {
  const match = getMatch(db, id);
  if (!match) return undefined;
  const players = db
    .all<MatchPlayerRow>('SELECT * FROM match_players WHERE match_id = ? ORDER BY position', [id])
    .map(toMatchPlayer);
  const goals = db
    .all<GoalRow>('SELECT * FROM goals WHERE match_id = ? ORDER BY elapsed_ms, recorded_at', [id])
    .map(toGoal);
  const events = db
    .all<EventRowDb>('SELECT * FROM match_events WHERE match_id = ? ORDER BY elapsed_ms, recorded_at', [id])
    .map(toEvent);
  return { match, players, goals, events };
}

/** Match non terminé le plus récent (à reprendre après une fermeture de l'application). */
export function getActiveMatch(db: Db): Match | undefined {
  const row = db.get<MatchRow>(
    "SELECT * FROM matches WHERE status != 'finished' ORDER BY started_at DESC LIMIT 1",
  );
  return row ? toMatch(row) : undefined;
}

export function pauseMatch(db: Db, id: string, now: number): Match {
  // Mi-temps ou fin passées entre-temps : elles s'appliquent d'abord, à leur instant exact.
  const match = finishExpiredMatch(db, id, now);
  if (match.status !== 'running') return match;
  const next = clock.pause(match, now);
  db.run(
    "UPDATE matches SET status = 'paused', elapsed_before_pause_ms = ?, running_since = NULL WHERE id = ?",
    [next.elapsedBeforePauseMs, id],
  );
  return requireMatch(db, id);
}

export function resumeMatch(db: Db, id: string, now: number): Match {
  const match = requireMatch(db, id);
  if (match.status !== 'paused') return match;
  // Reprise après la mi-temps : c'est la deuxième mi-temps.
  db.run(
    `UPDATE matches SET status = 'running', running_since = ?,
            half_time = CASE WHEN half_time = 'break' THEN 'done' ELSE half_time END
      WHERE id = ?`,
    [now, id],
  );
  return requireMatch(db, id);
}

/**
 * Si la moitié du temps est passée, met le match à la mi-temps : chrono arrêté à la moitié
 * pile, même si l'application était fermée ou en arrière-plan à ce moment-là.
 */
export function applyHalfTime(db: Db, id: string, now: number): Match {
  const match = requireMatch(db, id);
  if (!isHalfTimeDue(match, now)) return match;
  const half = halfTimePoint(match);
  if (match.elapsedBeforePauseMs >= half) {
    // Ne devrait pas arriver ; on ne fait jamais reculer le chrono.
    db.run("UPDATE matches SET half_time = 'done' WHERE id = ?", [id]);
  } else {
    db.run(
      `UPDATE matches SET status = 'paused', elapsed_before_pause_ms = ?, running_since = NULL,
              half_time = 'break'
        WHERE id = ?`,
      [half, id],
    );
  }
  return requireMatch(db, id);
}

/**
 * Si le temps est écoulé, clôture le match. L'heure de fin enregistrée est
 * l'instant exact où le chrono a atteint zéro, même si l'application était
 * fermée ou en arrière-plan à ce moment-là.
 */
export function finishExpiredMatch(db: Db, id: string, now: number): Match {
  // La mi-temps arrête le chrono avant la fin : si elle est passée, c'est elle qui s'applique.
  const match = applyHalfTime(db, id, now);
  if (match.status !== 'running' || !clock.isExpired(match, now)) return match;
  const endedAt = clock.expiryTimestamp(match) ?? now;
  db.run(
    `UPDATE matches SET status = 'finished', ended_at = ?, elapsed_before_pause_ms = ?,
            running_since = NULL, played_duration_ms = ?, end_reason = 'timer'
      WHERE id = ?`,
    [endedAt, match.plannedDurationMs, match.plannedDurationMs, id],
  );
  return requireMatch(db, id);
}

/** Fin manuelle, avant la fin du chrono. */
export function finishMatchManually(db: Db, id: string, now: number): Match {
  const match = finishExpiredMatch(db, id, now);
  if (match.status === 'finished') return match;
  const played = clock.elapsedMs(match, now);
  db.run(
    `UPDATE matches SET status = 'finished', ended_at = ?, elapsed_before_pause_ms = ?,
            running_since = NULL, played_duration_ms = ?, end_reason = 'manual'
      WHERE id = ?`,
    [now, played, played, id],
  );
  return requireMatch(db, id);
}

export interface MatchListItem {
  id: string;
  startedAt: number;
  plannedDurationMs: number;
  playedDurationMs: number;
  playerCount: number;
  goalCount: number;
  teamAName: string;
  teamBName: string;
  scoreA: number;
  scoreB: number;
}

export function listFinishedMatches(db: Db): MatchListItem[] {
  return db
    .all<{
      id: string;
      started_at: number;
      planned_duration_ms: number;
      played_duration_ms: number | null;
      team_a_name: string;
      team_b_name: string;
      player_count: number;
      score_a: number;
      score_b: number;
    }>(
      `SELECT m.id, m.started_at, m.planned_duration_ms, m.played_duration_ms,
              m.team_a_name, m.team_b_name,
              (SELECT COUNT(*) FROM match_players mp WHERE mp.match_id = m.id) AS player_count,
              (SELECT COUNT(*) FROM goals g WHERE g.match_id = m.id AND g.team = 'A') AS score_a,
              (SELECT COUNT(*) FROM goals g WHERE g.match_id = m.id AND g.team = 'B') AS score_b
         FROM matches m
        WHERE m.status = 'finished'
        ORDER BY m.started_at DESC`,
    )
    .map((r) => ({
      id: r.id,
      startedAt: r.started_at,
      plannedDurationMs: r.planned_duration_ms,
      playedDurationMs: r.played_duration_ms ?? r.planned_duration_ms,
      playerCount: r.player_count,
      goalCount: r.score_a + r.score_b,
      teamAName: r.team_a_name,
      teamBName: r.team_b_name,
      scoreA: r.score_a,
      scoreB: r.score_b,
    }));
}

/** Durée prévue au départ, sans les prolongations, en minutes. */
export const initialDurationMinutes = (match: Match) =>
  Math.round((match.plannedDurationMs - match.extraTimeMs) / 60_000);

/**
 * Revanche : nouveau match avec les mêmes joueurs, les mêmes équipes, les mêmes noms
 * d'équipes et la même durée (sans les prolongations), lancé tout de suite.
 */
export function createRematch(db: Db, matchId: string, now: number): Match {
  const details = getMatchDetails(db, matchId);
  if (!details) throw new MatchError(t('Match introuvable.'));
  if (details.match.status !== 'finished') throw new MatchError(t('Ce match n’est pas terminé.'));
  const active = getActiveMatch(db);
  if (active) throw new MatchError(t('Un match est déjà en cours.'));
  const current = new Map(
    db
      .all<{ id: string; nickname: string }>('SELECT id, nickname FROM players')
      .map((p) => [p.id, p.nickname]),
  );
  return createMatch(
    db,
    {
      players: details.players.map((p) => ({
        nickname: current.get(p.playerId) ?? p.nickname,
        team: p.team,
      })),
      durationMinutes: initialDurationMinutes(details.match),
      teamNames: { A: details.match.teamAName, B: details.match.teamBName },
      halfTime: details.match.halfTime !== 'none',
      keeperMinutes: details.match.keeperMinutes,
    },
    now,
  );
}

/** Prolongations proposées, en minutes. */
export const EXTRA_TIME_CHOICES = [2, 5, 10] as const;

/**
 * Prolongation : rouvre le dernier match, terminé au bout du temps, et relance le chrono pour
 * `minutes` de plus.
 * Les buts déjà marqués restent ; le temps joué repart de la fin du match.
 */
export function extendMatch(db: Db, matchId: string, minutes: number, now: number): Match {
  const match = requireMatch(db, matchId);
  if (match.status !== 'finished') throw new MatchError(t('Ce match n’est pas terminé.'));
  if (match.endReason !== 'timer')
    throw new MatchError(t('Seul un match allé au bout du temps peut être prolongé.'));
  if (!Number.isInteger(minutes) || minutes <= 0 || minutes > 60) throw new MatchError(t('Durée invalide.'));
  if (getActiveMatch(db)) throw new MatchError(t('Un match est déjà en cours.'));
  const newer = db.get<{ n: number }>('SELECT COUNT(*) AS n FROM matches WHERE started_at > ?', [
    match.startedAt,
  ]);
  if ((newer?.n ?? 0) > 0) throw new MatchError(t('Seul le dernier match peut être prolongé.'));
  const played = match.playedDurationMs ?? match.elapsedBeforePauseMs;
  const extra = minutes * 60_000;
  db.run(
    `UPDATE matches SET status = 'running', planned_duration_ms = ?, elapsed_before_pause_ms = ?,
            running_since = ?, ended_at = NULL, played_duration_ms = NULL, end_reason = NULL,
            extra_time_ms = extra_time_ms + ?, mvp_player_id = NULL
      WHERE id = ?`,
    [played + extra, played, now, extra, matchId],
  );
  return requireMatch(db, matchId);
}

/** Homme du match choisi par les joueurs ; null pour revenir au calcul automatique. */
export function setMatchMvp(db: Db, matchId: string, playerId: string | null): void {
  const match = requireMatch(db, matchId);
  if (match.status !== 'finished') throw new MatchError(t('Ce match n’est pas terminé.'));
  if (
    playerId !== null &&
    !db.get('SELECT 1 FROM match_players WHERE match_id = ? AND player_id = ?', [matchId, playerId])
  ) {
    throw new MatchError(t('Ce joueur ne participe pas au match.'));
  }
  db.run('UPDATE matches SET mvp_player_id = ? WHERE id = ?', [playerId, matchId]);
}

/** Associe une photo de groupe au match (ou l'enlève). Renvoie l'ancien fichier, à effacer. */
export function setMatchPhoto(db: Db, matchId: string, file: string | null): string | null {
  const previous = requireMatch(db, matchId).photoFile;
  db.run('UPDATE matches SET photo_file = ? WHERE id = ?', [file, matchId]);
  return previous === file ? null : previous;
}

/** Supprime un match ; ses participants et ses buts partent avec (ON DELETE CASCADE). */
export function deleteMatch(db: Db, id: string): void {
  db.run('DELETE FROM matches WHERE id = ?', [id]);
}

function requireMatch(db: Db, id: string): Match {
  const match = getMatch(db, id);
  if (!match) throw new MatchError(t('Match introuvable.'));
  return match;
}
