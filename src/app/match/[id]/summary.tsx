import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import * as clock from '@/domain/clock';
import { buildEventRows } from '@/domain/events';
import { formatMinute } from '@/domain/minute';
import { formatMatchDate } from '@/domain/shareText';
import { buildTimeline, rankScorers, summarizeMatch } from '@/domain/stats';
import { getMatchDetails, initialDurationMinutes, setMatchMvp } from '@/data/matchRepository';
import { getTrophiesWonIn } from '@/data/statsRepository';
import { PhotoButton } from '@/features/photo/PhotoButton';
import { MvpCard } from '@/features/stats/MvpCard';
import { showError } from '@/ui/confirm';
import { EventList } from '@/features/liveMatch/EventList';
import { ScoreHeader } from '@/features/liveMatch/ScoreHeader';
import { Scoreboard } from '@/features/liveMatch/Scoreboard';
import { draftFromMatch } from '@/features/newMatch/draft';
import { useDraft } from '@/features/newMatch/DraftContext';
import { useDb } from '@/hooks/DbContext';
import { AppButton } from '@/ui/AppButton';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { StatTile } from '@/ui/StatTile';
import { TeamDot } from '@/ui/TeamDot';
import { Muted, SectionTitle } from '@/ui/Text';
import { font, spacing } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';
import { t } from '@/i18n/i18n';

export default function SummaryScreen() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const [details, setDetails] = useState(() => getMatchDetails(db, id));
  useFocusEffect(useCallback(() => setDetails(getMatchDetails(db, id)), [db, id]));
  const trophies = useMemo(() => (details ? getTrophiesWonIn(db, details.match.id) : []), [db, details]);
  const [openedAt] = useState(() => Date.now());
  const { setDraft } = useDraft();

  if (!details) {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title={t('Match introuvable')}
          message={t('Il a peut-être été supprimé.')}
        />
        <AppButton label={t("Retour à l'accueil")} onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const { match, players, goals, events } = details;
  const played = match.playedDurationMs ?? clock.elapsedMs(match, openedAt);
  const summary = summarizeMatch(match, players, goals, played);
  const ranking = rankScorers(players, goals);
  const timeline = buildTimeline(match, players, goals);
  const teamNames = { A: match.teamAName, B: match.teamBName };
  const result =
    summary.outcome === 'draw'
      ? t('Match nul')
      : t('Victoire : {team}', { team: summary.outcome === 'A' ? match.teamAName : match.teamBName });

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton
            label={t('Accueil')}
            icon="home-outline"
            variant="secondary"
            onPress={() => router.replace('/')}
            style={styles.flex}
          />
          <AppButton
            label={t('PARTAGER')}
            icon="share-social"
            onPress={() => router.push({ pathname: '/match/[id]/share', params: { id: match.id } })}
            style={styles.flex}
            testID="share"
            accessibilityHint={t('Ouvre l’image du match, à partager ou à envoyer en texte')}
          />
        </View>
      }
    >
      <Card>
        <Muted style={styles.center}>{formatMatchDate(match.startedAt)}</Muted>
        <ScoreHeader teamNames={teamNames} score={summary.score} big />
        <Text style={styles.result}>{result}</Text>
        {match.status !== 'finished' ? (
          <Muted style={styles.center}>{t('Match encore en cours')}</Muted>
        ) : null}
      </Card>

      {match.status === 'finished' ? (
        <MvpCard
          details={details}
          onChoose={(playerId) => {
            try {
              setMatchMvp(db, match.id, playerId);
              setDetails(getMatchDetails(db, match.id));
            } catch (e) {
              showError(e);
            }
          }}
        />
      ) : null}

      {match.status === 'finished' ? <PhotoButton match={match} /> : null}

      {trophies.length > 0 ? (
        <Card>
          <View testID="won-trophies" style={styles.trophies}>
            <Text style={styles.trophiesTitle}>🏅 {t('Trophées gagnés pendant ce match')}</Text>
            {trophies.map(({ playerId, nickname, trophy }) => (
              <Text key={`${playerId}-${trophy.id}`} style={styles.td}>
                {trophy.icon} {nickname} · {t(trophy.name)}
              </Text>
            ))}
          </View>
        </Card>
      ) : null}

      <SectionTitle>{t('Résumé')}</SectionTitle>
      <View style={styles.tiles}>
        <StatTile
          label={match.extraTimeMs > 0 ? t('Durée prévue + prolongation') : t('Durée prévue')}
          value={
            match.extraTimeMs > 0
              ? `${clock.formatDuration(summary.plannedDurationMs - match.extraTimeMs)} + ${clock.formatDuration(match.extraTimeMs)}`
              : clock.formatDuration(summary.plannedDurationMs)
          }
        />
        <StatTile label={t('Durée jouée')} value={clock.formatDuration(summary.playedDurationMs)} />
        <StatTile label={t('Buts')} value={String(summary.totalGoals)} />
        <StatTile label={t('Joueurs')} value={String(summary.playerCount)} />
      </View>

      <SectionTitle>{t('Classement des buteurs')}</SectionTitle>
      <Scoreboard rows={ranking} />

      {match.status === 'finished' ? (
        <AppButton
          label={t('Rejouer avec ces joueurs')}
          icon="people-outline"
          variant="secondary"
          onPress={() => {
            setDraft(() =>
              draftFromMatch(
                players,
                teamNames,
                initialDurationMinutes(match),
                match.halfTime !== 'none',
                match.keeperMinutes,
              ),
            );
            router.push('/new/players');
          }}
          testID="replay-with-players"
          accessibilityHint={t(
            'Prépare un nouveau match avec les mêmes joueurs et les mêmes équipes, modifiables',
          )}
        />
      ) : null}

      <SectionTitle>{t('Historique des buts')}</SectionTitle>
      {timeline.length === 0 ? (
        <Muted>{t('Aucun but marqué.')}</Muted>
      ) : (
        <View style={styles.table} testID="timeline">
          <View style={[styles.tr, styles.th]}>
            <Text style={[styles.cMinute, styles.thText]}>{t('Minute')}</Text>
            <Text style={[styles.cName, styles.thText]}>{t('Joueur')}</Text>
            <Text style={[styles.cNum, styles.thText]}>{t('Buts cumulés')}</Text>
            <Text style={[styles.cScore, styles.thText]}>{t('Score')}</Text>
          </View>
          {timeline.map((row) => (
            <View key={row.goal.id} style={styles.tr}>
              <Text style={[styles.cMinute, styles.td, styles.minute]}>{formatMinute(row.minute)}</Text>
              <View style={[styles.cName, styles.nameCell]}>
                <TeamDot team={row.goal.team} />
                <Text style={styles.td} numberOfLines={1}>
                  {row.nickname}
                  {row.ownGoal ? <Text style={styles.csc}> {t('(csc)')}</Text> : null}
                  {row.assist ? <Text style={styles.csc}> 👟 {row.assist}</Text> : null}
                </Text>
              </View>
              <Text style={[styles.cNum, styles.td]}>{row.ownGoal ? '–' : row.playerTotal}</Text>
              <Text style={[styles.cScore, styles.td]}>
                {row.score.A}-{row.score.B}
              </Text>
            </View>
          ))}
        </View>
      )}

      <EventList rows={buildEventRows(match, players, events)} teamNames={teamNames} />
    </Screen>
  );
}

const useStyles = createThemedStyles((colors) => ({
  flex: { flex: 1 },
  footer: { flexDirection: 'row', gap: spacing.md },
  center: { textAlign: 'center' },
  result: { color: colors.primaryText, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  trophies: { gap: spacing.xs },
  trophiesTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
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
