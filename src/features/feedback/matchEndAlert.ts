import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { AppState, Platform } from 'react-native';

import {
  FINAL_WHISTLE_FILE,
  MATCH_END_ALERT_PREFIX,
  MATCH_END_CHANNELS,
  MATCH_END_VIBRATION_PATTERN,
  isMatchEndAlert,
  planKeeperAlerts,
  planMatchEndAlert,
  type MatchEndAlertPlan,
} from '@/domain/matchEndAlert';
import type { SoundPreferences } from '@/domain/sounds';
import type { MatchDetails } from '@/domain/types';
import { getLanguage, t, type Language } from '@/i18n/i18n';

/**
 * Programmation de la notification de fin de match auprès du système.
 * Toutes les erreurs sont avalées : l'alerte est un confort, elle ne doit jamais bloquer le match.
 */

let prepared: Promise<void> | null = null;
let preparedLanguage: Language | null = null;

/** Comportement au premier plan et canaux Android. Idempotent ; refait si la langue change (nom des canaux). */
export function prepareMatchEndAlerts(): Promise<void> {
  if (preparedLanguage !== getLanguage()) prepared = null;
  preparedLanguage = getLanguage();
  prepared ??= (async () => {
    Notifications.setNotificationHandler({
      // Application à l'écran : c'est elle qui joue le sifflet. La notification serait un doublon.
      handleNotification: async (notification) => {
        const show = !isMatchEndAlert(notification.request.identifier);
        return { shouldPlaySound: show, shouldSetBadge: false, shouldShowBanner: show, shouldShowList: show };
      },
    });
    if (Platform.OS !== 'android') return;
    await Promise.all(
      Object.values(MATCH_END_CHANNELS).map((channel) =>
        Notifications.setNotificationChannelAsync(channel.id, {
          name: t(channel.name),
          description: t('Prévient quand le chrono atteint zéro, même écran éteint.'),
          importance: AndroidImportance.HIGH,
          sound: channel.sound ? FINAL_WHISTLE_FILE : null,
          enableVibrate: channel.vibration,
          vibrationPattern: channel.vibration ? MATCH_END_VIBRATION_PATTERN : null,
          lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
        }),
      ),
    );
  })().catch(() => {
    prepared = null; // on réessaiera au prochain appel
  });
  return prepared;
}

export type AlertPermission = 'granted' | 'denied' | 'undetermined';

export async function getAlertPermission(): Promise<AlertPermission> {
  try {
    const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
    if (granted) return 'granted';
    return canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'denied';
  }
}

/** Affiche la demande système si elle n'a jamais été faite. Renvoie l'état final. */
export async function requestAlertPermission(): Promise<AlertPermission> {
  await prepareMatchEndAlerts(); // Android 13+ : la demande n'apparaît qu'une fois un canal créé
  const current = await getAlertPermission();
  if (current !== 'undetermined') return current;
  try {
    const { granted } = await Notifications.requestPermissionsAsync();
    return granted ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

/** Android 12+ : sans cette autorisation, la notification peut arriver en retard. */
export async function hasExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.getExactAlarmPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Ouvre l'écran système « Alarmes et rappels » et attend le retour dans l'application. */
export async function requestExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

let queue: Promise<void> = Promise.resolve();

/**
 * Met la notification en accord avec l'état du match : annule l'ancienne, programme la nouvelle
 * si le chrono tourne. Les appels sont traités dans l'ordre (pause puis reprise rapides, etc.).
 */
export function syncMatchEndAlert(
  details: MatchDetails | undefined,
  prefs: Pick<SoundPreferences, 'endWhistle' | 'vibrations'>,
): Promise<void> {
  queue = queue.then(() => applyMatchEndAlert(details, prefs)).catch(() => undefined);
  return queue;
}

async function applyMatchEndAlert(
  details: MatchDetails | undefined,
  prefs: Pick<SoundPreferences, 'endWhistle' | 'vibrations'>,
) {
  await prepareMatchEndAlerts();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((request) => isMatchEndAlert(request.identifier))
      .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  );

  const plan = planMatchEndAlert(details, prefs, Date.now());
  if (!plan) {
    // Match terminé ou à la mi-temps, application à l'écran : l'alerte restée dans le volet des
    // notifications ne sert plus. (En arrière-plan, on la laisse : la retirer couperait son son.)
    if (details && details.match.status !== 'running' && AppState.currentState === 'active') {
      await Notifications.dismissNotificationAsync(MATCH_END_ALERT_PREFIX + details.match.id);
    }
    return;
  }
  if ((await getAlertPermission()) !== 'granted') return;
  for (const next of [plan, ...planKeeperAlerts(details, prefs, Date.now())]) await schedule(next);
}

async function schedule(plan: MatchEndAlertPlan) {
  await Notifications.scheduleNotificationAsync({
    identifier: plan.identifier,
    content: {
      title: plan.title,
      body: plan.body,
      sound: plan.channel.sound ? FINAL_WHISTLE_FILE : false,
      vibrate: plan.channel.vibration ? MATCH_END_VIBRATION_PATTERN : undefined,
      priority: Notifications.AndroidNotificationPriority.MAX,
      data: { matchId: plan.matchId },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: plan.at,
      channelId: plan.channel.id,
    },
  });
}
