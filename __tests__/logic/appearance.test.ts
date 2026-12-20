import Database from 'better-sqlite3';

import type { Db, SqlValue } from '@/data/db';
import { migrate, MIGRATIONS } from '@/data/migrations';
import { getThemePreference, setThemePreference } from '@/data/settingsRepository';
import { parseThemePreference, resolveColorScheme } from '@/domain/appearance';
import { palettes, type Palette } from '@/ui/theme';

import { createTestDb } from '../helpers/testDb';

describe('préférence de thème', () => {
  it('est sombre par défaut, y compris pour une valeur inconnue', () => {
    expect(parseThemePreference(undefined)).toBe('dark');
    expect(parseThemePreference('rose')).toBe('dark');
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('system')).toBe('system');
  });

  it('résout le mode affiché', () => {
    expect(resolveColorScheme('dark', 'light')).toBe('dark');
    expect(resolveColorScheme('light', 'dark')).toBe('light');
    expect(resolveColorScheme('system', 'light')).toBe('light');
    expect(resolveColorScheme('system', 'dark')).toBe('dark');
    expect(resolveColorScheme('system', null)).toBe('dark');
  });

  it('est enregistrée en base et relue', () => {
    const db = createTestDb();
    expect(getThemePreference(db)).toBe('dark');
    setThemePreference(db, 'light');
    expect(getThemePreference(db)).toBe('light');
    setThemePreference(db, 'system');
    expect(getThemePreference(db)).toBe('system');
  });

  it('les migrations conservent les matchs d’une base créée en v1', () => {
    const raw = new Database(':memory:');
    const db: Db = {
      exec: (sql) => void raw.exec(sql),
      run: (sql, p: SqlValue[] = []) => ({ changes: raw.prepare(sql).run(...p).changes }),
      get: <T>(sql: string, p: SqlValue[] = []) => raw.prepare(sql).get(...p) as T | undefined,
      all: <T>(sql: string, p: SqlValue[] = []) => raw.prepare(sql).all(...p) as T[],
      transaction: <T>(fn: () => T) => raw.transaction(fn)(),
    };
    // Vraie base v1 (schéma d'origine) contenant un match, puis mise à jour jusqu'à la dernière version.
    raw.exec(MIGRATIONS[0]);
    raw.exec('PRAGMA user_version = 1;');
    raw.exec(
      "INSERT INTO matches (id, status, planned_duration_ms, created_at, started_at, team_a_name, team_b_name) VALUES ('m1', 'finished', 60000, 0, 0, 'A', 'B')",
    );
    migrate(db);
    expect(db.get<{ n: number }>('SELECT COUNT(*) AS n FROM matches')!.n).toBe(1);
    expect(getThemePreference(db)).toBe('dark');
  });
});

/** Contraste WCAG entre deux couleurs #RRGGBB. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

describe.each(['dark', 'light'] as const)('lisibilité du mode %s', (scheme) => {
  const c: Palette = palettes[scheme];
  const backgrounds = [c.background, c.surface, c.surfaceRaised];

  it.each([
    ['text', c.text, 7],
    ['textMuted', c.textMuted, 4.5],
    ['primaryText', c.primaryText, 4.5],
    ['accentText', c.accentText, 4.5],
    ['danger', c.danger, 4.5],
    ['warning', c.warning, 4.5],
    ['équipe A', c.teams.A, 4.5],
    ['équipe B', c.teams.B, 4.5],
    ['textFaint', c.textFaint, 3],
  ])('%s est lisible sur tous les fonds', (_name, color, min) => {
    for (const bg of backgrounds) expect(contrast(color, bg)).toBeGreaterThanOrEqual(min);
  });

  it('le texte des boutons est lisible', () => {
    expect(contrast(c.onPrimary, c.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.danger, c.dangerSurface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['A', 'B'] as const)('le tableau de score de l’équipe %s est lisible', (side) => {
    expect(contrast(c.teams[side], c.teamSurface[side])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.text, c.teamSurface[side])).toBeGreaterThanOrEqual(7);
  });
});
