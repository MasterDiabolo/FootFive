import { msg, t } from '@/i18n/i18n';

/** Sons proposés pour un but. Les fichiers correspondants sont dans assets/sounds/. */
export const GOAL_SOUNDS = [
  { id: 'horn', label: msg('Corne de supporter') },
  { id: 'whistle', label: msg('Sifflet') },
  { id: 'fanfare', label: msg('Fanfare') },
  { id: 'bell', label: msg('Cloche') },
  { id: 'buzzer', label: msg('Buzzer') },
  { id: 'arcade', label: msg('Arcade') },
] as const;

export type GoalSoundId = (typeof GOAL_SOUNDS)[number]['id'];
/** Ce que l'utilisateur choisit : un son précis, un son au hasard à chaque but, ou aucun son. */
export type GoalSoundChoice = GoalSoundId | 'random' | 'none';

export interface SoundPreferences {
  goalSound: GoalSoundChoice;
  /** Coup de sifflet final, dans l'application et en notification si l'écran est éteint. */
  endWhistle: boolean;
  vibrations: boolean;
}

export const DEFAULT_SOUND_PREFERENCES: SoundPreferences = {
  goalSound: 'horn',
  endWhistle: true,
  vibrations: true,
};

const GOAL_SOUND_IDS: readonly string[] = GOAL_SOUNDS.map((s) => s.id);

export function isGoalSoundId(value: unknown): value is GoalSoundId {
  return typeof value === 'string' && GOAL_SOUND_IDS.includes(value);
}

export function parseGoalSound(value: string | undefined): GoalSoundChoice {
  if (value === 'random' || value === 'none' || isGoalSoundId(value)) return value;
  return DEFAULT_SOUND_PREFERENCES.goalSound;
}

export function parseFlag(value: string | undefined, fallback: boolean): boolean {
  if (value === '1') return true;
  if (value === '0') return false;
  return fallback;
}

export const formatFlag = (value: boolean) => (value ? '1' : '0');

/**
 * Son à jouer pour un but. En mode aléatoire, on évite de rejouer le même son deux fois de suite.
 * `random` renvoie un nombre dans [0, 1), comme Math.random.
 */
export function pickGoalSound(
  choice: GoalSoundChoice,
  previous: GoalSoundId | null,
  random: () => number = Math.random,
): GoalSoundId | null {
  if (choice === 'none') return null;
  if (choice !== 'random') return choice;
  const candidates = GOAL_SOUND_IDS.filter((id) => id !== previous) as GoalSoundId[];
  const index = Math.min(candidates.length - 1, Math.floor(random() * candidates.length));
  return candidates[index];
}

export function goalSoundLabel(choice: GoalSoundChoice): string {
  if (choice === 'none') return t('Aucun son');
  if (choice === 'random') return t('Aléatoire');
  return t(GOAL_SOUNDS.find((s) => s.id === choice)?.label ?? choice);
}
