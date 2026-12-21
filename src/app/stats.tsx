import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  formatAverage,
  formatPercent,
  joinNames,
  ordinal,
  topScorers,
  type Career,
  type Ranked,
} from '@/domain/career';
import { goalsLabel } from '@/domain/stats';
import { getGlobalStats, type GlobalStats } from '@/data/statsRepository';
import { DuoList } from '@/features/stats/DuoList';
import { useDb } from '@/hooks/DbContext';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { StatTile } from '@/ui/StatTile';
import { Muted } from '@/ui/Text';
import { font, radius, spacing } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';
import { msg, t } from '@/i18n/i18n';

type Ranking = 'scorers' | 'assists' | 'general';
type Tab = Ranking | 'duos';

interface Column {
  label: string;
  value: (c: Career) => string;
  strong?: boolean;
  width?: number;
}

const COLUMNS: Record<Ranking, Column[]> = {
  scorers: [
    { label: msg('MJ'), value: (c) => String(c.matches) },
    { label: msg('Moy.'), value: (c) => formatAverage(c.goalsPerMatch) },
    { label: msg('Buts'), value: (c) => String(c.goals), strong: true },
  ],
  assists: [
    { label: msg('MJ'), value: (c) => String(c.matches) },
    { label: msg('Moy.'), value: (c) => formatAverage(c.matches === 0 ? 0 : c.assists / c.matches) },
    { label: msg('Passes'), value: (c) => String(c.assists), strong: true, width: 60 },
  ],
  general: [
    { label: msg('MJ'), value: (c) => String(c.matches), width: 36 },
    { label: msg('V-N-D'), value: (c) => `${c.wins}-${c.draws}-${c.losses}`, width: 64 },
    { label: msg('% V'), value: (c) => formatPercent(c.winRate), width: 52 },
    { label: msg('Pts'), value: (c) => String(c.points), strong: true, width: 40 },
  ],
};

const HELP: Record<Tab, string> = {
  scorers: msg(
    'Buts marqués pour son équipe (les buts contre son camp ne comptent pas). Moy. : buts par match.',
  ),
  assists: msg('Passes décisives ajoutées après un but. Moy. : passes par match.'),
  general: msg('Victoire 3 points, nul 1, défaite 0. À égalité : taux de victoire, puis buts.'),
  duos: msg('Les joueurs qui ont gagné le plus de matchs dans la même équipe.'),
};

/** Dix joueurs font déjà 45 duos : on ne montre que les meilleurs. */
const MAX_DUOS = 20;

export default function StatsScreen() {
  const styles = useStyles();
  const db = useDb();
  const [stats, setStats] = useState<GlobalStats | null>(null);
  const [tab, setTab] = useState<Tab>('scorers');
  useFocusEffect(useCallback(() => setStats(getGlobalStats(db)), [db]));

  if (!stats) return null;
  if (stats.matchCount === 0) {
    return (
      <Screen>
        <EmptyState
          icon="podium-outline"
          title={t('Pas encore de statistiques')}
          message={t('Termine un premier match pour voir les classements.')}
        />
      </Screen>
    );
  }

  const best = topScorers(stats.careers);
  const rankings = { scorers: stats.scorers, assists: stats.passers, general: stats.general };

  return (
    <Screen>
      <View style={styles.tiles}>
        <StatTile label={t('Matchs joués')} value={String(stats.matchCount)} />
        <StatTile label={t('Buts marqués')} value={String(stats.goalCount)} />
        <StatTile label={t('Buts par match')} value={formatAverage(stats.averageGoals)} />
        <StatTile label={t('Joueurs')} value={String(stats.careers.length)} />
      </View>

      {best.length > 0 ? (
        <View
          style={styles.best}
          accessible
          accessibilityLabel={t(
            best.length > 1 ? 'Meilleurs buteurs : {names}, {goals}' : 'Meilleur buteur : {names}, {goals}',
            { names: joinNames(best.map((c) => c.nickname)), goals: goalsLabel(best[0].goals) },
          )}
          testID="best-scorer"
        >
          <Text style={styles.bestIcon}>🏆</Text>
          <View style={styles.flex}>
            <Text style={styles.bestLabel}>
              {best.length > 1 ? t('Meilleurs buteurs') : t('Meilleur buteur')}
            </Text>
            <Text style={styles.bestName}>{joinNames(best.map((c) => c.nickname))}</Text>
            <Muted>
              {goalsLabel(best[0].goals)}
              {best.length === 1
                ? ` · ${t('{average} par match · {percent} de victoires', { average: formatAverage(best[0].goalsPerMatch), percent: formatPercent(best[0].winRate) })}`
                : ''}
            </Muted>
          </View>
        </View>
      ) : null}

      <View style={styles.tabs} accessibilityRole="tablist">
        <TabButton
          label={t('Buteurs')}
          active={tab === 'scorers'}
          onPress={() => setTab('scorers')}
          id="scorers"
        />
        <TabButton
          label={t('Passeurs')}
          active={tab === 'assists'}
          onPress={() => setTab('assists')}
          id="assists"
        />
        <TabButton
          label={t('Général')}
          active={tab === 'general'}
          onPress={() => setTab('general')}
          id="general"
        />
        <TabButton label={t('Duos')} active={tab === 'duos'} onPress={() => setTab('duos')} id="duos" />
      </View>
      <Muted>{t(HELP[tab])}</Muted>

      {tab === 'duos' ? (
        <DuoList duos={stats.duos.slice(0, MAX_DUOS)} />
      ) : (
        <>
          <RankingTable rows={rankings[tab]} columns={COLUMNS[tab]} testID={`ranking-${tab}`} />
          <Muted>{t('Touche un joueur pour ouvrir sa fiche.')}</Muted>
        </>
      )}
    </Screen>
  );
}

function TabButton({
  label,
  active,
  onPress,
  id,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  id: Tab;
}) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      style={[styles.tab, active && styles.tabActive]}
      testID={`stats-tab-${id}`}
    >
      <Text style={[styles.tabText, active && styles.tabTextActive]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function RankingTable({
  rows,
  columns,
  testID,
}: {
  rows: Ranked<Career>[];
  columns: Column[];
  testID: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.table} testID={testID}>
      <View style={[styles.tr, styles.th]}>
        <Text style={[styles.cRank, styles.thText]}>#</Text>
        <Text style={[styles.cName, styles.thText]}>{t('Joueur')}</Text>
        {columns.map((col) => (
          <Text key={col.label} style={[styles.cNum, col.width ? { width: col.width } : null, styles.thText]}>
            {' '}
            {t(col.label)}
          </Text>
        ))}
        <View style={styles.chevron} />
      </View>
      {rows.map(({ rank, item }, i) => (
        <Pressable
          key={item.playerId}
          onPress={() => router.push(`/player/${item.playerId}`)}
          style={({ pressed }) => [styles.tr, pressed && { backgroundColor: colors.surfaceRaised }]}
          accessibilityRole="button"
          accessibilityLabel={t('{rank}, {name}, {details}. Ouvrir la fiche.', {
            rank: ordinal(rank),
            name: item.nickname,
            details: columns.map((c) => `${t(c.label)} ${c.value(item)}`).join(', '),
          })}
          testID={`${testID}-${item.nickname}`}
        >
          <Text style={[styles.cRank, styles.td, styles.muted]}>
            {i === 0 || rows[i - 1].rank !== rank ? rank : ''}
          </Text>
          <Text style={[styles.cName, styles.td]} numberOfLines={1}>
            {item.nickname}
          </Text>
          {columns.map((col) => (
            <Text
              key={col.label}
              style={[
                styles.cNum,
                col.width ? { width: col.width } : null,
                styles.td,
                col.strong ? styles.strong : styles.muted,
              ]}
              numberOfLines={1}
            >
              {col.value(item)}
            </Text>
          ))}
          <Ionicons name="chevron-forward" size={16} color={colors.textFaint} style={styles.chevron} />
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  flex: { flex: 1 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  best: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  bestIcon: { fontSize: 34 },
  bestLabel: { color: colors.accentText, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  bestName: { color: colors.text, fontSize: 20, fontWeight: '900' },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  tabActive: { backgroundColor: colors.primary },
  tabText: { color: colors.textMuted, fontSize: 14, fontWeight: '800' },
  tabTextActive: { color: colors.onPrimary },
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
    minHeight: 48,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  th: { borderTopWidth: 0, backgroundColor: colors.surfaceRaised, minHeight: 40 },
  thText: { color: colors.textMuted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  td: { color: colors.text, fontSize: 16, ...font.tabular },
  muted: { color: colors.textMuted },
  strong: { fontWeight: '900' },
  cRank: { width: 28 },
  cName: { flex: 1 },
  cNum: { width: 48, textAlign: 'right' },
  chevron: { width: 20, marginLeft: 4 },
}));
