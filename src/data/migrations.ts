import type { Db } from './db';

/**
 * Migrations successives. L'index + 1 est la version du schéma, stockée dans
 * `PRAGMA user_version`. Ne jamais modifier une migration publiée : en ajouter une.
 */
export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE players (
    id TEXT PRIMARY KEY NOT NULL,
    nickname TEXT NOT NULL,
    nickname_key TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE matches (
    id TEXT PRIMARY KEY NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('running', 'paused', 'finished')),
    planned_duration_ms INTEGER NOT NULL CHECK (planned_duration_ms > 0),
    created_at INTEGER NOT NULL,
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    elapsed_before_pause_ms INTEGER NOT NULL DEFAULT 0,
    running_since INTEGER,
    played_duration_ms INTEGER,
    end_reason TEXT CHECK (end_reason IN ('timer', 'manual')),
    team_a_name TEXT NOT NULL,
    team_b_name TEXT NOT NULL
  );

  CREATE TABLE match_players (
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    player_id TEXT NOT NULL REFERENCES players(id),
    nickname_at_match TEXT NOT NULL,
    team TEXT NOT NULL CHECK (team IN ('A', 'B')),
    position INTEGER NOT NULL,
    PRIMARY KEY (match_id, player_id)
  );

  CREATE TABLE goals (
    id TEXT PRIMARY KEY NOT NULL,
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    player_id TEXT NOT NULL REFERENCES players(id),
    team TEXT NOT NULL CHECK (team IN ('A', 'B')),
    elapsed_ms INTEGER NOT NULL CHECK (elapsed_ms >= 0),
    recorded_at INTEGER NOT NULL,
    updated_at INTEGER
  );

  CREATE INDEX goals_match_idx ON goals(match_id, elapsed_ms);
  CREATE INDEX match_players_player_idx ON match_players(player_id);
  CREATE INDEX matches_status_idx ON matches(status);
  `,
  // v2 : réglages de l'application (thème clair / sombre…)
  `
  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
  // v3 : prolongations (temps ajouté après la fin, déjà compris dans planned_duration_ms)
  `
  ALTER TABLE matches ADD COLUMN extra_time_ms INTEGER NOT NULL DEFAULT 0;
  `,
  // v4 : mi-temps facultative (voir domain/halfTime.ts)
  `
  ALTER TABLE matches ADD COLUMN half_time TEXT NOT NULL DEFAULT 'none'
    CHECK (half_time IN ('none', 'pending', 'break', 'done'));
  `,
  // v5 : passe décisive (facultative)
  `
  ALTER TABLE goals ADD COLUMN assist_player_id TEXT REFERENCES players(id);
  `,
  // v6 : fautes et cartons
  `
  CREATE TABLE match_events (
    id TEXT PRIMARY KEY NOT NULL,
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    player_id TEXT NOT NULL REFERENCES players(id),
    kind TEXT NOT NULL CHECK (kind IN ('foul', 'yellow', 'red')),
    elapsed_ms INTEGER NOT NULL CHECK (elapsed_ms >= 0),
    recorded_at INTEGER NOT NULL
  );
  CREATE INDEX match_events_match_idx ON match_events(match_id, elapsed_ms);
  `,
  // v7 : gardien tournant (minutes entre deux changements, 0 : pas de rappel)
  `
  ALTER TABLE matches ADD COLUMN keeper_interval_min INTEGER NOT NULL DEFAULT 0 CHECK (keeper_interval_min >= 0);
  `,
  // v8 : homme du match choisi par les joueurs (NULL : calcul automatique)
  `
  ALTER TABLE matches ADD COLUMN mvp_player_id TEXT REFERENCES players(id);
  `,
  // v9 : photo de groupe (nom du fichier, rangé dans le dossier de l'application)
  `
  ALTER TABLE matches ADD COLUMN photo_file TEXT;
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

export function migrate(db: Db): void {
  db.exec('PRAGMA foreign_keys = ON;');
  const row = db.get<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let version = current; version < MIGRATIONS.length; version++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[version]);
      db.exec(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
