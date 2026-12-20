import Database from 'better-sqlite3';

import type { Db, SqlValue } from '@/data/db';
import { migrate } from '@/data/migrations';

/** Base SQLite réelle, en mémoire, avec le même schéma que l'application. */
export function createTestDb(): Db & { raw: Database.Database } {
  const raw = new Database(':memory:');
  const db: Db & { raw: Database.Database } = {
    raw,
    exec: (sql) => {
      raw.exec(sql);
    },
    run: (sql, params: SqlValue[] = []) => ({ changes: raw.prepare(sql).run(...params).changes }),
    get: <T>(sql: string, params: SqlValue[] = []) => raw.prepare(sql).get(...params) as T | undefined,
    all: <T>(sql: string, params: SqlValue[] = []) => raw.prepare(sql).all(...params) as T[],
    transaction: <T>(fn: () => T): T => raw.transaction(fn)(),
  };
  migrate(db);
  return db;
}
