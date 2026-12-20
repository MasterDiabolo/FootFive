import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import type { Db, SqlValue } from './db';
import { migrate } from './migrations';

export const DATABASE_NAME = 'five.db';

export function createExpoDb(sqlite: SQLiteDatabase): Db {
  return {
    exec: (sql) => sqlite.execSync(sql),
    run: (sql, params: SqlValue[] = []) => ({ changes: sqlite.runSync(sql, params).changes }),
    get: <T>(sql: string, params: SqlValue[] = []) =>
      (sqlite.getFirstSync<T>(sql, params) ?? undefined) as T | undefined,
    all: <T>(sql: string, params: SqlValue[] = []) => sqlite.getAllSync<T>(sql, params),
    transaction: <T>(fn: () => T): T => {
      let result!: T;
      sqlite.withTransactionSync(() => {
        result = fn();
      });
      return result;
    },
  };
}

let instance: Db | null = null;

/** Ouvre la base (une seule fois), active le journal WAL et applique les migrations. */
export function getDb(): Db {
  if (!instance) {
    const sqlite = openDatabaseSync(DATABASE_NAME);
    sqlite.execSync('PRAGMA journal_mode = WAL;');
    const db = createExpoDb(sqlite);
    migrate(db);
    instance = db;
  }
  return instance;
}
