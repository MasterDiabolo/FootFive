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
import type { Language } from '@/i18n/i18n';
import { useLanguage } from '@/i18n/LanguageContext';
import { useAppForeground } from '@/hooks/useAppForeground';
import { Screen } from '@/ui/Screen';
import { Muted, SectionTitle } from '@/ui/Text';
import { spacing } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';
import { msg, t } from '@/i18n/i18n';

type IconName = ComponentProps<typeof Ionicons>['name'];

const THEME_OPTIONS: { value: ThemePreference; label: string; description: string; icon: IconName }[] = [
  {
    value: 'dark',
    label: msg('Sombre'),
    description: msg('Fond noir, idéal le soir et sous les projecteurs.'),
    icon: 'moon',
  },
  {
    value: 'light',
    label: msg('Clair'),
    description: msg('Fond clair, plus lisible en plein soleil.'),
    icon: 'sunny',
  },
  {
    value: 'system',
    label: msg('Automatique'),
    description: msg('Suit le réglage clair / sombre du téléphone.'),
    icon: 'phone-portrait-outline',
  },
];

const GOAL_SOUND_OPTIONS: { value: GoalSoundChoice; label: string; description?: string; icon: IconName }[] =
  [
    ...GOAL_SOUNDS.map((s) => ({ value: s.id, label: s.label, icon: 'musical-note' as IconName })),
    {
      value: 'random',
      label: msg('Aléatoire'),
      description: msg('Un son différent à chaque but.'),
      icon: 'shuffle',
    },
    { value: 'none', label: msg('Aucun son'), icon: 'volume-mute' },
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
        <SectionTitle>{t('Apparence')}</SectionTitle>
        <SettingsGroup radio>
          {THEME_OPTIONS.map((option, i) => (
            <RadioRow
              key={option.value}
              first={i === 0}
              label={t(option.label)}
              description={option.description && t(option.description)}
              icon={option.icon}
              selected={option.value === preference}
              onPress={() => setPreference(option.value)}
              testID={`theme-${option.value}`}
            />
          ))}
        </SettingsGroup>
        <Muted>{t('Le mode sombre est utilisé par défaut. Ton choix est conservé sur ce téléphone.')}</Muted>
      </View>

      <View style={styles.section}>
        <SectionTitle>{t('Son du but')}</SectionTitle>
        <SettingsGroup radio>
          {GOAL_SOUND_OPTIONS.map((option, i) => (
            <RadioRow
              key={option.value}
              first={i === 0}
              label={t(option.label)}
              description={option.description && t(option.description)}
              icon={option.icon}
              selected={option.value === sounds.goalSound}
              onPress={() => chooseGoalSound(option.value)}
              testID={`goal-sound-${option.value}`}
            />
          ))}
        </SettingsGroup>
        <Muted>{t('Touche un son pour l’écouter. Le volume suit le volume multimédia du téléphone.')}</Muted>
      </View>

      <View style={styles.section}>
        <SectionTitle>{t('Fin de match et vibrations')}</SectionTitle>
        <SettingsGroup>
          <SwitchRow
            first
            label={t('Sifflet de fin de match')}
            description={t('Joué quand le chrono atteint zéro, même écran éteint.')}
            icon="megaphone"
            value={sounds.endWhistle}
            onChange={(endWhistle) => updateSounds({ endWhistle })}
            testID="end-whistle"
          />
          <SwitchRow
            label={t('Vibrations')}
            description={t('À chaque but et à la fin du match.')}
            icon="phone-portrait"
            value={sounds.vibrations}
            onChange={(vibrations) => updateSounds({ vibrations })}
            testID="vibrations"
          />
        </SettingsGroup>
        {sounds.endWhistle || sounds.vibrations ? <AlertStatus /> : null}
      </View>

      <View style={styles.section}>
        <SectionTitle>{t('Écran pendant le match')}</SectionTitle>
        <SettingsGroup>
          <SwitchRow
            first
            label={t('Garder l’écran allumé')}
            description={t('L’écran ne se met pas en veille tant que le match n’est pas terminé.')}
            icon="sunny"
            value={screen.keepAwake}
            onChange={(keepAwake) => updateScreen({ keepAwake })}
            testID="keep-awake"
          />
          <SwitchRow
            label={t('Mème à chaque but')}
            description={t('Un dessin s’affiche quelques secondes, sans bloquer le bouton BUT.')}
            icon="happy"
            value={screen.memes}
            onChange={(memes) => updateScreen({ memes })}
            testID="memes"
          />
        </SettingsGroup>
        {screen.keepAwake ? (
          <>
            <Muted>{t('Baisser la luminosité pour économiser la batterie :')}</Muted>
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
              {t(
                'La luminosité passe au minimum, puis revient dès que tu touches l’écran. Ce toucher compte normalement : un appui sur BUT enregistre bien le but.',
              )}
            </Muted>
          </>
        ) : (
          <Muted>{t('L’écran s’éteindra selon le réglage de veille du téléphone.')}</Muted>
        )}
      </View>

      <LanguageSection />

      <BackupSection />
    </Screen>
  );
}

const LANGUAGE_OPTIONS: { value: Language; label: string }[] = [
  { value: 'fr', label: msg('Français') },
  { value: 'en', label: msg('English') },
];

function LanguageSection() {
  const styles = useStyles();
  const { language, changeLanguage } = useLanguage();
  return (
    <View style={styles.section}>
      <SectionTitle>{t('Langue')}</SectionTitle>
      <SettingsGroup radio>
        {LANGUAGE_OPTIONS.map((option, i) => (
          <RadioRow
            key={option.value}
            first={i === 0}
            label={option.label}
            icon="language"
            selected={option.value === language}
            onPress={() => changeLanguage(option.value)}
            testID={`language-${option.value}`}
          />
        ))}
      </SettingsGroup>
    </View>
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
      <Muted>{t('Pour être prévenu écran éteint, Five a besoin de :')}</Muted>
      <SettingsGroup>
        <StatusRow
          first
          label={t('Notifications')}
          description={
            permission === 'granted'
              ? t('Autorisées.')
              : permission === 'denied'
                ? t('Refusées. À autoriser dans les réglages du téléphone.')
                : t('Pas encore autorisées.')
          }
          icon="notifications"
          ok={permission === 'granted'}
          actionLabel={permission === 'denied' ? t('Ouvrir') : t('Autoriser')}
          onAction={allowNotifications}
          testID="alert-notifications"
        />
        {Platform.OS === 'android' ? (
          <StatusRow
            label={t('Heure exacte')}
            description={
              exact
                ? t('Autorisée : l’alerte sonne pile à la fin.')
                : t('Sans elle, l’alerte peut arriver avec du retard. Réglage « Alarmes et rappels ».')
            }
            icon="alarm"
            ok={exact}
            actionLabel={t('Autoriser')}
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
