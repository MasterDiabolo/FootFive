import { StyleSheet, Text, View } from 'react-native';

import { ordinal } from '@/domain/career';
import { assistsLabel, goalsLabel, type ScorerRow } from '@/domain/stats';
import { TeamDot } from '@/ui/TeamDot';
import { font, radius, spacing } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';
import { t } from '@/i18n/i18n';

/** Classement des buteurs : rang (ex æquo partagés), surnom, équipe, buts. */
export function Scoreboard({ rows, compact = false }: { rows: readonly ScorerRow[]; compact?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.table} testID="scoreboard">
      {rows.map((row, i) => {
        // Rang affiché une seule fois par groupe d'ex æquo, et pas pour les joueurs sans but.
        const showRank = row.goals > 0 && (i === 0 || rows[i - 1].rank !== row.rank);
        return (
          <View
            key={row.playerId}
            style={[styles.row, compact && styles.rowCompact, i > 0 && styles.separator]}
            accessible
            accessibilityLabel={`${ordinal(row.rank)}, ${row.nickname}, ${goalsLabel(row.goals)}${row.assists > 0 ? `, ${assistsLabel(row.assists)}` : ''}`}
            testID={`scorer-${row.nickname}`}
          >
            <Text style={[styles.rank, row.rank === 1 && row.goals > 0 && styles.leader]}>
              {showRank ? `${row.rank}.` : ''}
            </Text>
            <TeamDot team={row.team} />
            <Text style={styles.name} numberOfLines={1}>
              {row.nickname}
              {row.ownGoals > 0 ? (
                <Text style={styles.csc}>
                  {' '}
                  {row.ownGoals} {t('csc')}
                </Text>
              ) : null}
              {row.assists > 0 ? <Text style={styles.csc}> 👟 {row.assists}</Text> : null}
            </Text>
            <Text style={[styles.goals, row.goals === 0 && styles.zero]}>{row.goals}</Text>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  table: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  rowCompact: { minHeight: 40 },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rank: { width: 28, color: colors.textMuted, fontSize: 15, fontWeight: '700', ...font.tabular },
  leader: { color: colors.accentText },
  name: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '600' },
  csc: { color: colors.textFaint, fontSize: 13, fontWeight: '400' },
  goals: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '900',
    minWidth: 32,
    textAlign: 'right',
    ...font.tabular,
  },
  zero: { color: colors.textFaint },
}));
