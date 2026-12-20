import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { ThemePreference } from '@/domain/appearance';
import { getDb } from '@/data/expoDb';
import { getThemePreference, setThemePreference } from '@/data/settingsRepository';
import { DraftProvider } from '@/features/newMatch/DraftContext';
import { PreferencesProvider } from '@/features/settings/PreferencesContext';
import { DbProvider } from '@/hooks/DbContext';
import { ThemeProvider, useTheme } from '@/ui/ThemeContext';

export default function RootLayout() {
  // Ouverture de la base et migrations, une seule fois, avant le premier écran.
  const db = useMemo(() => getDb(), []);
  // Le thème est lu de façon synchrone : le premier écran s'affiche directement dans le bon mode.
  const initialPreference = useMemo(() => getThemePreference(db), [db]);
  const savePreference = useCallback((p: ThemePreference) => setThemePreference(db, p), [db]);

  return (
    <SafeAreaProvider>
      <DbProvider db={db}>
        <ThemeProvider initialPreference={initialPreference} onPreferenceChange={savePreference}>
          <PreferencesProvider>
            <DraftProvider>
              <AppStack />
            </DraftProvider>
          </PreferencesProvider>
        </ThemeProvider>
      </DbProvider>
    </SafeAreaProvider>
  );
}

function AppStack() {
  const { colors, scheme } = useTheme();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '800' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="new/players" options={{ title: 'Joueurs' }} />
        <Stack.Screen name="new/duration" options={{ title: 'Durée du match' }} />
        <Stack.Screen name="match/[id]/index" options={{ title: 'Match en cours', gestureEnabled: false }} />
        <Stack.Screen name="match/[id]/summary" options={{ title: 'Statistiques du match' }} />
        <Stack.Screen name="match/[id]/share" options={{ title: 'Partager le match' }} />
        <Stack.Screen name="history" options={{ title: 'Matchs précédents' }} />
        <Stack.Screen name="stats" options={{ title: 'Statistiques générales' }} />
        <Stack.Screen name="player/[id]" options={{ title: 'Fiche joueur' }} />
        <Stack.Screen name="settings" options={{ title: 'Réglages' }} />
      </Stack>
    </>
  );
}
