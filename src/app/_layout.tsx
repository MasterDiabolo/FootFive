import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getDb } from '@/data/expoDb';
import { DraftProvider } from '@/features/newMatch/DraftContext';
import { DbProvider } from '@/hooks/DbContext';
import { colors } from '@/ui/theme';

export default function RootLayout() {
  // Ouverture de la base et migrations, une seule fois, avant le premier écran.
  const db = useMemo(() => getDb(), []);

  return (
    <SafeAreaProvider>
      <DbProvider db={db}>
        <DraftProvider>
          <StatusBar style="light" />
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
            <Stack.Screen
              name="match/[id]/index"
              options={{ title: 'Match en cours', gestureEnabled: false }}
            />
            <Stack.Screen name="match/[id]/summary" options={{ title: 'Statistiques du match' }} />
            <Stack.Screen name="history" options={{ title: 'Matchs précédents' }} />
            <Stack.Screen name="stats" options={{ title: 'Statistiques générales' }} />
          </Stack>
        </DraftProvider>
      </DbProvider>
    </SafeAreaProvider>
  );
}
