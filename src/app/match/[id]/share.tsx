import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import * as clock from '@/domain/clock';
import { buildShareCard } from '@/domain/shareCard';
import { buildShareText } from '@/domain/shareText';
import { getMatchDetails } from '@/data/matchRepository';
import { MatchCard } from '@/features/share/MatchCard';
import { shareViewAsImage, type ViewHandle } from '@/features/share/shareImage';
import { useDb } from '@/hooks/DbContext';
import { AppButton } from '@/ui/AppButton';
import { showError } from '@/ui/confirm';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { Muted } from '@/ui/Text';
import { spacing } from '@/ui/theme';
import { t } from '@/i18n/i18n';

/** Aperçu de l'image du match, puis partage (image ou texte) par le menu du téléphone. */
export default function ShareMatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const details = useMemo(() => getMatchDetails(db, id), [db, id]);
  const [openedAt] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const card = useRef<ViewHandle>(null);

  if (!details) {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title={t('Match introuvable')}
          message={t('Il a peut-être été supprimé.')}
        />
        <AppButton label={t("Retour à l'accueil")} onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const played = details.match.playedDurationMs ?? clock.elapsedMs(details.match, openedAt);
  const data = buildShareCard(details, played);

  const shareImage = async () => {
    setBusy(true);
    try {
      await shareViewAsImage(card, `five-${new Date(details.match.startedAt).toISOString().slice(0, 10)}`);
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const shareText = async () => {
    try {
      await Share.share({ message: buildShareText(details, played) });
    } catch (e) {
      showError(e);
    }
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton
            label={t('Texte')}
            icon="chatbox-ellipses-outline"
            variant="secondary"
            onPress={shareText}
            style={styles.flex}
            testID="share-text"
            accessibilityHint={t('Partage le résumé du match en texte')}
          />
          <AppButton
            label={t('PARTAGER L’IMAGE')}
            icon="image-outline"
            onPress={shareImage}
            disabled={busy}
            style={styles.wide}
            testID="share-image"
          />
        </View>
      }
    >
      <MatchCard ref={card} data={data} />
      <Muted style={styles.center}>
        {t('L’image ci-dessus est envoyée telle quelle (WhatsApp, messages, réseaux…).')}
      </Muted>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  wide: { flex: 2 },
  center: { textAlign: 'center' },
});
