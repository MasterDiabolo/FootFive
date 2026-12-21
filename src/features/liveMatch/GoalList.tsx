import { StyleSheet, Text, View } from 'react-native';

import { formatMinute } from '@/domain/minute';
import type { TimelineRow } from '@/domain/stats';
import { IconButton } from '@/ui/IconButton';
import { TeamDot } from '@/ui/TeamDot';
import { font, radius, spacing } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';
import { t } from '@/i18n/i18n';

interface Props {
  rows: readonly TimelineRow[];
  onEdit?: (row: TimelineRow) => void;
  onDelete?: (row: TimelineRow) => void;
  /** Appui sur la ligne : ajouter ou changer la passe. */
  onAssist?: (row: TimelineRow) => void;
}

/** Derniers buts, du plus récent au plus ancien, avec correction et annulation. */
export function GoalList({ rows, onEdit, onDelete, onAssist }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.list} testID="goal-list">
      {[...rows].reverse().map((row, i) => (
        <View
          key={row.goal.id}
          style={[styles.row, i > 0 && styles.separator]}
          testID={`goal-row-${row.goal.id}`}
        >
          <Text style={styles.minute}>{formatMinute(row.minute)}</Text>
          <TeamDot team={row.goal.team} />
          <Text
            style={styles.name}
            numberOfLines={1}
            onPress={onAssist && !row.ownGoal ? () => onAssist(row) : undefined}
          >
            {row.nickname}
            {row.ownGoal ? <Text style={styles.csc}> {t('(csc)')}</Text> : null}
            {row.assist ? <Text style={styles.csc}> 👟 {row.assist}</Text> : null}
          </Text>
          <Text style={styles.score}>
            {row.score.A}-{row.score.B}
          </Text>
          {onEdit ? (
            <IconButton
              icon="swap-horizontal"
              label={t('Corriger le but de {minute}', { minute: formatMinute(row.minute) })}
              onPress={() => onEdit(row)}
            />
          ) : null}
          {onDelete ? (
            <IconButton
              icon="close-circle-outline"
              label={t('Annuler le but de {minute}', { minute: formatMinute(row.minute) })}
              color={colors.danger}
              onPress={() => onDelete(row)}
              testID={`delete-goal-${row.nickname}-${row.minute}`}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  list: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    minHeight: 48,
  },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  minute: { width: 44, color: colors.accentText, fontSize: 16, fontWeight: '800', ...font.tabular },
  name: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  csc: { color: colors.textFaint, fontSize: 13, fontWeight: '400' },
  score: { color: colors.textMuted, fontSize: 14, ...font.tabular },
}));
