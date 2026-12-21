import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
  canDecrease,
  canIncrease,
  decreaseDuration,
  DURATION_MAX_MIN,
  DURATION_MIN_MIN,
  increaseDuration,
} from '@/domain/duration';
import { canRotate, KEEPER_CHOICES } from '@/domain/keeper';
import { formatClock } from '@/domain/clock';
import { playersLabel } from '@/domain/stats';
import { createMatch } from '@/data/matchRepository';
import { requestAlertPermission } from '@/features/feedback/matchEndAlert';
import { useDraft } from '@/features/newMatch/DraftContext';
import { SettingsGroup, SwitchRow } from '@/features/settings/SettingsRows';
import { usePreferences } from '@/features/settings/PreferencesContext';
import { useDb } from '@/hooks/DbContext';
import { AppButton } from '@/ui/AppButton';
import { showError } from '@/ui/confirm';
import { IconStepButton } from '@/ui/IconStepButton';
import { Screen } from '@/ui/Screen';
import { Muted } from '@/ui/Text';
import { font, radius, spacing, touch } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';
import { t } from '@/i18n/i18n';

export default function DurationScreen() {
  const styles = useStyles();
  const db = useDb();
  const { draft, setDraft, resetDraft } = useDraft();
  const minutes = draft.durationMinutes;
  const { sounds } = usePreferences();
  const rotating = canRotate(draft.players);
  const [launching, setLaunching] = useState(false);

  const launch = async () => {
    if (launching) return;
    setLaunching(true);
    try {
      // Au premier match, Android demande l'autorisation d'afficher l'alerte de fin (écran
      // éteint). On attend la réponse avant le coup d'envoi pour ne pas entamer le chrono.
      if (sounds.endWhistle || sounds.vibrations) await requestAlertPermission();
      const match = createMatch(
        db,
        {
          players: draft.players.map((p) => ({ nickname: p.nickname, team: p.team })),
          durationMinutes: minutes,
          teamNames: draft.teamNames,
          halfTime: draft.halfTime,
          keeperMinutes: rotating ? draft.keeperMinutes : 0,
        },
        Date.now(),
      );
      resetDraft();
      // Les écrans de préparation sont retirés : « retour » depuis le match ramène à l'accueil
      // (le match continue, il se reprend depuis le bandeau de l'accueil).
      router.dismissAll();
      router.push(`/match/${match.id}`);
    } catch (e) {
      showError(e);
    } finally {
      setLaunching(false);
    }
  };

  return (
    <Screen
      footer={
        <AppButton
          label={t('LANCER LE MATCH')}
          icon="play"
          size="lg"
          onPress={launch}
          disabled={launching}
          testID="launch-match"
        />
      }
    >
      <View style={styles.center}>
        <Muted>
          {t('{players} · {teamA} contre {teamB}', {
            players: playersLabel(draft.players.length),
            teamA: draft.teamNames.A,
            teamB: draft.teamNames.B,
          })}
        </Muted>
        <View style={styles.stepper}>
          <IconStepButton
            icon="remove"
            label={t('Diminuer de 5 minutes')}
            disabled={!canDecrease(minutes)}
            onPress={() => setDraft((d) => ({ ...d, durationMinutes: decreaseDuration(d.durationMinutes) }))}
            testID="duration-minus"
          />
          <View
            style={styles.valueBox}
            accessible
            accessibilityLabel={t('Durée : {n} minutes', { n: minutes })}
          >
            <Text style={styles.value} testID="duration-value">
              {minutes}
            </Text>
            <Text style={styles.unit}>{t('minutes')}</Text>
          </View>
          <IconStepButton
            icon="add"
            label={t('Augmenter de 5 minutes')}
            disabled={!canIncrease(minutes)}
            onPress={() => setDraft((d) => ({ ...d, durationMinutes: increaseDuration(d.durationMinutes) }))}
            testID="duration-plus"
          />
        </View>
        <Muted>
          {t('Par tranches de 5 minutes, de {min} à {max} minutes.', {
            min: DURATION_MIN_MIN,
            max: DURATION_MAX_MIN,
          })}
        </Muted>
        <View style={styles.options}>
          <SettingsGroup>
            <SwitchRow
              first
              label={t('Mi-temps')}
              description={t(
                'Le chrono s’arrête tout seul à {time}, avec un coup de sifflet. Tu lances la 2e mi-temps quand tu veux.',
                { time: formatClock((minutes * 60_000) / 2) },
              )}
              icon="pause-circle-outline"
              value={draft.halfTime}
              onChange={(halfTime) => setDraft((d) => ({ ...d, halfTime }))}
              testID="half-time"
            />
          </SettingsGroup>
        </View>
        {rotating ? (
          <View style={styles.keeper}>
            <Text style={styles.keeperTitle}>🧤 {t('Gardien tournant')}</Text>
            <View style={styles.choices} accessibilityRole="radiogroup">
              {KEEPER_CHOICES.map((n) => {
                const selected = draft.keeperMinutes === n;
                return (
                  <Pressable
                    key={n}
                    onPress={() => setDraft((d) => ({ ...d, keeperMinutes: n }))}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={
                      n === 0
                        ? t('Pas de gardien tournant')
                        : t('Changer de gardien toutes les {n} minutes', { n })
                    }
                    testID={`keeper-${n}`}
                    style={[styles.choice, selected && styles.choiceSelected]}
                  >
                    <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>
                      {n === 0 ? t('Non') : `${n} min`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Muted>
              {t('Un rappel à chaque changement. Les joueurs passent au but dans l’ordre de la liste.')}
            </Muted>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const useStyles = createThemedStyles((colors) => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xl },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  valueBox: { alignItems: 'center', minWidth: 150 },
  value: { color: colors.text, fontSize: 96, fontWeight: '900', lineHeight: 104, ...font.tabular },
  unit: { color: colors.textMuted, fontSize: 18, fontWeight: '600' },
  options: { alignSelf: 'stretch' },
  keeper: { alignSelf: 'stretch', gap: spacing.sm },
  keeperTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  choices: { flexDirection: 'row', gap: spacing.xs },
  choice: {
    flex: 1,
    minHeight: touch.min,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  choiceTextSelected: { color: colors.onPrimary },
}));
