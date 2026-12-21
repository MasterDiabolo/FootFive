import { useRef, type ComponentRef } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { formatAverage } from '@/domain/career';
import type { EvolutionPoint } from '@/domain/evolution';
import { goalsLabel } from '@/domain/stats';
import { locale, t } from '@/i18n/i18n';
import { font, radius, spacing } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';

const HEIGHT = 120;

/** Buts par match dans le temps (barres) et moyenne depuis le début (trait). Défile vers les anciens. */
export function GoalChart({ points }: { points: readonly EvolutionPoint[] }) {
  const styles = useStyles();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const max = Math.max(1, ...points.map((p) => p.goals));
  const y = (value: number) => (value / max) * HEIGHT;
  const day = new Intl.DateTimeFormat(locale(), { day: '2-digit', month: '2-digit' });
  const last = points[points.length - 1];
  return (
    <View style={styles.box} testID="goal-chart">
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.bars}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        {points.map((p) => (
          <View
            key={p.matchId}
            style={styles.column}
            accessible
            accessibilityLabel={`${day.format(p.startedAt)}, ${goalsLabel(p.goals)}`}
          >
            <Text style={styles.value}>{p.goals}</Text>
            <View style={styles.plot}>
              <View
                style={[styles.bar, { height: Math.max(3, y(p.goals)) }, p.goals === 0 && styles.empty]}
              />
              <View style={[styles.average, { bottom: y(p.average) - 1 }]} />
            </View>
            <Text style={styles.date}>{day.format(p.startedAt)}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={styles.legend}>
        <View style={[styles.key, styles.keyBar]} />
        <Text style={styles.legendText}>{t('Buts')}</Text>
        <View style={[styles.key, styles.keyLine]} />
        <Text style={styles.legendText}>
          {t('Moyenne depuis le début ({average})', { average: formatAverage(last?.average ?? 0) })}
        </Text>
      </View>
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  box: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  bars: { flexGrow: 1, alignItems: 'flex-end' },
  column: { width: 44, alignItems: 'center', gap: 2 },
  value: { color: colors.text, fontSize: 13, fontWeight: '800', ...font.tabular },
  plot: { height: HEIGHT, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: colors.primary },
  empty: { backgroundColor: colors.border },
  average: { position: 'absolute', left: 0, right: 0, height: 3, backgroundColor: colors.warning },
  date: { color: colors.textMuted, fontSize: 11, ...font.tabular },
  legend: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs },
  legendText: { color: colors.textMuted, fontSize: 12, marginRight: spacing.sm },
  key: { width: 14 },
  keyBar: { height: 12, borderRadius: 3, backgroundColor: colors.primary },
  keyLine: { height: 3, backgroundColor: colors.warning },
}));
