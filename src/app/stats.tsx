import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getGlobalStats, type GlobalStats } from '@/data/statsRepository';
import { useDb } from '@/hooks/DbContext';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { StatTile } from '@/ui/StatTile';
import { SectionTitle } from '@/ui/Text';
import { font, radius, spacing } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';

export default function StatsScreen() {
  const styles = useStyles();
  const db = useDb();
  const [stats, setStats] = useState<GlobalStats | null>(null);
  useFocusEffect(useCallback(() => setStats(getGlobalStats(db)), [db]));

  if (!stats) return null;
  if (stats.matchCount === 0) {
    return (
      <Screen>
        <EmptyState
          icon="podium-outline"
          title="Pas encore de statistiques"
          message="Termine un premier match pour voir les classements."
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.tiles}>
        <StatTile label="Matchs joués" value={String(stats.matchCount)} />
        <StatTile label="Buts marqués" value={String(stats.goalCount)} />
        <StatTile
          label="Buts par match"
          value={stats.averageGoals.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}
        />
        <StatTile label="Joueurs" value={String(stats.players.length)} />
      </View>

      <SectionTitle>Meilleurs buteurs</SectionTitle>
      <View style={styles.table}>
        <View style={[styles.tr, styles.th]}>
          <Text style={[styles.cRank, styles.thText]}>#</Text>
          <Text style={[styles.cName, styles.thText]}>Joueur</Text>
          <Text style={[styles.cNum, styles.thText]}>Matchs</Text>
          <Text style={[styles.cNum, styles.thText]}>Vict.</Text>
          <Text style={[styles.cNum, styles.thText]}>Buts</Text>
        </View>
        {stats.players.map((p, i) => (
          <View
            key={p.playerId}
            style={styles.tr}
            accessible
            accessibilityLabel={`${p.rank}e, ${p.nickname}, ${p.goals} buts, ${p.matches} matchs, ${p.wins} victoires`}
          >
            <Text style={[styles.cRank, styles.td, styles.muted]}>
              {i === 0 || stats.players[i - 1].rank !== p.rank ? p.rank : ''}
            </Text>
            <Text style={[styles.cName, styles.td]} numberOfLines={1}>
              {p.nickname}
            </Text>
            <Text style={[styles.cNum, styles.td, styles.muted]}>{p.matches}</Text>
            <Text style={[styles.cNum, styles.td, styles.muted]}>{p.wins}</Text>
            <Text style={[styles.cNum, styles.td, styles.goals]}>{p.goals}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const useStyles = createThemedStyles((colors) => ({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  table: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  th: { borderTopWidth: 0, backgroundColor: colors.surfaceRaised },
  thText: { color: colors.textMuted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  td: { color: colors.text, fontSize: 16, ...font.tabular },
  muted: { color: colors.textMuted },
  goals: { fontWeight: '900' },
  cRank: { width: 28 },
  cName: { flex: 1 },
  cNum: { width: 56, textAlign: 'right' },
}));
