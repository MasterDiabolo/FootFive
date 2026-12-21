import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking } from 'react-native';

import type { Db } from '@/data/db';
import { deleteMatch, getMatch, setMatchPhoto } from '@/data/matchRepository';
import { getSetting, removeSetting, setSetting } from '@/data/settingsRepository';
import { t } from '@/i18n/i18n';

/**
 * Photo de groupe d'un match. Elle est copiée dans le dossier privé de l'application : elle ne
 * quitte le téléphone que si on la partage.
 */

export type PhotoSource = 'camera' | 'library';

/** Match dont la photo est en cours : Android peut fermer l'application pendant la prise de vue. */
const PENDING_KEY = 'pendingPhotoMatch';

const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8 };

const folder = () => new Directory(Paths.document, 'photos');

export const photoUri = (fileName: string) => new File(folder(), fileName).uri;

function removeFile(fileName: string | null) {
  if (fileName === null) return;
  const file = new File(folder(), fileName);
  if (file.exists) file.delete();
}

async function keepPhoto(db: Db, matchId: string, uri: string): Promise<void> {
  const target = folder();
  target.create({ intermediates: true, idempotent: true });
  // Un nom nouveau à chaque photo : l'ancienne image ne reste pas affichée depuis le cache.
  const extension = /\.(png|webp|heic)$/i.exec(uri)?.[0].toLowerCase() ?? '.jpg';
  const fileName = `${matchId}-${Date.now()}${extension}`;
  await new File(uri).copy(new File(target, fileName));
  removeFile(setMatchPhoto(db, matchId, fileName));
}

/** Prend ou choisit la photo du match. Renvoie false si rien n'a été pris. */
export async function addMatchPhoto(db: Db, matchId: string, source: PhotoSource): Promise<boolean> {
  if (source === 'camera' && !(await canUseCamera())) return false;
  setSetting(db, PENDING_KEY, matchId);
  try {
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(OPTIONS)
        : await ImagePicker.launchImageLibraryAsync(OPTIONS);
    if (result.canceled) return false;
    await keepPhoto(db, matchId, result.assets[0].uri);
    return true;
  } finally {
    removeSetting(db, PENDING_KEY);
  }
}

async function canUseCamera(): Promise<boolean> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (permission.granted) return true;
  Alert.alert(
    t('Appareil photo non autorisé'),
    t('Autorise l’appareil photo pour Five, ou choisis une photo dans la galerie.'),
    permission.canAskAgain
      ? undefined
      : [
          { text: t('Annuler'), style: 'cancel' },
          { text: t('Ouvrir les réglages'), onPress: () => void Linking.openSettings() },
        ],
  );
  return false;
}

/** Au lancement : récupère une photo prise juste avant qu'Android ne ferme l'application. */
export async function recoverPendingPhoto(db: Db): Promise<void> {
  const matchId = getSetting(db, PENDING_KEY);
  if (matchId === undefined) return;
  removeSetting(db, PENDING_KEY);
  const result = await ImagePicker.getPendingResultAsync();
  if (!result || !('assets' in result) || !result.assets || !getMatch(db, matchId)) return;
  await keepPhoto(db, matchId, result.assets[0].uri);
}

export function removeMatchPhoto(db: Db, matchId: string): void {
  removeFile(setMatchPhoto(db, matchId, null));
}

/** Supprime le match et sa photo. */
export function deleteMatchAndPhoto(db: Db, matchId: string): void {
  const photo = getMatch(db, matchId)?.photoFile ?? null;
  deleteMatch(db, matchId);
  removeFile(photo);
}
