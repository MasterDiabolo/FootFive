import { cleanNickname, nicknameKey } from '@/domain/nickname';
import type { Player } from '@/domain/types';

import type { Db } from './db';
import { newId } from './ids';

interface PlayerRow {
  id: string;
  nickname: string;
  created_at: number;
}

const toPlayer = (r: PlayerRow): Player => ({ id: r.id, nickname: r.nickname, createdAt: r.created_at });

/**
 * Retrouve un joueur par son surnom (comparaison insensible à la casse et aux
 * accents) ou le crée. Le surnom affiché est mis à jour avec la dernière saisie.
 */
export function findOrCreatePlayer(db: Db, rawNickname: string, now: number): Player {
  const nickname = cleanNickname(rawNickname);
  const key = nicknameKey(nickname);
  const existing = db.get<PlayerRow>('SELECT id, nickname, created_at FROM players WHERE nickname_key = ?', [
    key,
  ]);
  if (existing) {
    if (existing.nickname !== nickname) {
      db.run('UPDATE players SET nickname = ? WHERE id = ?', [nickname, existing.id]);
    }
    return toPlayer({ ...existing, nickname });
  }
  const player: Player = { id: newId(), nickname, createdAt: now };
  db.run('INSERT INTO players (id, nickname, nickname_key, created_at) VALUES (?, ?, ?, ?)', [
    player.id,
    nickname,
    key,
    now,
  ]);
  return player;
}

/** Joueurs déjà connus, les plus souvent présents d'abord (pour les suggestions). */
export function listKnownPlayers(db: Db): Player[] {
  return db
    .all<PlayerRow>(
      `SELECT p.id, p.nickname, p.created_at
         FROM players p
         LEFT JOIN match_players mp ON mp.player_id = p.id
        GROUP BY p.id
        ORDER BY COUNT(mp.match_id) DESC, p.nickname COLLATE NOCASE ASC`,
    )
    .map(toPlayer);
}
