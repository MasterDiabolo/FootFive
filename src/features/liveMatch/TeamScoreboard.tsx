import { Text, View } from 'react-native';

import type { TeamSide } from '@/domain/types';
import { font, radius, spacing } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';
import { t } from '@/i18n/i18n';

const SIDES: TeamSide[] = ['A', 'B'];

/**
 * Tableau de score du match : un panneau par équipe, à sa couleur, avec un très grand chiffre.
 * Lisible de loin, posé au bord du terrain.
 */
export function TeamScoreboard({
  teamNames,
  score,
  big = false,
}: {
  teamNames: Record<TeamSide, string>;
  score: Record<TeamSide, number>;
  big?: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={t('Score : {teamA} {scoreA}, {teamB} {scoreB}', {
        teamA: teamNames.A,
        scoreA: score.A,
        teamB: teamNames.B,
        scoreB: score.B,
      })}
      testID="score-header"
    >
      {SIDES.map((side) => (
        <View
          key={side}
          style={[
            styles.panel,
            { backgroundColor: colors.teamSurface[side], borderColor: colors.teams[side] },
          ]}
          testID={`team-score-${side}`}
        >
          <Text
            style={[styles.name, { color: colors.teams[side] }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {teamNames[side]}
          </Text>
          <Text style={[styles.score, big && styles.scoreBig]} testID={`team-score-${side}-value`}>
            {score[side]}
          </Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  row: { flexDirection: 'row', gap: spacing.md },
  panel: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 2,
  },
  name: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
  score: { color: colors.text, fontSize: 64, lineHeight: 70, fontWeight: '900', ...font.tabular },
  scoreBig: { fontSize: 88, lineHeight: 96 },
}));
