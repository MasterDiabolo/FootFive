import { footballMinute } from './minute';
import type { Goal, Match, MatchPlayer, TeamSide } from './types';
import { tp } from '@/i18n/i18n';

export interface ScorerRow {
  playerId: string;
  nickname: string;
  team: TeamSide;
  goals: number;
  ownGoals: number;
  assists: number;
  /** Rang « sportif » : les ex æquo partagent le même rang (1, 1, 3…). */
  rank: number;
}

/** Un but est contre son camp quand le buteur n'appartient pas à l'équipe qui en bénéficie. */
export function isOwnGoal(goal: Goal, players: readonly MatchPlayer[]): boolean {
  const scorer = players.find((p) => p.playerId === goal.playerId);
  return scorer !== undefined && scorer.team !== goal.team;
}

export function sortGoalsChronologically(goals: readonly Goal[]): Goal[] {
  return [...goals].sort(
    (a, b) => a.elapsedMs - b.elapsedMs || a.recordedAt - b.recordedAt || a.id.localeCompare(b.id),
  );
}

const collator = new Intl.Collator('fr', { sensitivity: 'base' });

/**
 * Classement des buteurs : tous les participants, buts décroissants,
 * puis ordre alphabétique. Les buts contre son camp ne comptent pas.
 */
export function rankScorers(players: readonly MatchPlayer[], goals: readonly Goal[]): ScorerRow[] {
  const rows: ScorerRow[] = players.map((p) => ({
    playerId: p.playerId,
    nickname: p.nickname,
    team: p.team,
    goals: 0,
    ownGoals: 0,
    assists: 0,
    rank: 0,
  }));
  const byId = new Map(rows.map((r) => [r.playerId, r]));
  for (const goal of goals) {
    const passer = goal.assistPlayerId === null ? undefined : byId.get(goal.assistPlayerId);
    if (passer) passer.assists += 1;
    const row = byId.get(goal.playerId);
    if (!row) continue;
    if (row.team === goal.team) row.goals += 1;
    else row.ownGoals += 1;
  }
  rows.sort((a, b) => b.goals - a.goals || collator.compare(a.nickname, b.nickname));
  rows.forEach((row, i) => {
    row.rank = i > 0 && rows[i - 1].goals === row.goals ? rows[i - 1].rank : i + 1;
  });
  return rows;
}

export function teamScore(goals: readonly Goal[]): Record<TeamSide, number> {
  return {
    A: goals.filter((g) => g.team === 'A').length,
    B: goals.filter((g) => g.team === 'B').length,
  };
}

export type MatchOutcome = TeamSide | 'draw';

export function matchOutcome(goals: readonly Goal[]): MatchOutcome {
  const s = teamScore(goals);
  if (s.A === s.B) return 'draw';
  return s.A > s.B ? 'A' : 'B';
}

export interface TimelineRow {
  goal: Goal;
  minute: number;
  nickname: string;
  ownGoal: boolean;
  /** Surnom du passeur, ou null. */
  assist: string | null;
  /** Buts cumulés du joueur à cet instant (hors contre son camp). */
  playerTotal: number;
  /** Score des équipes juste après ce but. */
  score: Record<TeamSide, number>;
}

export function buildTimeline(
  match: Pick<Match, 'plannedDurationMs'>,
  players: readonly MatchPlayer[],
  goals: readonly Goal[],
): TimelineRow[] {
  const names = new Map(players.map((p) => [p.playerId, p]));
  const totals = new Map<string, number>();
  const score: Record<TeamSide, number> = { A: 0, B: 0 };
  return sortGoalsChronologically(goals).map((goal) => {
    const scorer = names.get(goal.playerId);
    const ownGoal = scorer !== undefined && scorer.team !== goal.team;
    if (!ownGoal) totals.set(goal.playerId, (totals.get(goal.playerId) ?? 0) + 1);
    score[goal.team] += 1;
    return {
      goal,
      minute: footballMinute(goal.elapsedMs, match.plannedDurationMs),
      nickname: scorer?.nickname ?? '?',
      ownGoal,
      assist: goal.assistPlayerId === null ? null : (names.get(goal.assistPlayerId)?.nickname ?? null),
      playerTotal: totals.get(goal.playerId) ?? 0,
      score: { ...score },
    };
  });
}

export interface MatchSummary {
  plannedDurationMs: number;
  playedDurationMs: number;
  totalGoals: number;
  playerCount: number;
  score: Record<TeamSide, number>;
  outcome: MatchOutcome;
}

export function summarizeMatch(
  match: Match,
  players: readonly MatchPlayer[],
  goals: readonly Goal[],
  playedDurationMs: number,
): MatchSummary {
  return {
    plannedDurationMs: match.plannedDurationMs,
    playedDurationMs,
    totalGoals: goals.length,
    playerCount: players.length,
    score: teamScore(goals),
    outcome: matchOutcome(goals),
  };
}

export const assistsLabel = (n: number) => tp(n, '{n} passe', '{n} passes');
export const goalsLabel = (n: number) => tp(n, '{n} but', '{n} buts');
export const playersLabel = (n: number) => tp(n, '{n} joueur', '{n} joueurs');
