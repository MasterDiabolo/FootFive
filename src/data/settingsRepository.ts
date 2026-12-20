import { parseThemePreference, type ThemePreference } from '@/domain/appearance';

import type { Db } from './db';

const THEME_KEY = 'theme';

export function getSetting(db: Db, key: string): string | undefined {
  return db.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key])?.value;
}

export function setSetting(db: Db, key: string, value: string): void {
  db.run(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

export const getThemePreference = (db: Db): ThemePreference =>
  parseThemePreference(getSetting(db, THEME_KEY));

export const setThemePreference = (db: Db, preference: ThemePreference) =>
  setSetting(db, THEME_KEY, preference);
