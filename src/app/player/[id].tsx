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
import { goalEvolution } from '@/domain/evolution';
import { formatMatchDate } from '@/domain/shareText';
import { goalsLabel, playersLabel } from '@/domain/stats';
import { getPlayerProfile, type PlayerProfile } from '@/data/statsRepository';
import { DuoList } from '@/features/stats/DuoList';
import { GoalChart } from '@/features/stats/GoalChart';
import { TrophyGrid } from '@/features/stats/TrophyGrid';
import { useDb } from '@/hooks/DbContext';
import { AppButton } from '@/ui/AppButton';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { StatTile } from '@/ui/StatTile';
import { TeamDot } from '@/ui/TeamDot';
import { Muted, SectionTitle } from '@/ui/Text';
import { font, radius, spacing } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';
import { t } from '@/i18n/i18n';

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
        <EmptyState icon="person-outline" title={t('Joueur introuvable')} />
        <AppButton label={t('Retour')} onPress={() => router.back()} />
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
            {t('{scorerRank} des buteurs · {generalRank} au classement général, sur {players}', {
              scorerRank: ordinal(profile.scorerRank),
              generalRank: ordinal(profile.generalRank),
              players: playersLabel(profile.playerCount),
            })}
          </Muted>
        ) : (
          <Muted>{t('Aucun match terminé pour l’instant.')}</Muted>
        )}
      </View>

      {career.matches > 0 ? (
        <>
          <View style={styles.tiles} testID="player-tiles">
            <StatTile label={t('Matchs joués')} value={String(career.matches)} />
            <StatTile label={t('Buts')} value={String(career.goals)} />
            <StatTile label={t('Buts par match')} value={formatAverage(career.goalsPerMatch)} />
            <StatTile label={t('Taux de victoire')} value={formatPercent(career.winRate)} />
            <StatTile
              label={t('Victoires · nuls · défaites')}
              value={`${career.wins} · ${career.draws} · ${career.losses}`}
            />
            <StatTile label={t('Points (V 3, N 1)')} value={String(career.points)} />
            <StatTile label={t('Record sur un match')} value={goalsLabel(career.bestMatchGoals)} />
            <StatTile label={t('Buts contre son camp')} value={String(career.ownGoals)} />
            <StatTile label={t('Passes décisives')} value={String(career.assists)} />
            <StatTile label={t('Homme du match')} value={String(profile.mvpCount)} />
            <StatTile label={t('Fautes')} value={String(career.fouls)} />
            <StatTile label={t('Cartons')} value={`🟨 ${career.yellowCards}  🟥 ${career.redCards}`} />
          </View>

          <SectionTitle>{t('Buts match après match')}</SectionTitle>
          <GoalChart points={goalEvolution(records)} />

          <SectionTitle>
            {t('Trophées ({n} sur {total})', {
              n: profile.trophies.filter((x) => x.wonIn !== null).length,
              total: profile.trophies.length,
            })}
          </SectionTitle>
          <TrophyGrid trophies={profile.trophies} />

          <SectionTitle>{t('Ses meilleurs duos')}</SectionTitle>
          <DuoList duos={profile.duos.slice(0, 3)} focus={career.playerId} />

          <SectionTitle>{t('Forme (derniers matchs)')}</SectionTitle>
          <View
            style={styles.form}
            accessible
            accessibilityLabel={t('Derniers résultats : {results}', {
              results: career.form.map((r) => t(RESULT_LABEL[r])).join(', '),
            })}
            testID="player-form"
          >
            {career.form.map((r, i) => (
              <ResultBadge key={i} result={r} />
            ))}
          </View>

          <SectionTitle>{t('Ses matchs')}</SectionTitle>
          <View style={styles.list}>
            {records.map((r) => {
              const result = resultOf(r);
              return (
                <Pressable
                  key={r.matchId}
                  onPress={() => router.push(`/match/${r.matchId}/summary`)}
                  style={({ pressed }) => [styles.match, pressed && styles.matchPressed]}
                  accessibilityRole="button"
                  accessibilityLabel={t('{date}, {result} {scoreFor} à {scoreAgainst} avec {team}, {goals}', {
                    date: formatMatchDate(r.startedAt),
                    result: t(RESULT_LABEL[result]),
                    scoreFor: r.scoreFor,
                    scoreAgainst: r.scoreAgainst,
                    team: r.teamName,
                    goals: goalsLabel(r.goals),
                  })}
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
                      {r.goals > 0 ? `⚽ ${goalsLabel(r.goals)}` : t('Pas de but')}
                      {r.ownGoals > 0 ? ` · ${t('{n} contre son camp', { n: r.ownGoals })}` : ''}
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
    <View style={[styles.badge, { borderColor: color }]} accessibilityLabel={t(RESULT_LABEL[result])}>
      <Text style={[styles.badgeText, { color }]}>{t(RESULT_LETTER[result])}</Text>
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
