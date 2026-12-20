import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { Linking, Platform, View } from 'react-native';

import type { ThemePreference } from '@/domain/appearance';
import { BackupSection } from '@/features/backup/BackupSection';
import { DIM_DELAYS, dimDelayLabel } from '@/domain/screen';
import { GOAL_SOUNDS, type GoalSoundChoice } from '@/domain/sounds';
import { previewGoalSound } from '@/features/feedback/feedback';
import {
  getAlertPermission,
  hasExactAlarms,
  requestAlertPermission,
  requestExactAlarms,
  type AlertPermission,
} from '@/features/feedback/matchEndAlert';
import { usePreferences } from '@/features/settings/PreferencesContext';
import { RadioRow, SettingsGroup, StatusRow, SwitchRow } from '@/features/settings/SettingsRows';
import { useAppForeground } from '@/hooks/useAppForeground';
import { Screen } from '@/ui/Screen';
import { Muted, SectionTitle } from '@/ui/Text';
import { spacing } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';

type IconName = ComponentProps<typeof Ionicons>['name'];

const THEME_OPTIONS: { value: ThemePreference; label: string; description: string; icon: IconName }[] = [
  {
    value: 'dark',
    label: 'Sombre',
    description: 'Fond noir, idéal le soir et sous les projecteurs.',
    icon: 'moon',
  },
  { value: 'light', label: 'Clair', description: 'Fond clair, plus lisible en plein soleil.', icon: 'sunny' },
  {
    value: 'system',
    label: 'Automatique',
    description: 'Suit le réglage clair / sombre du téléphone.',
    icon: 'phone-portrait-outline',
  },
];

const GOAL_SOUND_OPTIONS: { value: GoalSoundChoice; label: string; description?: string; icon: IconName }[] =
  [
    ...GOAL_SOUNDS.map((s) => ({ value: s.id, label: s.label, icon: 'musical-note' as IconName })),
    { value: 'random', label: 'Aléatoire', description: 'Un son différent à chaque but.', icon: 'shuffle' },
    { value: 'none', label: 'Aucun son', icon: 'volume-mute' },
  ];

export default function SettingsScreen() {
  const styles = useStyles();
  const { preference, setPreference } = useTheme();
  const { sounds, updateSounds, screen, updateScreen } = usePreferences();

  const chooseGoalSound = (value: GoalSoundChoice) => {
    updateSounds({ goalSound: value });
    if (value !== 'random' && value !== 'none') previewGoalSound(value);
  };

  return (
    <Screen>
      <View style={styles.section}>
        <SectionTitle>Apparence</SectionTitle>
        <SettingsGroup radio>
          {THEME_OPTIONS.map((option, i) => (
            <RadioRow
              key={option.value}
              first={i === 0}
              label={option.label}
              description={option.description}
              icon={option.icon}
              selected={option.value === preference}
              onPress={() => setPreference(option.value)}
              testID={`theme-${option.value}`}
            />
          ))}
        </SettingsGroup>
        <Muted>Le mode sombre est utilisé par défaut. Ton choix est conservé sur ce téléphone.</Muted>
      </View>

      <View style={styles.section}>
        <SectionTitle>Son du but</SectionTitle>
        <SettingsGroup radio>
          {GOAL_SOUND_OPTIONS.map((option, i) => (
            <RadioRow
              key={option.value}
              first={i === 0}
              label={option.label}
              description={option.description}
              icon={option.icon}
              selected={option.value === sounds.goalSound}
              onPress={() => chooseGoalSound(option.value)}
              testID={`goal-sound-${option.value}`}
            />
          ))}
        </SettingsGroup>
        <Muted>Touche un son pour l’écouter. Le volume suit le volume multimédia du téléphone.</Muted>
      </View>

      <View style={styles.section}>
        <SectionTitle>Fin de match et vibrations</SectionTitle>
        <SettingsGroup>
          <SwitchRow
            first
            label="Sifflet de fin de match"
            description="Joué quand le chrono atteint zéro, même écran éteint."
            icon="megaphone"
            value={sounds.endWhistle}
            onChange={(endWhistle) => updateSounds({ endWhistle })}
            testID="end-whistle"
          />
          <SwitchRow
            label="Vibrations"
            description="À chaque but et à la fin du match."
            icon="phone-portrait"
            value={sounds.vibrations}
            onChange={(vibrations) => updateSounds({ vibrations })}
            testID="vibrations"
          />
        </SettingsGroup>
        {sounds.endWhistle || sounds.vibrations ? <AlertStatus /> : null}
      </View>

      <View style={styles.section}>
        <SectionTitle>Écran pendant le match</SectionTitle>
        <SettingsGroup>
          <SwitchRow
            first
            label="Garder l’écran allumé"
            description="L’écran ne se met pas en veille tant que le match n’est pas terminé."
            icon="sunny"
            value={screen.keepAwake}
            onChange={(keepAwake) => updateScreen({ keepAwake })}
            testID="keep-awake"
          />
        </SettingsGroup>
        {screen.keepAwake ? (
          <>
            <Muted>Baisser la luminosité pour économiser la batterie :</Muted>
            <SettingsGroup radio>
              {DIM_DELAYS.map((delay, i) => (
                <RadioRow
                  key={delay}
                  first={i === 0}
                  label={dimDelayLabel(delay)}
                  icon={delay === 0 ? 'sunny-outline' : 'contrast'}
                  selected={screen.dimAfterSec === delay}
                  onPress={() => updateScreen({ dimAfterSec: delay })}
                  testID={`dim-${delay}`}
                />
              ))}
            </SettingsGroup>
            <Muted>
              La luminosité passe au minimum, puis revient dès que tu touches l’écran. Ce toucher compte
              normalement : un appui sur BUT enregistre bien le but.
            </Muted>
          </>
        ) : (
          <Muted>L’écran s’éteindra selon le réglage de veille du téléphone.</Muted>
        )}
      </View>

      <BackupSection />
    </Screen>
  );
}

/** Autorisations nécessaires pour prévenir de la fin du match quand l'écran est éteint. */
function AlertStatus() {
  const styles = useStyles();
  const [permission, setPermission] = useState<AlertPermission | null>(null);
  const [exact, setExact] = useState<boolean | null>(null);

  const reload = useCallback(() => {
    getAlertPermission().then(setPermission);
    hasExactAlarms().then(setExact);
  }, []);
  useEffect(reload, [reload]);
  useAppForeground(reload); // retour depuis les réglages du téléphone

  if (permission === null || exact === null) return null;

  const allowNotifications = async () => {
    if (permission === 'denied') await Linking.openSettings();
    else setPermission(await requestAlertPermission());
  };

  return (
    <View style={styles.status}>
      <Muted>Pour être prévenu écran éteint, Five a besoin de :</Muted>
      <SettingsGroup>
        <StatusRow
          first
          label="Notifications"
          description={
            permission === 'granted'
              ? 'Autorisées.'
              : permission === 'denied'
                ? 'Refusées. À autoriser dans les réglages du téléphone.'
                : 'Pas encore autorisées.'
          }
          icon="notifications"
          ok={permission === 'granted'}
          actionLabel={permission === 'denied' ? 'Ouvrir' : 'Autoriser'}
          onAction={allowNotifications}
          testID="alert-notifications"
        />
        {Platform.OS === 'android' ? (
          <StatusRow
            label="Heure exacte"
            description={
              exact
                ? 'Autorisée : l’alerte sonne pile à la fin.'
                : 'Sans elle, l’alerte peut arriver avec du retard. Réglage « Alarmes et rappels ».'
            }
            icon="alarm"
            ok={exact}
            actionLabel="Autoriser"
            onAction={async () => setExact(await requestExactAlarms())}
            testID="alert-exact"
          />
        ) : null}
      </SettingsGroup>
    </View>
  );
}

const useStyles = createThemedStyles(() => ({
  section: { gap: spacing.md, marginBottom: spacing.xl },
  status: { gap: spacing.sm, marginTop: spacing.sm },
}));
