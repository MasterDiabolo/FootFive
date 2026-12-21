import * as Haptics from 'expo-haptics';
import { AppState, Vibration } from 'react-native';

import { MATCH_END_VIBRATION_PATTERN } from '@/domain/matchEndAlert';
import { pickGoalSound, type GoalSoundId, type SoundPreferences } from '@/domain/sounds';

import { playSound } from './sounds';

/** Sons et vibrations du match, selon les réglages de l'utilisateur. */

const haptic = (fn: () => Promise<void>) => {
  fn().catch(() => undefined); // le retour haptique est un confort : une erreur ne doit rien bloquer
};

let lastGoalSound: GoalSoundId | null = null;

/** Appui sur BUT : petit retour tactile immédiat, avant le choix du buteur. */
export function goalPressedFeedback(prefs: SoundPreferences): void {
  if (prefs.vibrations) haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
}

/** But enregistré : son choisi (ou tiré au hasard) et vibration. */
export function goalRecordedFeedback(prefs: SoundPreferences): void {
  const sound = pickGoalSound(prefs.goalSound, lastGoalSound);
  if (sound) {
    lastGoalSound = sound;
    playSound(sound);
  }
  if (prefs.vibrations) haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

/**
 * Fin du match, application à l'écran : sifflet final et longue vibration.
 * Application en arrière-plan : rien ici, c'est la notification programmée qui prévient.
 */
export function matchEndFeedback(prefs: SoundPreferences): void {
  if (AppState.currentState !== 'active') return;
  if (prefs.endWhistle) playSound('final');
  if (prefs.vibrations) Vibration.vibrate(MATCH_END_VIBRATION_PATTERN);
}

/** Vibration de la mi-temps : deux coups brefs. */
export const HALF_TIME_VIBRATION_PATTERN = [0, 400, 200, 400];

/** Mi-temps, application à l'écran : coup de sifflet et vibration brève. */
export function halfTimeFeedback(prefs: SoundPreferences): void {
  if (AppState.currentState !== 'active') return;
  if (prefs.endWhistle) playSound('whistle');
  if (prefs.vibrations) Vibration.vibrate(HALF_TIME_VIBRATION_PATTERN);
}

/** Changement de gardien, application à l'écran : cloche et vibration brève. */
export function keeperChangeFeedback(prefs: SoundPreferences): void {
  if (AppState.currentState !== 'active') return;
  if (prefs.endWhistle) playSound('bell');
  if (prefs.vibrations) Vibration.vibrate(HALF_TIME_VIBRATION_PATTERN);
}

/** Écoute d'un son depuis les réglages. */
export function previewGoalSound(sound: GoalSoundId): void {
  playSound(sound);
}
