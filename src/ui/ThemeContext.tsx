import * as SystemUI from 'expo-system-ui';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, StyleSheet, useColorScheme } from 'react-native';

import { resolveColorScheme, type ThemePreference } from '@/domain/appearance';

import { palettes, type ColorScheme, type Palette } from './theme';

interface ThemeContextValue {
  colors: Palette;
  scheme: ColorScheme;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface Props {
  initialPreference: ThemePreference;
  /** Appelé à chaque changement, pour enregistrer le choix. */
  onPreferenceChange: (preference: ThemePreference) => void;
  children: ReactNode;
}

export function ThemeProvider({ initialPreference, onPreferenceChange, children }: Props) {
  const [preference, setPreferenceState] = useState(initialPreference);
  const systemScheme = useColorScheme();
  const scheme = resolveColorScheme(preference, systemScheme);
  const colors = palettes[scheme];

  // Les éléments natifs (boîtes de dialogue, clavier) suivent le même mode que l'application.
  useEffect(() => {
    Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
  }, [preference]);

  // Fond de la fenêtre native : évite un flash de l'autre couleur pendant les transitions.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
  }, [colors.background]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      colors,
      scheme,
      preference,
      setPreference: (next) => {
        setPreferenceState(next);
        onPreferenceChange(next);
      },
    }),
    [colors, scheme, preference, onPreferenceChange],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme doit être utilisé dans un ThemeProvider');
  return value;
}

/**
 * Déclare les styles d'un composant à partir de la palette. Les deux variantes
 * (sombre et claire) sont créées une seule fois au chargement du module ; le hook
 * renvoie celle du mode courant.
 */
type StylesInput = Parameters<typeof StyleSheet.create>[0];

export function createThemedStyles<T extends StylesInput>(factory: (colors: Palette) => T & StylesInput) {
  const sheets: Record<ColorScheme, Readonly<T>> = {
    dark: StyleSheet.create(factory(palettes.dark)),
    light: StyleSheet.create(factory(palettes.light)),
  };
  return function useStyles(): Readonly<T> {
    return sheets[useTheme().scheme];
  };
}
