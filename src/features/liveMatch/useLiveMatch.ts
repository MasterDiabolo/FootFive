import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import * as clock from '@/domain/clock';
import { keeperIntervalMs, keeperState } from '@/domain/keeper';
import { halfTimeTimestamp } from '@/domain/halfTime';
import { buildEventRows } from '@/domain/events';
import { buildTimeline, rankScorers, teamScore } from '@/domain/stats';
import type { EventKind, Goal, MatchDetails, TeamSide } from '@/domain/types';
import {
  addGoal,
  captureGoalMoment,
  deleteGoal,
  restoreGoal,
  setAssist,
  updateGoal,
  type GoalCapture,
} from '@/data/goalRepository';
import { addEvent, deleteEvent } from '@/data/eventRepository';
import {
  extendMatch,
  finishExpiredMatch,
  finishMatchManually,
  getMatchDetails,
  pauseMatch,
  resumeMatch,
} from '@/data/matchRepository';
import {
  goalPressedFeedback,
  goalRecordedFeedback,
  halfTimeFeedback,
  keeperChangeFeedback,
  matchEndFeedback,
} from '@/features/feedback/feedback';
import { syncMatchEndAlert } from '@/features/feedback/matchEndAlert';
import { preloadSounds } from '@/features/feedback/sounds';
import { usePreferences } from '@/features/settings/PreferencesContext';
import { useAppForeground } from '@/hooks/useAppForeground';
import { useDb } from '@/hooks/DbContext';
import { useNow } from '@/hooks/useNow';

/**
 * État et actions de l'écran de match. La base SQLite est la source de vérité :
 * chaque action y est écrite immédiatement, puis l'état est relu.
 */
export function useLiveMatch(matchId: string) {
  const db = useDb();
  const { sounds } = usePreferences();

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

  useEffect(() => {
    preloadSounds(['horn', 'whistle', 'fanfare', 'bell', 'buzzer', 'arcade', 'final']);
  }, []);

  // Alerte de fin écran éteint : reprogrammée à chaque changement (lancement, pause, reprise,
  // but, fin). Elle porte le score, d'où la dépendance aux buts.
  const { endWhistle, vibrations } = sounds;
  useEffect(() => {
    syncMatchEndAlert(details, { endWhistle, vibrations });
  }, [details, endWhistle, vibrations]);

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
        // Minuteur retardé par la mise en veille : la notification a déjà prévenu, pas de doublon
        // au retour dans l'application.
        if (Date.now() - expiry < 2000) matchEndFeedback(sounds);
      },
      Math.max(0, expiry - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [expiry, refresh, sounds]);

  // Mi-temps : même principe, le chrono s'arrête tout seul à la moitié pile.
  const halfTime = match && running ? halfTimeTimestamp(match) : null;
  useEffect(() => {
    if (halfTime === null) return;
    const timer = setTimeout(
      () => {
        refresh();
        if (Date.now() - halfTime < 2000) halfTimeFeedback(sounds);
      },
      Math.max(0, halfTime - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [halfTime, refresh, sounds]);

  const derived = useMemo(() => {
    if (!details) return undefined;
    const { match: m, players, goals, events } = details;
    return {
      elapsedMs: clock.elapsedMs(m, now),
      remainingMs: clock.remainingMs(m, now),
      ranking: rankScorers(players, goals),
      timeline: buildTimeline(m, players, goals),
      score: teamScore(goals),
      keeper: keeperState(m, players, clock.elapsedMs(m, now)),
      events: buildEventRows(m, players, events),
    };
  }, [details, now]);

  // Changement de gardien : signalé quand le tour de garde avance sous nos yeux. Au retour dans
  // l'application après plus de 2 s, la notification a déjà prévenu.
  const shift = derived?.keeper?.shift ?? null;
  const sinceChange =
    derived && match && shift !== null ? derived.elapsedMs - shift * keeperIntervalMs(match) : 0;
  const announcedShift = useRef(shift);
  useEffect(() => {
    const previous = announcedShift.current;
    announcedShift.current = shift;
    if (previous === null || shift === null || shift <= previous) return;
    if (running && sinceChange < 2000) keeperChangeFeedback(sounds);
  }, [shift, sinceChange, running, sounds]);

  const actions = useMemo(
    () => ({
      refresh,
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
        matchEndFeedback(sounds);
      },
      /** Prolongation : le match repart pour `minutes` de plus. */
      extend: (minutes: number) => {
        extendMatch(db, matchId, minutes, Date.now());
        refresh();
      },
      /** À appeler au moment même de l'appui sur BUT. null si le match est terminé. */
      captureGoal: (): GoalCapture | null => {
        const capture = captureGoalMoment(db, matchId, Date.now());
        if (!capture) refresh();
        else goalPressedFeedback(sounds);
        return capture;
      },
      addGoal: (capture: GoalCapture, playerId: string, team: TeamSide) => {
        try {
          addGoal(db, { matchId, playerId, team, ...capture }, Date.now());
          goalRecordedFeedback(sounds);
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
      addEvent: (capture: GoalCapture, playerId: string, kind: EventKind) => {
        try {
          addEvent(db, { matchId, playerId, kind, ...capture }, Date.now());
        } finally {
          refresh();
        }
      },
      deleteEvent: (eventId: string) => {
        deleteEvent(db, eventId);
        refresh();
      },
      restoreGoal: (goal: Goal) => {
        restoreGoal(db, goal);
        refresh();
      },
      setAssist: (goalId: string, playerId: string | null) => {
        setAssist(db, goalId, playerId, Date.now());
        refresh();
      },
    }),
    [db, matchId, refresh, sounds],
  );

  return { details, derived, actions, refresh };
}
