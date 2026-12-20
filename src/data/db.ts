/**
 * Interface minimale d'accès à SQLite, synchrone.
 *
 * Elle est implémentée par expo-sqlite dans l'application et par better-sqlite3
 * dans les tests : les mêmes requêtes sont exécutées sur un vrai moteur SQLite
 * dans les deux cas.
 *
 * L'API synchrone est un choix volontaire : la base ne contient que quelques
 * centaines de lignes, chaque requête prend une fraction de milliseconde, et
 * l'écriture est terminée avant que l'interface ne soit mise à jour. Pas de
 * course entre deux buts enregistrés coup sur coup.
 */
export type SqlValue = string | number | null;

export interface Db {
  exec(sql: string): void;
  run(sql: string, params?: SqlValue[]): { changes: number };
  get<T>(sql: string, params?: SqlValue[]): T | undefined;
  all<T>(sql: string, params?: SqlValue[]): T[];
  transaction<T>(fn: () => T): T;
}
