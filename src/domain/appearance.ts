import type { ColorScheme } from '@/ui/theme';

/** Choix de l'utilisateur : sombre, clair, ou suivre le réglage du téléphone. */
export type ThemePreference = 'dark' | 'light' | 'system';

/** Le mode sombre reste le mode par défaut. */
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'dark';

export function parseThemePreference(value: string | null | undefined): ThemePreference {
  return value === 'dark' || value === 'light' || value === 'system' ? value : DEFAULT_THEME_PREFERENCE;
}

export function resolveColorScheme(
  preference: ThemePreference,
  systemScheme: string | null | undefined,
): ColorScheme {
  if (preference !== 'system') return preference;
  return systemScheme === 'light' ? 'light' : 'dark';
}
