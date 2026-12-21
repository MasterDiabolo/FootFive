import { Text, View } from 'react-native';

import { formatRemaining } from '@/domain/clock';
import type { KeeperState } from '@/domain/keeper';
import { t } from '@/i18n/i18n';
import { radius, spacing } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';

/** Gardiens du moment et temps avant le prochain changement. */
export function KeeperBar({ state }: { state: KeeperState }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const next = state.nextInMs === null ? null : formatRemaining(state.nextInMs);
  return (
    <View
      style={styles.bar}
      accessible
      accessibilityLabel={
        next === null
          ? t('Gardiens : {a} et {b}', { a: state.keepers.A, b: state.keepers.B })
          : t('Gardiens : {a} et {b}. Changement dans {time}', {
              a: state.keepers.A,
              b: state.keepers.B,
              time: next,
            })
      }
      testID="keepers"
    >
      <Text style={styles.names} numberOfLines={1}>
        🧤 <Text style={{ color: colors.teams.A }}>{state.keepers.A}</Text>
        {' · '}
        <Text style={{ color: colors.teams.B }}>{state.keepers.B}</Text>
      </Text>
      {next === null ? null : (
        <Text style={styles.next} testID="keeper-next">
          ⇄ {next}
        </Text>
      )}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  names: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '800' },
  next: { color: colors.textMuted, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
}));
