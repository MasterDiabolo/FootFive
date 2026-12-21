import { Text, View } from 'react-native';

import type { PlayerTrophy } from '@/domain/trophies';
import { t } from '@/i18n/i18n';
import { radius, spacing } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';

/** Tous les trophées : ceux gagnés en couleur, les autres estompés avec l'avancement. */
export function TrophyGrid({ trophies }: { trophies: readonly PlayerTrophy[] }) {
  const styles = useStyles();
  return (
    <View style={styles.grid} testID="trophies">
      {trophies.map(({ trophy, progress, wonIn }) => (
        <View
          key={trophy.id}
          style={[styles.tile, wonIn !== null && styles.won]}
          accessible
          accessibilityLabel={
            wonIn !== null
              ? t('{name}, gagné. {description}', {
                  name: t(trophy.name),
                  description: t(trophy.description),
                })
              : t('{name}, {n} sur {target}. {description}', {
                  name: t(trophy.name),
                  n: progress,
                  target: trophy.target,
                  description: t(trophy.description),
                })
          }
          testID={`trophy-${trophy.id}`}
        >
          <Text style={[styles.icon, wonIn === null && styles.faded]}>{trophy.icon}</Text>
          <Text style={[styles.name, wonIn === null && styles.muted]} numberOfLines={1} adjustsFontSizeToFit>
            {t(trophy.name)}
          </Text>
          <Text style={styles.description} numberOfLines={2}>
            {t(trophy.description)}
          </Text>
          <Text style={wonIn !== null ? styles.done : styles.progress}>
            {wonIn !== null ? '✓' : `${progress} / ${trophy.target}`}
          </Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    flexBasis: '30%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
  },
  won: { borderColor: colors.primary, borderWidth: 2 },
  icon: { fontSize: 28 },
  faded: { opacity: 0.35 },
  name: { color: colors.text, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  muted: { color: colors.textMuted },
  description: { color: colors.textMuted, fontSize: 12, textAlign: 'center', minHeight: 32 },
  done: { color: colors.primaryText, fontSize: 14, fontWeight: '900' },
  progress: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
}));
