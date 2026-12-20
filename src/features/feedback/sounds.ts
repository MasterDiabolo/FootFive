import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import type { GoalSoundId } from '@/domain/sounds';

export type SoundKey = GoalSoundId | 'final';

const SOURCES: Record<SoundKey, number> = {
  horn: require('@/assets/sounds/goal_horn.wav'),
  whistle: require('@/assets/sounds/goal_whistle.wav'),
  fanfare: require('@/assets/sounds/goal_fanfare.wav'),
  bell: require('@/assets/sounds/goal_bell.wav'),
  buzzer: require('@/assets/sounds/goal_buzzer.wav'),
  arcade: require('@/assets/sounds/goal_arcade.wav'),
  final: require('@/assets/sounds/final_whistle.wav'),
};

const players = new Map<SoundKey, AudioPlayer>();
let audioMode: Promise<void> | null = null;

function playerFor(key: SoundKey): AudioPlayer {
  let player = players.get(key);
  if (!player) {
    player = createAudioPlayer(SOURCES[key]);
    players.set(key, player);
  }
  return player;
}

/** Charge les sons à l'avance pour qu'ils partent sans délai au moment du but. */
export function preloadSounds(keys: readonly SoundKey[]): void {
  try {
    for (const key of keys) playerFor(key);
  } catch {
    // le son est un confort : une erreur ne doit rien bloquer
  }
}

/** Joue un son depuis le début. Le volume suit le volume multimédia du téléphone. */
export function playSound(key: SoundKey): void {
  try {
    // Mélangé aux autres sons (musique, etc.), et joué même en mode silencieux sur iPhone.
    audioMode ??= setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(
      () => undefined,
    );
    const player = playerFor(key);
    player.seekTo(0).catch(() => undefined);
    player.play();
  } catch {
    // le son est un confort : une erreur ne doit rien bloquer
  }
}
