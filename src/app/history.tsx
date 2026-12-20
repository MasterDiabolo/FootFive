import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatDuration } from '@/domain/clock';
import { formatMatchDate } from '@/domain/shareText';
import { goalsLabel } from '@/domain/stats';
import { deleteMatch, listFinishedMatches, type MatchListItem } from '@/data/matchRepository';
import { useDb } from '@/hooks/DbContext';
import { confirm } from '@/ui/confirm';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { font, radius, spacing } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';

export default function HistoryScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const db = useDb();
  const [items, setItems] = useState<MatchListItem[]>([]);
  const refresh = useCallback(() => setItems(listFinishedMatches(db)), [db]);
  useFocusEffect(refresh);

  const onDelete = (item: MatchListItem) =>
    confirm({
      title: 'Supprimer ce match ?',
      message: `${formatMatchDate(item.startedAt)}\nLe match et ses ${goalsLabel(item.goalCount)} seront définitivement supprimés.`,
      confirmLabel: 'Supprimer',
      destructive: true,
      onConfirm: () => {
        deleteMatch(db, item.id);
        refresh();
      },
    });

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <FlatList
        data={items}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            icon="football-outline"
            title="Aucun match terminé"
            message="Les matchs apparaîtront ici à la fin de chaque rencontre."
          />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/match/${item.id}/summary`)}
            accessibilityRole="button"
            accessibilityLabel={`Match du ${formatMatchDate(item.startedAt)}, ${item.teamAName} ${item.scoreA}, ${item.teamBName} ${item.scoreB}`}
            style={({ pressed }) => [styles.card, pressed && { backgroundColor: colors.surfaceRaised }]}
            testID={`history-item-${item.id}`}
          >
            <View style={styles.body}>
              <Text style={styles.date}>{formatMatchDate(item.startedAt)}</Text>
              <Text style={styles.score} numberOfLines={1}>
                <Text style={{ color: colors.teams.A }}>{item.teamAName}</Text> {item.scoreA} – {item.scoreB}{' '}
                <Text style={{ color: colors.teams.B }}>{item.teamBName}</Text>
              </Text>
              <View style={styles.meta}>
                <Meta icon="people-outline" text={`${item.playerCount} joueurs`} />
                <Meta icon="timer-outline" text={formatDuration(item.playedDurationMs)} />
                <Meta icon="football-outline" text={goalsLabel(item.goalCount)} />
              </View>
            </View>
            <IconButton
              icon="trash-outline"
              label="Supprimer ce match"
              color={colors.danger}
              onPress={() => onDelete(item)}
            />
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

function Meta({
  icon,
  text,
}: {
  icon: 'people-outline' | 'timer-outline' | 'football-outline';
  text: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.metaItem}>
      <Ionicons name={icon} size={14} color={colors.textMuted} />
      <Text style={styles.metaText}>{text}</Text>
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    paddingRight: spacing.sm,
  },
  body: { flex: 1, gap: 4 },
  date: { color: colors.textMuted, fontSize: 13 },
  score: { color: colors.text, fontSize: 19, fontWeight: '800', ...font.tabular },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: 2 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { color: colors.textMuted, fontSize: 13 },
}));
