import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import * as clock from '@/domain/clock';
import type { Match } from '@/domain/types';
import { finishExpiredMatch, finishMatchManually, getActiveMatch } from '@/data/matchRepository';
import { useDraft } from '@/features/newMatch/DraftContext';
import { useDb } from '@/hooks/DbContext';
import { AppButton } from '@/ui/AppButton';
import { confirm } from '@/ui/confirm';
import { IconButton } from '@/ui/IconButton';
import { Logo } from '@/ui/Logo';
import { Screen } from '@/ui/Screen';
import { radius, spacing } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';
import { t } from '@/i18n/i18n';

export default function HomeScreen() {
  const styles = useStyles();
  const db = useDb();
  const { resetDraft } = useDraft();
  const [active, setActive] = useState<Match | undefined>();
  const [checkedAt, setCheckedAt] = useState(() => Date.now());

  const refresh = useCallback(() => {
    const now = Date.now();
    const current = getActiveMatch(db);
    // Un match dont le temps s'est écoulé pendant que l'application était fermée est clôturé ici.
    if (current) finishExpiredMatch(db, current.id, now);
    setActive(getActiveMatch(db));
    setCheckedAt(now);
  }, [db]);

  useFocusEffect(refresh);

  const startNewMatch = () => {
    if (!active) {
      resetDraft();
      router.push('/new/players');
      return;
    }
    confirm({
      title: t('Un match est déjà en cours'),
      message: t(
        'Pour en créer un nouveau, le match en cours sera terminé maintenant. Ses buts sont conservés.',
      ),
      confirmLabel: t('Terminer et continuer'),
      destructive: true,
      onConfirm: () => {
        finishMatchManually(db, active.id, Date.now());
        setActive(undefined);
        resetDraft();
        router.push('/new/players');
      },
    });
  };

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.topBar}>
        <IconButton
          icon="settings-outline"
          label={t('Réglages')}
          onPress={() => router.push('/settings')}
          testID="open-settings"
        />
      </View>
      <View style={styles.hero}>
        <Logo />
      </View>

      {active ? (
        <ResumeBanner match={active} now={checkedAt} onPress={() => router.push(`/match/${active.id}`)} />
      ) : null}

      <View style={styles.actions}>
        <AppButton
          label={t('NOUVEAU MATCH')}
          icon="add-circle"
          size="lg"
          onPress={startNewMatch}
          testID="new-match"
        />
        <AppButton
          label={t('Matchs précédents')}
          icon="time-outline"
          variant="secondary"
          onPress={() => router.push('/history')}
        />
        <AppButton
          label={t('Statistiques générales')}
          icon="podium-outline"
          variant="secondary"
          onPress={() => router.push('/stats')}
        />
      </View>
    </Screen>
  );
}

function ResumeBanner({ match, now, onPress }: { match: Match; now: number; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const remaining = clock.remainingMs(match, now);
  const paused = match.status === 'paused';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('Reprendre le match en cours')}
      style={({ pressed }) => [styles.banner, pressed && { opacity: 0.85 }]}
      testID="resume-match"
    >
      <Ionicons name={paused ? 'pause-circle' : 'play-circle'} size={36} color={colors.onPrimary} />
      <View style={{ flex: 1 }}>
        <Text style={styles.bannerTitle}>{t('Reprendre le match en cours')}</Text>
        <Text style={styles.bannerText}>
          {t(paused ? 'En pause · {time} restantes' : 'En cours · {time} restantes', {
            time: clock.formatRemaining(remaining),
          })}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={24} color={colors.onPrimary} />
    </Pressable>
  );
}

const useStyles = createThemedStyles((colors) => ({
  // À gauche : le coin droit est occupé par le bouton des outils de développement dans Expo Go.
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginTop: -spacing.sm,
    marginLeft: -spacing.sm,
  },
  hero: { flex: 1, minHeight: 260, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: spacing.md },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  bannerTitle: { color: colors.onPrimary, fontSize: 17, fontWeight: '800' },
  bannerText: { color: colors.onPrimary, fontSize: 14, opacity: 0.8 },
}));
