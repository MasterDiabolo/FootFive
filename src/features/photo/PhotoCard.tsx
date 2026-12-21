import { useState, type Ref } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import type { ShareCardData, ShareCardTeam } from '@/domain/shareCard';
import type { ViewHandle } from '@/features/share/shareImage';
import { t } from '@/i18n/i18n';
import { font, palettes, radius, spacing } from '@/ui/theme';

/** Comme la carte du match : toujours en sombre, la même image pour tout le monde. */
const colors = palettes.dark;

interface Props {
  uri: string;
  data: ShareCardData;
  onReady: () => void;
  onError: () => void;
  ref?: Ref<ViewHandle>;
}

/** Photo de groupe avec le score en dessous : l'image partagée. */
export function PhotoCard({ uri, data, onReady, onError, ref }: Props) {
  // Proportions de la photo : personne n'est coupé, qu'elle soit en hauteur ou en largeur.
  const [ratio, setRatio] = useState(4 / 3);
  const [a, b] = data.teams;
  return (
    <View ref={ref} collapsable={false} style={styles.card} testID="photo-card">
      <Image
        source={{ uri }}
        style={[styles.photo, { aspectRatio: ratio }]}
        resizeMode="cover"
        accessibilityLabel={t('Photo de groupe')}
        onLoad={({ nativeEvent: { source } }) => {
          if (source.width > 0 && source.height > 0) setRatio(source.width / source.height);
          onReady();
        }}
        onError={onError}
        testID="group-photo"
      />
      <View style={styles.band}>
        <View style={styles.scoreRow}>
          <TeamName team={a} />
          <Text style={styles.score} testID="photo-score">
            {a.score} – {b.score}
          </Text>
          <TeamName team={b} />
        </View>
        <Text style={styles.footer}>
          <Text style={styles.brand}>⚽ FIVE</Text> · {data.date}
        </Text>
      </View>
    </View>
  );
}

function TeamName({ team }: { team: ShareCardTeam }) {
  return (
    <Text style={[styles.team, { color: colors.teams[team.side] }]} numberOfLines={2}>
      {team.winner ? '🏆 ' : ''}
      {team.name}
    </Text>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.background, borderRadius: radius.lg, overflow: 'hidden' },
  photo: { width: '100%' },
  band: { padding: spacing.md, gap: spacing.xs },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  team: { flex: 1, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  score: { color: colors.text, fontSize: 34, fontWeight: '900', ...font.tabular },
  footer: { color: colors.textMuted, fontSize: 13, textAlign: 'center' },
  brand: { color: colors.accentText, fontWeight: '900' },
});
