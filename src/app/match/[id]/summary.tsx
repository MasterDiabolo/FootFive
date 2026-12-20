import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import * as clock from '@/domain/clock';
import { formatMinute } from '@/domain/minute';
import { buildShareText, formatMatchDate } from '@/domain/shareText';
import { buildTimeline, rankScorers, summarizeMatch } from '@/domain/stats';
import { getMatchDetails, initialDurationMinutes } from '@/data/matchRepository';
import { ScoreHeader } from '@/features/liveMatch/ScoreHeader';
import { Scoreboard } from '@/features/liveMatch/Scoreboard';
import { draftFromMatch } from '@/features/newMatch/draft';
import { useDraft } from '@/features/newMatch/DraftContext';
import { useDb } from '@/hooks/DbContext';
import { AppButton } from '@/ui/AppButton';
import { Card } from '@/ui/Card';
import { showError } from '@/ui/confirm';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { StatTile } from '@/ui/StatTile';
import { TeamDot } from '@/ui/TeamDot';
import { Muted, SectionTitle } from '@/ui/Text';
import { font, spacing } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';

export default function SummaryScreen() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const details = useMemo(() => getMatchDetails(db, id), [db, id]);
  const [openedAt] = useState(() => Date.now());
  const { setDraft } = useDraft();

  if (!details) {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title="Match introuvable"
          message="Il a peut-être été supprimé."
        />
        <AppButton label="Retour à l'accueil" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const { match, players, goals } = details;
  const played = match.playedDurationMs ?? clock.elapsedMs(match, openedAt);
  const summary = summarizeMatch(match, players, goals, played);
  const ranking = rankScorers(players, goals);
  const timeline = buildTimeline(match, players, goals);
  const teamNames = { A: match.teamAName, B: match.teamBName };
  const result =
    summary.outcome === 'draw'
      ? 'Match nul'
      : `Victoire : ${summary.outcome === 'A' ? match.teamAName : match.teamBName}`;

  const share = async () => {
    try {
      await Share.share({ message: buildShareText(details, played) });
    } catch (e) {
      showError(e);
    }
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton
            label="Accueil"
            icon="home-outline"
            variant="secondary"
            onPress={() => router.replace('/')}
            style={styles.flex}
          />
          <AppButton
            label="PARTAGER"
            icon="share-social"
            onPress={share}
            style={styles.flex}
            testID="share"
          />
        </View>
      }
    >
      <Card>
        <Muted style={styles.center}>{formatMatchDate(match.startedAt)}</Muted>
        <ScoreHeader teamNames={teamNames} score={summary.score} big />
        <Text style={styles.result}>{result}</Text>
        {match.status !== 'finished' ? <Muted style={styles.center}>Match encore en cours</Muted> : null}
      </Card>

      <SectionTitle>Résumé</SectionTitle>
      <View style={styles.tiles}>
        <StatTile
          label={match.extraTimeMs > 0 ? 'Durée prévue + prolongation' : 'Durée prévue'}
          value={
            match.extraTimeMs > 0
              ? `${clock.formatDuration(summary.plannedDurationMs - match.extraTimeMs)} + ${clock.formatDuration(match.extraTimeMs)}`
              : clock.formatDuration(summary.plannedDurationMs)
          }
        />
        <StatTile label="Durée jouée" value={clock.formatDuration(summary.playedDurationMs)} />
        <StatTile label="Buts" value={String(summary.totalGoals)} />
        <StatTile label="Joueurs" value={String(summary.playerCount)} />
      </View>

      <SectionTitle>Classement des buteurs</SectionTitle>
      <Scoreboard rows={ranking} />

      {match.status === 'finished' ? (
        <AppButton
          label="Rejouer avec ces joueurs"
          icon="people-outline"
          variant="secondary"
          onPress={() => {
            setDraft(() =>
              draftFromMatch(players, teamNames, initialDurationMinutes(match), match.halfTime !== 'none'),
            );
            router.push('/new/players');
          }}
          testID="replay-with-players"
          accessibilityHint="Prépare un nouveau match avec les mêmes joueurs et les mêmes équipes, modifiables"
        />
      ) : null}

      <SectionTitle>Historique des buts</SectionTitle>
      {timeline.length === 0 ? (
        <Muted>Aucun but marqué.</Muted>
      ) : (
        <View style={styles.table} testID="timeline">
          <View style={[styles.tr, styles.th]}>
            <Text style={[styles.cMinute, styles.thText]}>Minute</Text>
            <Text style={[styles.cName, styles.thText]}>Joueur</Text>
            <Text style={[styles.cNum, styles.thText]}>Buts cumulés</Text>
            <Text style={[styles.cScore, styles.thText]}>Score</Text>
          </View>
          {timeline.map((t) => (
            <View key={t.goal.id} style={styles.tr}>
              <Text style={[styles.cMinute, styles.td, styles.minute]}>{formatMinute(t.minute)}</Text>
              <View style={[styles.cName, styles.nameCell]}>
                <TeamDot team={t.goal.team} />
                <Text style={styles.td} numberOfLines={1}>
                  {t.nickname}
                  {t.ownGoal ? <Text style={styles.csc}> (csc)</Text> : null}
                </Text>
              </View>
              <Text style={[styles.cNum, styles.td]}>{t.ownGoal ? '–' : t.playerTotal}</Text>
              <Text style={[styles.cScore, styles.td]}>
                {t.score.A}-{t.score.B}
              </Text>
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const useStyles = createThemedStyles((colors) => ({
  flex: { flex: 1 },
  footer: { flexDirection: 'row', gap: spacing.md },
  center: { textAlign: 'center' },
  result: { color: colors.primaryText, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  table: {
    backgroundColor: colors.surface,
    borderRadius: 14,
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
  td: { color: colors.text, fontSize: 15, ...font.tabular },
  minute: { color: colors.accentText, fontWeight: '800' },
  csc: { color: colors.textFaint, fontSize: 12 },
  cMinute: { width: 64 },
  cName: { flex: 1 },
  nameCell: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingRight: spacing.sm },
  cNum: { width: 64, textAlign: 'center' },
  cScore: { width: 52, textAlign: 'right' },
}));
