import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatDuration, formatElapsed, formatRemaining } from '@/domain/clock';
import { memeMoment, pickMeme } from '@/domain/memes';
import { formatMinute, goalMinuteLabel } from '@/domain/minute';
import { dimDelayMs } from '@/domain/screen';
import { EVENT_LABEL, type EventRow } from '@/domain/events';
import type { TimelineRow } from '@/domain/stats';
import type { EventKind } from '@/domain/types';
import type { GoalCapture } from '@/data/goalRepository';
import {
  createRematch,
  EXTRA_TIME_CHOICES,
  getMatchDetails,
  initialDurationMinutes,
} from '@/data/matchRepository';
import { AssistSheet } from '@/features/liveMatch/AssistSheet';
import { EventList } from '@/features/liveMatch/EventList';
import { EventSheet } from '@/features/liveMatch/EventSheet';
import { GoalList } from '@/features/liveMatch/GoalList';
import { GoalSheet } from '@/features/liveMatch/GoalSheet';
import { KeeperBar } from '@/features/liveMatch/KeeperBar';
import { MemeOverlay, type ShownMeme } from '@/features/liveMatch/MemeOverlay';
import { LastGoalBar } from '@/features/liveMatch/LastGoalBar';
import { Scoreboard } from '@/features/liveMatch/Scoreboard';
import { TeamScoreboard } from '@/features/liveMatch/TeamScoreboard';
import { useLiveMatch } from '@/features/liveMatch/useLiveMatch';
import { draftFromMatch } from '@/features/newMatch/draft';
import { useDraft } from '@/features/newMatch/DraftContext';
import { PhotoButton } from '@/features/photo/PhotoButton';
import { useAutoDim } from '@/features/screen/useAutoDim';
import { usePreferences } from '@/features/settings/PreferencesContext';
import { useDb } from '@/hooks/DbContext';
import { AppButton } from '@/ui/AppButton';
import { confirm, showError } from '@/ui/confirm';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { Muted, SectionTitle } from '@/ui/Text';
import { font, radius, spacing } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';
import { t } from '@/i18n/i18n';

type SheetState = { kind: 'new'; capture: GoalCapture } | { kind: 'edit'; row: TimelineRow } | null;

/** Maintient l'écran allumé tant que ce composant est affiché. */
function KeepAwake() {
  useKeepAwake();
  return null;
}

export default function LiveMatchScreen() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { details, derived, actions } = useLiveMatch(id);
  const [sheet, setSheet] = useState<SheetState>(null);
  /** But dont on choisit le passeur, et dernier but annulé (à rétablir au besoin). */
  const [assistGoalId, setAssistGoalId] = useState<string | null>(null);
  /** Instant de la faute ou du carton, figé à l'appui ; null : fenêtre fermée. */
  const [eventAt, setEventAt] = useState<GoalCapture | null>(null);
  const [undone, setUndone] = useState<TimelineRow | null>(null);
  const [meme, setMeme] = useState<ShownMeme | null>(null);
  const closeMeme = useCallback(() => setMeme(null), []);
  /** Mèmes déjà montrés pendant ce match, pour varier. */
  const seenMemes = useRef<string[]>([]);
  const choosing = sheet !== null || assistGoalId !== null || eventAt !== null;
  const { screen } = usePreferences();
  const db = useDb();
  // Retour de l'écran photo : le bouton devient « Voir la photo ».
  useFocusEffect(actions.refresh);
  const { setDraft } = useDraft();
  const over = !details || details.match.status === 'finished';
  // Pas de baisse de luminosité pendant le choix du buteur (la fenêtre de choix capte les touchers).
  const onTouch = useAutoDim(!choosing ? dimDelayMs(screen, over) : null);

  if (!details || !derived) {
    return (
      <Screen>
        <EmptyState icon="alert-circle-outline" title={t('Match introuvable')} />
        <AppButton label={t("Retour à l'accueil")} onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const { match, players } = details;
  const teamNames = { A: match.teamAName, B: match.teamBName };
  const finished = match.status === 'finished';
  const paused = match.status === 'paused';
  const halfTimeBreak = paused && match.halfTime === 'break';

  const lastGoal = derived.timeline.reduce<TimelineRow | null>(
    (last, row) => (last === null || row.goal.recordedAt >= last.goal.recordedAt ? row : last),
    null,
  );
  const canAssist = (row: TimelineRow) =>
    !row.ownGoal && players.some((p) => p.team === row.goal.team && p.playerId !== row.goal.playerId);
  const assistRow = derived.timeline.find((row) => row.goal.id === assistGoalId) ?? null;

  const onSelectAssist = (goalId: string, playerId: string | null) => {
    setAssistGoalId(null);
    try {
      actions.setAssist(goalId, playerId);
    } catch (e) {
      showError(e);
    }
  };

  const showMeme = (playerId: string, team: 'A' | 'B') => {
    const scorer = players.find((p) => p.playerId === playerId);
    if (!screen.memes || !scorer) return;
    const score = { ...derived.score, [team]: derived.score[team] + 1 };
    const next = pickMeme(memeMoment(score, team, scorer.team !== team), seenMemes.current);
    seenMemes.current.push(next.id);
    setMeme({
      key: String(seenMemes.current.length),
      meme: next,
      name: scorer.nickname,
      team: teamNames[team],
    });
  };

  const onUndo = (row: TimelineRow) => {
    closeMeme();
    actions.deleteGoal(row.goal.id);
    setUndone(row);
  };

  const onRestore = () => {
    if (!undone) return;
    setUndone(null);
    try {
      actions.restoreGoal(undone.goal);
    } catch (e) {
      showError(e);
    }
  };

  const onSelectEvent = (playerId: string, kind: EventKind) => {
    const capture = eventAt;
    setEventAt(null);
    if (!capture) return;
    try {
      actions.addEvent(capture, playerId, kind);
    } catch (e) {
      showError(e);
    }
  };

  const onDeleteEvent = (row: EventRow) =>
    confirm({
      title: t('Retirer de la liste ?'),
      message: `${formatMinute(row.minute)} – ${row.nickname} · ${t(EVENT_LABEL[row.event.kind])}`,
      confirmLabel: t('Retirer'),
      destructive: true,
      onConfirm: () => actions.deleteEvent(row.event.id),
    });

  const onGoalPress = () => {
    // La minute est figée ICI, avant même l'ouverture de la liste des joueurs.
    const capture = actions.captureGoal();
    if (capture) setSheet({ kind: 'new', capture });
  };

  const onSelectScorer = (playerId: string, team: 'A' | 'B') => {
    const current = sheet;
    setSheet(null);
    if (!current) return;
    setUndone(null);
    try {
      if (current.kind === 'new') {
        actions.addGoal(current.capture, playerId, team);
        showMeme(playerId, team);
      } else actions.correctGoal(current.row.goal.id, playerId, team);
    } catch (e) {
      showError(e);
    }
  };

  const onDeleteGoal = (row: TimelineRow) =>
    confirm({
      title: t('Annuler ce but ?'),
      message: `${formatMinute(row.minute)} – ${row.nickname}`,
      confirmLabel: t('Oui, l’annuler'),
      cancelLabel: t('Non, le garder'),
      destructive: true,
      onConfirm: () => onUndo(row),
    });

  const onFinish = () =>
    confirm({
      title: t('Terminer le match ?'),
      message: t('Il reste {time}. Le chrono sera arrêté et aucun but ne pourra plus être ajouté.', {
        time: formatRemaining(derived.remainingMs),
      }),
      confirmLabel: t('Terminer'),
      destructive: true,
      onConfirm: actions.finish,
    });

  const onRematch = () => {
    try {
      const next = createRematch(db, match.id, Date.now());
      router.replace(`/match/${next.id}`);
    } catch (e) {
      showError(e);
    }
  };

  const onOtherTeams = () => {
    const current = getMatchDetails(db, match.id);
    if (!current) return;
    setDraft(() =>
      draftFromMatch(
        current.players,
        teamNames,
        initialDurationMinutes(current.match),
        current.match.halfTime !== 'none',
        current.match.keeperMinutes,
      ),
    );
    router.replace('/new/players');
  };

  const onExtend = (minutes: number) => {
    try {
      actions.extend(minutes);
    } catch (e) {
      showError(e);
    }
  };

  // Si le chrono atteint zéro pendant le choix du buteur, on laisse finir la saisie avant l'écran de fin.
  if (finished && !choosing) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
        <Stack.Screen options={{ title: t('Match terminé') }} />
        <ScrollView contentContainerStyle={styles.endBox} testID="match-ended">
          <Text style={styles.endWhistle}>🏁</Text>
          <Text style={styles.endTitle}>{t('MATCH TERMINÉ')}</Text>
          <TeamScoreboard teamNames={teamNames} score={derived.score} big />
          <Muted>
            {match.endReason === 'timer'
              ? match.extraTimeMs > 0
                ? t('Fin de la prolongation ({duration})', { duration: formatDuration(match.extraTimeMs) })
                : t('Fin du temps réglementaire')
              : t('Match arrêté avant la fin du chrono')}
          </Muted>
          {match.endReason === 'timer' ? (
            <View style={styles.extraBox}>
              <Muted>{t('Prolongation :')}</Muted>
              <View style={styles.extraRow}>
                {EXTRA_TIME_CHOICES.map((m) => (
                  <AppButton
                    key={m}
                    label={`+${m} min`}
                    variant="secondary"
                    onPress={() => onExtend(m)}
                    style={styles.flex}
                    testID={`extend-${m}`}
                    accessibilityHint={t('Relance le chrono pour {n} minutes de plus', { n: m })}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>
        <View style={styles.endActions}>
          <AppButton
            label={t('REVANCHE')}
            icon="refresh"
            size="lg"
            onPress={onRematch}
            testID="rematch"
            accessibilityHint={t(
              'Relance tout de suite un match avec les mêmes joueurs et les mêmes équipes',
            )}
          />
          <PhotoButton match={match} />
          <AppButton
            label={t('Voir les statistiques')}
            icon="stats-chart"
            variant="secondary"
            onPress={() => router.replace(`/match/${match.id}/summary`)}
            testID="see-stats"
          />
          <View style={styles.extraRow}>
            <AppButton
              label={t('Autres équipes')}
              icon="people-outline"
              variant="ghost"
              onPress={onOtherTeams}
              style={styles.flex}
              testID="other-teams"
            />
            <AppButton
              label={t('Accueil')}
              icon="home-outline"
              variant="ghost"
              onPress={() => router.replace('/')}
              style={styles.flex}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.safe}
      edges={['bottom', 'left', 'right']}
      onTouchStart={onTouch}
      testID="live-screen"
    >
      {/* Le titre est remis à jour : après une prolongation, l'écran de fin a changé le titre. */}
      <Stack.Screen
        options={{
          title: halfTimeBreak
            ? t('Mi-temps')
            : match.extraTimeMs > 0
              ? t('Prolongation')
              : t('Match en cours'),
        }}
      />
      {finished || !screen.keepAwake ? null : <KeepAwake />}

      <View style={styles.top}>
        <TeamScoreboard teamNames={teamNames} score={derived.score} />
        <View
          style={styles.clockBox}
          accessible
          accessibilityLabel={t('Temps restant {time}', { time: formatRemaining(derived.remainingMs) })}
        >
          <Text
            style={[styles.clock, paused && styles.clockPaused]}
            testID="clock-remaining"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatRemaining(derived.remainingMs)}
          </Text>
          <Text style={styles.elapsed} testID="clock-elapsed">
            {halfTimeBreak ? `⏸ ${t('MI-TEMPS')} · ` : paused ? `⏸ ${t('EN PAUSE')} · ` : ''}
            {match.halfTime === 'pending' && !paused ? `${t('1re mi-temps')} · ` : ''}
            {match.halfTime === 'done' && match.extraTimeMs === 0 ? `${t('2e mi-temps')} · ` : ''}
            {match.extraTimeMs > 0 ? `${t('Prolongation')} +${formatDuration(match.extraTimeMs)} · ` : ''}
            {t('Écoulé')} {formatElapsed(derived.elapsedMs)} / {formatElapsed(match.plannedDurationMs)}
          </Text>
        </View>
        {derived.keeper ? <KeeperBar state={derived.keeper} /> : null}
        <View style={styles.controls}>
          {paused ? (
            <AppButton
              label={halfTimeBreak ? t('2e mi-temps') : t('Reprendre')}
              icon="play"
              onPress={actions.resume}
              style={styles.flex}
              testID="resume"
            />
          ) : (
            <AppButton
              label={t('Pause')}
              icon="pause"
              variant="secondary"
              onPress={actions.pause}
              style={styles.flex}
              testID="pause"
            />
          )}
          <AppButton
            label={t('Terminer')}
            icon="flag"
            variant="danger"
            onPress={onFinish}
            style={styles.flex}
            testID="finish"
          />
        </View>
      </View>

      <View style={styles.flex}>
        <ScrollView contentContainerStyle={styles.middle}>
          <SectionTitle>{t('Buteurs')}</SectionTitle>
          <Scoreboard rows={derived.ranking} compact />
          <SectionTitle>{t('Derniers buts')}</SectionTitle>
          {derived.timeline.length === 0 ? (
            <Muted>{t('Aucun but pour l’instant. Appuie sur BUT ! dès qu’un but est marqué.')}</Muted>
          ) : (
            <GoalList
              rows={derived.timeline}
              onEdit={(row) => setSheet({ kind: 'edit', row })}
              onDelete={onDeleteGoal}
              onAssist={(row) => (canAssist(row) ? setAssistGoalId(row.goal.id) : undefined)}
            />
          )}
          <EventList rows={derived.events} teamNames={teamNames} onDelete={onDeleteEvent} />
        </ScrollView>
        {meme ? <MemeOverlay key={meme.key} shown={meme} onClose={closeMeme} /> : null}
      </View>

      <View style={styles.bottom}>
        <LastGoalBar
          last={lastGoal}
          undone={undone}
          canAssist={lastGoal !== null && canAssist(lastGoal)}
          onAssist={() => setAssistGoalId(lastGoal?.goal.id ?? null)}
          onUndo={() => (lastGoal ? onUndo(lastGoal) : undefined)}
          onRestore={onRestore}
          onDismiss={() => setUndone(null)}
        />
        <View style={styles.actions}>
          <Pressable
            onPress={onGoalPress}
            accessibilityRole="button"
            accessibilityLabel={t('But ! Enregistrer un but')}
            testID="goal-button"
            style={({ pressed }) => [styles.goalBtn, pressed && styles.goalBtnPressed]}
          >
            <Text style={styles.goalText} numberOfLines={1} adjustsFontSizeToFit>
              ⚽ {t('BUT !')}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setEventAt(actions.captureGoal())}
            accessibilityRole="button"
            accessibilityLabel={t('Noter une faute ou un carton')}
            testID="event-button"
            style={({ pressed }) => [styles.eventBtn, pressed && styles.eventBtnPressed]}
          >
            <Text style={styles.eventIcon}>🟨</Text>
            <Text style={styles.eventText}>{t('Faute')}</Text>
          </Pressable>
        </View>
      </View>

      <GoalSheet
        visible={sheet !== null}
        title={
          sheet?.kind === 'new'
            ? t('But à la {minute}', {
                minute: goalMinuteLabel(sheet.capture.elapsedMs, match.plannedDurationMs),
              })
            : sheet?.kind === 'edit'
              ? t('Corriger le but de {minute}', { minute: formatMinute(sheet.row.minute) })
              : ''
        }
        teamNames={teamNames}
        players={players}
        onSelect={onSelectScorer}
        onCancel={() => setSheet(null)}
      />
      <EventSheet
        visible={eventAt !== null}
        minute={eventAt ? goalMinuteLabel(eventAt.elapsedMs, match.plannedDurationMs) : ''}
        players={players}
        teamNames={teamNames}
        onSelect={onSelectEvent}
        onCancel={() => setEventAt(null)}
      />
      <AssistSheet
        row={assistRow}
        players={players}
        onSelect={onSelectAssist}
        onCancel={() => setAssistGoalId(null)}
      />
    </SafeAreaView>
  );
}

const useStyles = createThemedStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  top: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  clockBox: { alignItems: 'center' },
  clock: { color: colors.text, fontSize: 76, fontWeight: '900', lineHeight: 84, ...font.tabular },
  clockPaused: { color: colors.warning },
  elapsed: { color: colors.textMuted, fontSize: 15, fontWeight: '600', ...font.tabular },
  controls: { flexDirection: 'row', gap: spacing.md },
  middle: { padding: spacing.lg, gap: spacing.md },
  bottom: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.md },
  eventBtn: {
    width: 72,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  eventBtnPressed: { backgroundColor: colors.border },
  eventIcon: { fontSize: 26 },
  eventText: { color: colors.text, fontSize: 13, fontWeight: '800' },
  goalBtn: {
    flex: 1,
    minHeight: 110,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accentBorder,
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  goalBtnPressed: { backgroundColor: colors.accentPressed, transform: [{ scale: 0.98 }] },
  goalText: { color: colors.onAccent, fontSize: 40, fontWeight: '900', letterSpacing: 2 },
  endBox: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
  },
  endWhistle: { fontSize: 64 },
  endTitle: { color: colors.text, fontSize: 32, fontWeight: '900', letterSpacing: 2 },
  endActions: { padding: spacing.lg, gap: spacing.sm },
  extraBox: { alignSelf: 'stretch', gap: spacing.xs, alignItems: 'center' },
  extraRow: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch' },
}));
