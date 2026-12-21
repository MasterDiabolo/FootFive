import { parseThemePreference, type ThemePreference } from '@/domain/appearance';
import { DEFAULT_SCREEN_PREFERENCES, parseDimDelay, type ScreenPreferences } from '@/domain/screen';
import {
  DEFAULT_SOUND_PREFERENCES,
  formatFlag,
  parseFlag,
  parseGoalSound,
  type SoundPreferences,
} from '@/domain/sounds';

import { parseLanguage, type Language } from '@/i18n/i18n';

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

export const removeSetting = (db: Db, key: string) => db.run('DELETE FROM settings WHERE key = ?', [key]);

export const getThemePreference = (db: Db): ThemePreference =>
  parseThemePreference(getSetting(db, THEME_KEY));

export const setThemePreference = (db: Db, preference: ThemePreference) =>
  setSetting(db, THEME_KEY, preference);

const LANGUAGE_KEY = 'language';

export const getLanguagePreference = (db: Db): Language => parseLanguage(getSetting(db, LANGUAGE_KEY));

export const setLanguagePreference = (db: Db, language: Language) => setSetting(db, LANGUAGE_KEY, language);

const SOUND_KEYS = { goalSound: 'goalSound', endWhistle: 'endWhistle', vibrations: 'vibrations' } as const;

export function getSoundPreferences(db: Db): SoundPreferences {
  return {
    goalSound: parseGoalSound(getSetting(db, SOUND_KEYS.goalSound)),
    endWhistle: parseFlag(getSetting(db, SOUND_KEYS.endWhistle), DEFAULT_SOUND_PREFERENCES.endWhistle),
    vibrations: parseFlag(getSetting(db, SOUND_KEYS.vibrations), DEFAULT_SOUND_PREFERENCES.vibrations),
  };
}

export function setSoundPreferences(db: Db, changes: Partial<SoundPreferences>): void {
  db.transaction(() => {
    if (changes.goalSound !== undefined) setSetting(db, SOUND_KEYS.goalSound, changes.goalSound);
    if (changes.endWhistle !== undefined)
      setSetting(db, SOUND_KEYS.endWhistle, formatFlag(changes.endWhistle));
    if (changes.vibrations !== undefined)
      setSetting(db, SOUND_KEYS.vibrations, formatFlag(changes.vibrations));
  });
}

const SCREEN_KEYS = { keepAwake: 'keepAwake', dimAfterSec: 'dimAfterSec', memes: 'memes' } as const;

export function getScreenPreferences(db: Db): ScreenPreferences {
  return {
    keepAwake: parseFlag(getSetting(db, SCREEN_KEYS.keepAwake), DEFAULT_SCREEN_PREFERENCES.keepAwake),
    dimAfterSec: parseDimDelay(getSetting(db, SCREEN_KEYS.dimAfterSec)),
    memes: parseFlag(getSetting(db, SCREEN_KEYS.memes), DEFAULT_SCREEN_PREFERENCES.memes),
  };
}

export function setScreenPreferences(db: Db, changes: Partial<ScreenPreferences>): void {
  db.transaction(() => {
    if (changes.keepAwake !== undefined) setSetting(db, SCREEN_KEYS.keepAwake, formatFlag(changes.keepAwake));
    if (changes.dimAfterSec !== undefined)
      setSetting(db, SCREEN_KEYS.dimAfterSec, String(changes.dimAfterSec));
    if (changes.memes !== undefined) setSetting(db, SCREEN_KEYS.memes, formatFlag(changes.memes));
  });
}
