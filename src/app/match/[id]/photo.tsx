import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { getMatchDetails } from '@/data/matchRepository';
import { elapsedMs } from '@/domain/clock';
import { buildShareCard } from '@/domain/shareCard';
import { addMatchPhoto, photoUri, removeMatchPhoto, type PhotoSource } from '@/features/photo/matchPhoto';
import { PhotoCard } from '@/features/photo/PhotoCard';
import { shareViewAsImage, type ViewHandle } from '@/features/share/shareImage';
import { useDb } from '@/hooks/DbContext';
import { t } from '@/i18n/i18n';
import { AppButton } from '@/ui/AppButton';
import { confirm, showError } from '@/ui/confirm';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { Muted } from '@/ui/Text';
import { spacing } from '@/ui/theme';

/** Photo de groupe d'un match : la prendre, la partager avec le score, la refaire ou l'enlever. */
export default function MatchPhotoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const [details, setDetails] = useState(() => getMatchDetails(db, id));
  const [openedAt] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  /** Photo affichée : la partager avant donnerait une image vide. */
  const [readyFile, setReadyFile] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const card = useRef<ViewHandle>(null);

  if (!details) {
    return (
      <Screen>
        <EmptyState icon="alert-circle-outline" title={t('Match introuvable')} />
        <AppButton label={t("Retour à l'accueil")} onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const { match } = details;
  const reload = () => setDetails(getMatchDetails(db, id));

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const add = (source: PhotoSource) =>
    run(async () => {
      if (!(await addMatchPhoto(db, match.id, source))) return;
      setMissing(false);
      reload();
    });

  const share = () =>
    run(() =>
      shareViewAsImage(card, `five-photo-${new Date(match.startedAt).toISOString().slice(0, 10)}`, 'jpg'),
    );

  const onRemove = () =>
    confirm({
      title: t('Supprimer la photo ?'),
      message: t('Elle sera effacée de Five. Les photos déjà partagées ne changent pas.'),
      confirmLabel: t('Supprimer'),
      destructive: true,
      onConfirm: () => {
        removeMatchPhoto(db, match.id);
        reload();
      },
    });

  const sources = (
    <View style={styles.row}>
      <AppButton
        label={match.photoFile ? t('Refaire') : t('Prendre la photo')}
        icon="camera"
        variant={match.photoFile ? 'secondary' : 'primary'}
        onPress={() => add('camera')}
        disabled={busy}
        style={styles.flex}
        testID="photo-camera"
      />
      <AppButton
        label={t('Galerie')}
        icon="images-outline"
        variant="secondary"
        onPress={() => add('library')}
        disabled={busy}
        style={styles.flex}
        testID="photo-library"
      />
    </View>
  );

  if (match.photoFile === null) {
    return (
      <Screen>
        <EmptyState
          icon="camera-outline"
          title={t('Pas encore de photo')}
          message={t('Rassemble les deux équipes, puis prends la photo ou choisis-la dans la galerie.')}
        />
        {sources}
      </Screen>
    );
  }

  const file = match.photoFile;
  const played = match.playedDurationMs ?? elapsedMs(match, openedAt);
  return (
    <Screen
      footer={
        <AppButton
          label={t('PARTAGER LA PHOTO')}
          icon="share-social"
          onPress={share}
          disabled={busy || readyFile !== file}
          testID="share-photo"
        />
      }
    >
      <PhotoCard
        key={file}
        ref={card}
        uri={photoUri(file)}
        data={buildShareCard(details, played)}
        onReady={() => setReadyFile(file)}
        onError={() => setMissing(true)}
      />
      <Muted style={styles.center}>
        {missing
          ? t('Cette photo est introuvable sur le téléphone. Tu peux la refaire.')
          : t('La photo reste sur ton téléphone tant que tu ne la partages pas.')}
      </Muted>
      {sources}
      <AppButton
        label={t('Supprimer la photo')}
        icon="trash-outline"
        variant="ghost"
        onPress={onRemove}
        disabled={busy}
        testID="remove-photo"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
});
