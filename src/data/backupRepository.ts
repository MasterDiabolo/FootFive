import { EVENT_KINDS } from '@/domain/events';
import { HALF_TIME_STATES } from '@/domain/halfTime';
import { cleanNickname, nicknameKey } from '@/domain/nickname';
import type { EventKind } from '@/domain/types';
import { msg, t } from '@/i18n/i18n';

import type { Db } from './db';
import { SCHEMA_VERSION } from './migrations';

/**
 * Sauvegarde des matchs dans un fichier JSON, et restauration.
 *
 * - La sauvegarde contient les joueurs et les matchs **terminés** (avec participants et buts).
 *   Le match en cours n'y est pas, ni les réglages (propres à chaque téléphone).
 * - La restauration **ajoute** ce qui manque, sans jamais rien supprimer ni modifier :
 *   un match déjà présent (même identifiant) est ignoré, un joueur de même surnom est
 *   rattaché au joueur existant. Restaurer deux fois le même fichier ne change rien.
 */

export const BACKUP_FORMAT = 'five-backup';
/** v1 : sans passes décisives, fautes, cartons, gardien tournant ni homme du match. Une sauvegarde v1 se restaure toujours. */
export const BACKUP_VERSION = 2;

export interface BackupPlayer {
  id: string;
  nickname: string;
  createdAt: number;
}

export interface BackupMatch {
  id: string;
  plannedDurationMs: number;
  createdAt: number;
  startedAt: number;
  endedAt: number | null;
  playedDurationMs: number | null;
  endReason: 'timer' | 'manual' | null;
  teamAName: string;
  teamBName: string;
  extraTimeMs: number;
  halfTime: string;
  keeperMinutes: number;
  mvpPlayerId: string | null;
}

export interface BackupMatchPlayer {
  matchId: string;
  playerId: string;
  nickname: string;
  team: 'A' | 'B';
  position: number;
}

export interface BackupGoal {
  id: string;
  matchId: string;
  playerId: string;
  team: 'A' | 'B';
  elapsedMs: number;
  recordedAt: number;
  updatedAt: number | null;
  assistPlayerId: string | null;
}

export interface BackupEvent {
  id: string;
  matchId: string;
  playerId: string;
  kind: EventKind;
  elapsedMs: number;
  recordedAt: number;
}

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  /** Version du schéma de la base au moment de l'export (pour information). */
  schemaVersion: number;
  exportedAt: number;
  players: BackupPlayer[];
  matches: BackupMatch[];
  matchPlayers: BackupMatchPlayer[];
  goals: BackupGoal[];
  events: BackupEvent[];
}

export class BackupError extends Error {}

export function exportBackup(db: Db, now: number): Backup {
  const matches = db.all<BackupMatch>(
    `SELECT id, planned_duration_ms AS plannedDurationMs, created_at AS createdAt,
            started_at AS startedAt, ended_at AS endedAt, played_duration_ms AS playedDurationMs,
            end_reason AS endReason, team_a_name AS teamAName, team_b_name AS teamBName,
            extra_time_ms AS extraTimeMs, half_time AS halfTime,
            keeper_interval_min AS keeperMinutes, mvp_player_id AS mvpPlayerId
       FROM matches WHERE status = 'finished' ORDER BY started_at`,
  );
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now,
    players: db.all<BackupPlayer>(
      'SELECT id, nickname, created_at AS createdAt FROM players ORDER BY created_at, id',
    ),
    matches,
    matchPlayers: db.all<BackupMatchPlayer>(
      `SELECT mp.match_id AS matchId, mp.player_id AS playerId, mp.nickname_at_match AS nickname,
              mp.team, mp.position
         FROM match_players mp JOIN matches m ON m.id = mp.match_id
        WHERE m.status = 'finished' ORDER BY m.started_at, mp.position`,
    ),
    goals: db.all<BackupGoal>(
      `SELECT g.id, g.match_id AS matchId, g.player_id AS playerId, g.team, g.elapsed_ms AS elapsedMs,
              g.recorded_at AS recordedAt, g.updated_at AS updatedAt,
              g.assist_player_id AS assistPlayerId
         FROM goals g JOIN matches m ON m.id = g.match_id
        WHERE m.status = 'finished' ORDER BY m.started_at, g.elapsed_ms, g.id`,
    ),
    events: db.all<BackupEvent>(
      `SELECT e.id, e.match_id AS matchId, e.player_id AS playerId, e.kind, e.elapsed_ms AS elapsedMs,
              e.recorded_at AS recordedAt
         FROM match_events e JOIN matches m ON m.id = e.match_id
        WHERE m.status = 'finished' ORDER BY m.started_at, e.elapsed_ms, e.id`,
    ),
  };
}

/** Nom de fichier proposé, par ex. « five-sauvegarde-2026-12-21.json ». */
export function backupFileName(now: number): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `five-sauvegarde-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

// ---------------------------------------------------------------------------------------------
// Lecture et vérification d'un fichier : rien n'est écrit tant que tout n'a pas été vérifié.

const INVALID = msg('Ce fichier n’est pas une sauvegarde Five valide.');

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
const int = (v: unknown, min = 0): v is number => Number.isSafeInteger(v) && (v as number) >= min;
const intOrNull = (v: unknown) => v === null || int(v);
const side = (v: unknown): v is 'A' | 'B' => v === 'A' || v === 'B';

function list(data: Json, key: string): Json[] {
  const value = data[key];
  if (!Array.isArray(value) || !value.every(isObject)) throw new BackupError(t(INVALID));
  return value;
}

function check(ok: boolean, what: string): void {
  if (!ok) throw new BackupError(`${t(INVALID)} (${t(what)})`);
}

export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError(t(INVALID));
  }
  if (!isObject(data) || data.format !== BACKUP_FORMAT) throw new BackupError(t(INVALID));
  if (!int(data.version, 1)) throw new BackupError(t(INVALID));
  if (data.version > BACKUP_VERSION) {
    throw new BackupError(
      t('Cette sauvegarde vient d’une version plus récente de Five : mets l’application à jour.'),
    );
  }

  const players = list(data, 'players').map((p) => {
    check(str(p.id) && str(p.nickname, 40) && int(p.createdAt), msg('joueur'));
    check(cleanNickname(p.nickname as string).length > 0, msg('joueur'));
    return {
      id: p.id,
      nickname: cleanNickname(p.nickname as string),
      createdAt: p.createdAt,
    } as BackupPlayer;
  });
  const playerIds = new Set(players.map((p) => p.id));

  const matches = list(data, 'matches').map((m) => {
    check(
      str(m.id) &&
        int(m.plannedDurationMs, 1) &&
        int(m.createdAt) &&
        int(m.startedAt) &&
        intOrNull(m.endedAt) &&
        intOrNull(m.playedDurationMs) &&
        (m.endReason === null || m.endReason === 'timer' || m.endReason === 'manual') &&
        str(m.teamAName, 60) &&
        str(m.teamBName, 60) &&
        int(m.extraTimeMs) &&
        (HALF_TIME_STATES as readonly unknown[]).includes(m.halfTime) &&
        (m.keeperMinutes === undefined || int(m.keeperMinutes)) &&
        (m.mvpPlayerId == null || playerIds.has(m.mvpPlayerId as string)),
      msg('match'),
    );
    return {
      ...m,
      keeperMinutes: m.keeperMinutes ?? 0,
      mvpPlayerId: m.mvpPlayerId ?? null,
    } as unknown as BackupMatch;
  });
  const matchIds = new Set(matches.map((m) => m.id));
  check(matchIds.size === matches.length, msg('match en double'));

  const matchPlayers = list(data, 'matchPlayers').map((mp) => {
    check(
      matchIds.has(mp.matchId as string) &&
        playerIds.has(mp.playerId as string) &&
        str(mp.nickname, 40) &&
        side(mp.team) &&
        int(mp.position),
      msg('participant'),
    );
    return mp as unknown as BackupMatchPlayer;
  });

  const goals = list(data, 'goals').map((g) => {
    check(
      str(g.id) &&
        matchIds.has(g.matchId as string) &&
        playerIds.has(g.playerId as string) &&
        side(g.team) &&
        int(g.elapsedMs) &&
        int(g.recordedAt) &&
        intOrNull(g.updatedAt) &&
        (g.assistPlayerId == null || playerIds.has(g.assistPlayerId as string)),
      msg('but'),
    );
    return { ...g, assistPlayerId: g.assistPlayerId ?? null } as unknown as BackupGoal;
  });

  const events = (data.events === undefined ? [] : list(data, 'events')).map((e) => {
    check(
      str(e.id) &&
        matchIds.has(e.matchId as string) &&
        playerIds.has(e.playerId as string) &&
        (EVENT_KINDS as readonly unknown[]).includes(e.kind) &&
        int(e.elapsedMs) &&
        int(e.recordedAt),
      msg('carton ou faute'),
    );
    return e as unknown as BackupEvent;
  });

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    schemaVersion: int(data.schemaVersion) ? data.schemaVersion : 0,
    exportedAt: int(data.exportedAt) ? data.exportedAt : 0,
    players,
    matches,
    matchPlayers,
    goals,
    events,
  };
}

// ---------------------------------------------------------------------------------------------

export interface ImportResult {
  matchesAdded: number;
  /** Matchs déjà présents sur ce téléphone, laissés tels quels. */
  matchesSkipped: number;
  playersAdded: number;
  goalsAdded: number;
}

/** Ce que la restauration ajouterait, sans rien écrire (pour la confirmation). */
export function previewImport(db: Db, backup: Backup): { newMatches: number; knownMatches: number } {
  const known = backup.matches.filter((m) =>
    db.get('SELECT 1 AS x FROM matches WHERE id = ?', [m.id]),
  ).length;
  return { newMatches: backup.matches.length - known, knownMatches: known };
}

export function importBackup(db: Db, backup: Backup): ImportResult {
  return db.transaction(() => {
    const result: ImportResult = { matchesAdded: 0, matchesSkipped: 0, playersAdded: 0, goalsAdded: 0 };
    const newMatches = backup.matches.filter((m) => {
      const exists = db.get('SELECT 1 AS x FROM matches WHERE id = ?', [m.id]);
      if (exists) result.matchesSkipped++;
      return !exists;
    });
    const newMatchIds = new Set(newMatches.map((m) => m.id));
    const used = new Set(
      [...backup.matchPlayers, ...backup.goals, ...backup.events]
        .filter((r) => newMatchIds.has(r.matchId))
        .flatMap((r) =>
          'assistPlayerId' in r && r.assistPlayerId ? [r.playerId, r.assistPlayerId] : [r.playerId],
        ),
    );

    // Joueurs : même identifiant, ou même surnom, ou nouveau joueur.
    const playerMap = new Map<string, string>();
    for (const p of backup.players) {
      const sameId = db.get<{ id: string }>('SELECT id FROM players WHERE id = ?', [p.id]);
      const sameName =
        sameId ??
        db.get<{ id: string }>('SELECT id FROM players WHERE nickname_key = ?', [nicknameKey(p.nickname)]);
      if (sameName) {
        playerMap.set(p.id, sameName.id);
      } else if (used.has(p.id)) {
        db.run('INSERT INTO players (id, nickname, nickname_key, created_at) VALUES (?, ?, ?, ?)', [
          p.id,
          p.nickname,
          nicknameKey(p.nickname),
          p.createdAt,
        ]);
        playerMap.set(p.id, p.id);
        result.playersAdded++;
      }
    }

    for (const m of newMatches) {
      db.run(
        `INSERT INTO matches (id, status, planned_duration_ms, created_at, started_at, ended_at,
                              elapsed_before_pause_ms, running_since, played_duration_ms, end_reason,
                              team_a_name, team_b_name, extra_time_ms, half_time,
                              keeper_interval_min, mvp_player_id)
         VALUES (?, 'finished', ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          m.id,
          m.plannedDurationMs,
          m.createdAt,
          m.startedAt,
          m.endedAt,
          m.playedDurationMs ?? 0,
          m.playedDurationMs,
          m.endReason,
          m.teamAName,
          m.teamBName,
          m.extraTimeMs,
          m.halfTime,
          m.keeperMinutes,
          m.mvpPlayerId === null ? null : (playerMap.get(m.mvpPlayerId) ?? null),
        ],
      );
      result.matchesAdded++;
    }
    for (const mp of backup.matchPlayers) {
      if (!newMatchIds.has(mp.matchId)) continue;
      // OR IGNORE : deux joueurs du fichier rattachés au même joueur d'ici ne comptent qu'une fois.
      db.run(
        `INSERT OR IGNORE INTO match_players (match_id, player_id, nickname_at_match, team, position)
         VALUES (?, ?, ?, ?, ?)`,
        [mp.matchId, playerMap.get(mp.playerId)!, mp.nickname, mp.team, mp.position],
      );
    }
    for (const g of backup.goals) {
      if (!newMatchIds.has(g.matchId)) continue;
      const added = db.run(
        `INSERT OR IGNORE INTO goals (id, match_id, player_id, team, elapsed_ms, recorded_at, updated_at,
                                      assist_player_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          g.id,
          g.matchId,
          playerMap.get(g.playerId)!,
          g.team,
          g.elapsedMs,
          g.recordedAt,
          g.updatedAt,
          g.assistPlayerId === null ? null : (playerMap.get(g.assistPlayerId) ?? null),
        ],
      );
      result.goalsAdded += added.changes;
    }
    for (const e of backup.events) {
      if (!newMatchIds.has(e.matchId)) continue;
      db.run(
        `INSERT OR IGNORE INTO match_events (id, match_id, player_id, kind, elapsed_ms, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [e.id, e.matchId, playerMap.get(e.playerId)!, e.kind, e.elapsedMs, e.recordedAt],
      );
    }
    return result;
  });
}
