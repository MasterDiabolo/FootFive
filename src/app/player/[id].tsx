import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
  formatAverage,
  formatPercent,
  ordinal,
  RESULT_LABEL,
  RESULT_LETTER,
  resultOf,
  type MatchResult,
} from '@/domain/career';
import { formatMatchDate } from '@/domain/shareText';
import { goalsLabel } from '@/domain/stats';
import { getPlayerProfile, type PlayerProfile } from '@/data/statsRepository';
import { useDb } from '@/hooks/DbContext';
import { AppButton } from '@/ui/AppButton';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { StatTile } from '@/ui/StatTile';
import { TeamDot } from '@/ui/TeamDot';
import { Muted, SectionTitle } from '@/ui/Text';
import { font, radius, spacing } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';

export default function PlayerScreen() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const [profile, setProfile] = useState<PlayerProfile | null | undefined>(undefined);
  useFocusEffect(useCallback(() => setProfile(getPlayerProfile(db, id) ?? null), [db, id]));

  if (profile === undefined) return null;
  if (profile === null) {
    return (
      <Screen>
        <EmptyState icon="person-outline" title="Joueur introuvable" />
        <AppButton label="Retour" onPress={() => router.back()} />
      </Screen>
    );
  }

  const { career, records } = profile;
  return (
    <Screen>
      <View style={styles.header} testID="player-header">
        <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
          {career.nickname}
        </Text>
        {career.matches > 0 ? (
          <Muted testID="player-ranks">
            {ordinal(profile.scorerRank)} des buteurs · {ordinal(profile.generalRank)} au classement général,
            sur {profile.playerCount} joueurs
          </Muted>
        ) : (
          <Muted>Aucun match terminé pour l’instant.</Muted>
        )}
      </View>

      {career.matches > 0 ? (
        <>
          <View style={styles.tiles} testID="player-tiles">
            <StatTile label="Matchs joués" value={String(career.matches)} />
            <StatTile label="Buts" value={String(career.goals)} />
            <StatTile label="Buts par match" value={formatAverage(career.goalsPerMatch)} />
            <StatTile label="Taux de victoire" value={formatPercent(career.winRate)} />
            <StatTile
              label="Victoires · nuls · défaites"
              value={`${career.wins} · ${career.draws} · ${career.losses}`}
            />
            <StatTile label="Points (V 3, N 1)" value={String(career.points)} />
            <StatTile label="Record sur un match" value={goalsLabel(career.bestMatchGoals)} />
            <StatTile label="Buts contre son camp" value={String(career.ownGoals)} />
          </View>

          <SectionTitle>Forme (derniers matchs)</SectionTitle>
          <View
            style={styles.form}
            accessible
            accessibilityLabel={`Derniers résultats : ${career.form.map((r) => RESULT_LABEL[r]).join(', ')}`}
            testID="player-form"
          >
            {career.form.map((r, i) => (
              <ResultBadge key={i} result={r} />
            ))}
          </View>

          <SectionTitle>Ses matchs</SectionTitle>
          <View style={styles.list}>
            {records.map((r) => {
              const result = resultOf(r);
              return (
                <Pressable
                  key={r.matchId}
                  onPress={() => router.push(`/match/${r.matchId}/summary`)}
                  style={({ pressed }) => [styles.match, pressed && styles.matchPressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatMatchDate(r.startedAt)}, ${RESULT_LABEL[result]} ${r.scoreFor} à ${r.scoreAgainst} avec ${r.teamName}, ${goalsLabel(r.goals)}`}
                  testID={`player-match-${r.matchId}`}
                >
                  <ResultBadge result={result} />
                  <View style={styles.flex}>
                    <Text style={styles.matchDate}>{formatMatchDate(r.startedAt)}</Text>
                    <View style={styles.matchLine}>
                      <TeamDot team={r.team} />
                      <Text style={styles.matchScore} numberOfLines={1}>
                        {r.teamName} {r.scoreFor} – {r.scoreAgainst} {r.opponentName}
                      </Text>
                    </View>
                    <Muted>
                      {r.goals > 0 ? `⚽ ${goalsLabel(r.goals)}` : 'Pas de but'}
                      {r.ownGoals > 0 ? ` · ${r.ownGoals} contre son camp` : ''}
                    </Muted>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={styles.chevron.color} />
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function ResultBadge({ result }: { result: MatchResult }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const color = { win: colors.primaryText, draw: colors.textMuted, loss: colors.danger }[result];
  return (
    <View style={[styles.badge, { borderColor: color }]} accessibilityLabel={RESULT_LABEL[result]}>
      <Text style={[styles.badgeText, { color }]}>{RESULT_LETTER[result]}</Text>
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  flex: { flex: 1, gap: 2 },
  header: { gap: spacing.xs },
  name: { color: colors.text, fontSize: 32, fontWeight: '900' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  form: { flexDirection: 'row', gap: spacing.sm },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 16, fontWeight: '900' },
  list: { gap: spacing.sm },
  match: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  matchPressed: { backgroundColor: colors.surfaceRaised },
  matchDate: { color: colors.textMuted, fontSize: 13 },
  matchLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  matchScore: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '800', ...font.tabular },
  chevron: { color: colors.textFaint },
}));
