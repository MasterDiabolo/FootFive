import { router } from 'expo-router';
import { useState } from 'react';

import type { Match } from '@/domain/types';
import { useDb } from '@/hooks/DbContext';
import { t } from '@/i18n/i18n';
import { AppButton } from '@/ui/AppButton';
import { showError } from '@/ui/confirm';

import { addMatchPhoto } from './matchPhoto';

/** Ouvre l'appareil photo, puis la photo prise ; ou directement la photo si elle existe déjà. */
export function PhotoButton({ match }: { match: Match }) {
  const db = useDb();
  const [busy, setBusy] = useState(false);
  const open = () => router.push({ pathname: '/match/[id]/photo', params: { id: match.id } });

  const onPress = async () => {
    if (match.photoFile !== null) return open();
    setBusy(true);
    try {
      await addMatchPhoto(db, match.id, 'camera');
      // Même sans photo : l'écran propose de réessayer ou de choisir dans la galerie.
      open();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppButton
      label={match.photoFile !== null ? t('Voir la photo de groupe') : t('Prendre une photo de groupe')}
      icon="camera"
      variant="secondary"
      onPress={onPress}
      disabled={busy}
      testID="group-photo-button"
    />
  );
}
