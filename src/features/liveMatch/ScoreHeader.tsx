import { StyleSheet, Text, View } from 'react-native';

import type { TeamSide } from '@/domain/types';
import { colors, font, spacing } from '@/ui/theme';

export function ScoreHeader({
  teamNames,
  score,
  big = false,
}: {
  teamNames: Record<TeamSide, string>;
  score: Record<TeamSide, number>;
  big?: boolean;
}) {
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${teamNames.A} ${score.A}, ${teamNames.B} ${score.B}`}
      testID="score-header"
    >
      <Text style={[styles.name, { color: colors.teams.A, textAlign: 'right' }]} numberOfLines={1}>
        {teamNames.A}
      </Text>
      <Text style={[styles.score, big && styles.scoreBig]}>
        {score.A} – {score.B}
      </Text>
      <Text style={[styles.name, { color: colors.teams.B }]} numberOfLines={1}>
        {teamNames.B}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { flex: 1, fontSize: 16, fontWeight: '800' },
  score: { color: colors.text, fontSize: 30, fontWeight: '900', ...font.tabular },
  scoreBig: { fontSize: 44 },
});
