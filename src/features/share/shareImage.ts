import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { t } from '@/i18n/i18n';

export type ViewHandle = ComponentRef<typeof View>;

/**
 * Photographie une vue (la carte du match) en PNG et ouvre le menu de partage du téléphone.
 * La vue doit être affichée à l'écran et avoir `collapsable={false}` (exigence d'Android).
 */
export async function shareViewAsImage(view: RefObject<ViewHandle | null>, fileName: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error(t('Le partage de fichiers n’est pas disponible sur cet appareil.'));
  }
  const uri = await captureRef(view, { format: 'png', result: 'tmpfile', fileName });
  await Sharing.shareAsync(uri, {
    mimeType: 'image/png',
    UTI: 'public.png',
    dialogTitle: t('Partager le match'),
  });
}
