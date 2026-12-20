import * as Brightness from 'expo-brightness';
import { Platform } from 'react-native';

/**
 * Luminosité de l'application seulement : aucune autorisation n'est nécessaire.
 * - Android : réglage propre à la fenêtre de l'application, la luminosité du téléphone n'est pas
 *   modifiée et revient d'elle-même quand on quitte l'application.
 * - iPhone : c'est la luminosité générale ; on la remet donc à sa valeur d'avant nous-mêmes.
 */

/** Presque noir, mais l'écran reste lisible de près. */
export const DIM_LEVEL = 0.01;

let saved: number | null = null;
let queue: Promise<void> = Promise.resolve();

/** Les changements sont appliqués dans l'ordre, même s'ils s'enchaînent très vite. */
function enqueue(task: () => Promise<void>): Promise<void> {
  queue = queue.then(task).catch(() => undefined); // la luminosité est un confort : jamais bloquant
  return queue;
}

export function dimScreen(): Promise<void> {
  return enqueue(async () => {
    if (Platform.OS === 'ios' && saved === null) saved = await Brightness.getBrightnessAsync();
    await Brightness.setBrightnessAsync(DIM_LEVEL);
  });
}

export function restoreScreen(): Promise<void> {
  return enqueue(async () => {
    if (Platform.OS === 'android') {
      await Brightness.restoreSystemBrightnessAsync();
    } else if (saved !== null) {
      const previous = saved;
      saved = null;
      await Brightness.setBrightnessAsync(previous);
    }
  });
}
