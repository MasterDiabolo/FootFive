import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { t } from '@/i18n/i18n';

/** Écriture et lecture des fichiers de sauvegarde sur le téléphone (le contenu est fait ailleurs). */

const MIME = 'application/json';

/**
 * Demande un dossier (Téléchargements, carte SD…) et y enregistre le fichier.
 * Renvoie false si l'utilisateur a fermé le sélecteur sans choisir.
 */
export async function saveToFolder(content: string, fileName: string): Promise<boolean> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch {
    return false; // sélecteur fermé
  }
  const file = folder.createFile(fileName, MIME);
  await file.write(content);
  return true;
}

/** Ouvre le menu de partage avec le fichier (Drive, e-mail, messagerie…). */
export async function shareFile(content: string, fileName: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error(t('Le partage de fichiers n’est pas disponible sur cet appareil.'));
  }
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(content);
  await Sharing.shareAsync(file.uri, {
    mimeType: MIME,
    UTI: 'public.json',
    dialogTitle: t('Envoyer la sauvegarde'),
  });
}

/** Laisse choisir un fichier et renvoie son texte, ou null si rien n'a été choisi. */
export async function pickTextFile(): Promise<string | null> {
  const picked = await File.pickFileAsync({ mimeTypes: [MIME, 'text/plain', 'application/octet-stream'] });
  if (picked.canceled) return null;
  return picked.result.text();
}
