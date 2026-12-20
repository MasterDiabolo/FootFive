import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useState } from 'react';

import * as clock from '@/domain/clock';
import { buildTimeline, rankScorers, teamScore } from '@/domain/stats';
import type { MatchDetails, TeamSide } from '@/domain/types';
import { addGoal, captureGoalMoment, deleteGoal, updateGoal, type GoalCapture } from '@/data/goalRepository';
import {
  finishExpiredMatch,
  finishMatchManually,
  getMatchDetails,
  pauseMatch,
  resumeMatch,
} from '@/data/matchRepository';
import { useAppForeground } from '@/hooks/useAppForeground';
import { useDb } from '@/hooks/DbContext';
import { useNow } from '@/hooks/useNow';

const haptic = (fn: () => Promise<void>) => {
  fn().catch(() => undefined); // le retour haptique est un confort : une erreur ne doit rien bloquer
};

/**
 * État et actions de l'écran de match. La base SQLite est la source de vérité :
 * chaque action y est écrite immédiatement, puis l'état est relu.
 */
export function useLiveMatch(matchId: string) {
  const db = useDb();

  const load = useCallback((): MatchDetails | undefined => {
    if (!getMatchDetails(db, matchId)) return undefined;
    finishExpiredMatch(db, matchId, Date.now());
    return getMatchDetails(db, matchId);
  }, [db, matchId]);

  const [details, setDetails] = useState<MatchDetails | undefined>(load);
  const refresh = useCallback(() => setDetails(load()), [load]);

  const match = details?.match;
  const running = match?.status === 'running';
  const now = useNow(running);

  // Retour au premier plan (écran rallumé, application rouverte) : on relit l'état et on recalcule.
  useAppForeground(refresh);

  // Fin automatique : un minuteur est programmé pour l'instant exact où le chrono atteint zéro.
  // (S'il est retardé par la mise en veille, le retour au premier plan clôture le match.)
  const expiry = match && running ? clock.expiryTimestamp(match) : null;
  useEffect(() => {
    if (expiry === null) return;
    const timer = setTimeout(
      () => {
        refresh();
        haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
      },
      Math.max(0, expiry - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [expiry, refresh]);

  const derived = useMemo(() => {
    if (!details) return undefined;
    const { match: m, players, goals } = details;
    return {
      elapsedMs: clock.elapsedMs(m, now),
      remainingMs: clock.remainingMs(m, now),
      ranking: rankScorers(players, goals),
      timeline: buildTimeline(m, players, goals),
      score: teamScore(goals),
    };
  }, [details, now]);

  const actions = useMemo(
    () => ({
      pause: () => {
        pauseMatch(db, matchId, Date.now());
        refresh();
      },
      resume: () => {
        resumeMatch(db, matchId, Date.now());
        refresh();
      },
      finish: () => {
        finishMatchManually(db, matchId, Date.now());
        refresh();
        haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
      },
      /** À appeler au moment même de l'appui sur BUT. null si le match est terminé. */
      captureGoal: (): GoalCapture | null => {
        const capture = captureGoalMoment(db, matchId, Date.now());
        if (!capture) refresh();
        else haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
        return capture;
      },
      addGoal: (capture: GoalCapture, playerId: string, team: TeamSide) => {
        try {
          addGoal(db, { matchId, playerId, team, ...capture }, Date.now());
          haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
        } finally {
          refresh();
        }
      },
      correctGoal: (goalId: string, playerId: string, team: TeamSide) => {
        updateGoal(db, goalId, { playerId, team }, Date.now());
        refresh();
      },
      deleteGoal: (goalId: string) => {
        deleteGoal(db, goalId);
        refresh();
      },
    }),
    [db, matchId, refresh],
  );

  return { details, derived, actions, refresh };
}
