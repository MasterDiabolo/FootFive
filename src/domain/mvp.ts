import { resultOf, type PlayerMatchRecord } from './career';
import { isOwnGoal, teamScore } from './stats';
import type { MatchDetails, MatchPlayer } from './types';

/**
 * Homme du match. Les joueurs peuvent le choisir ; sinon il est calculé :
 * but 3 points, passe décisive 2, victoire 2, but contre son camp -2, carton jaune -1, rouge -3.
 * Il faut avoir marqué ou fait une passe : un match sans but n'a pas d'homme du match calculé.
 */
type MvpRecord = Pick<
  PlayerMatchRecord,
  | 'matchId'
  | 'playerId'
  | 'scoreFor'
  | 'scoreAgainst'
  | 'goals'
  | 'assists'
  | 'ownGoals'
  | 'yellowCards'
  | 'redCards'
  | 'mvpVote'
>;

export const mvpPoints = (r: MvpRecord) =>
  r.goals * 3 +
  r.assists * 2 +
  (resultOf(r) === 'win' ? 2 : 0) -
  r.ownGoals * 2 -
  r.yellowCards -
  r.redCards * 3;

/** Homme(s) du match parmi les joueurs d'un même match : plusieurs en cas d'égalité parfaite. */
export function mvpsOfMatch(records: readonly MvpRecord[]): string[] {
  const vote = records.find((r) => r.mvpVote !== null)?.mvpVote;
  if (vote && records.some((r) => r.playerId === vote)) return [vote];
  const candidates = records.filter((r) => r.goals + r.assists > 0 && mvpPoints(r) > 0);
  if (candidates.length === 0) return [];
  // À égalité de points : le vainqueur, puis celui qui a le plus de buts.
  const keyOf = (r: MvpRecord) => mvpPoints(r) * 10_000 + (resultOf(r) === 'win' ? 1000 : 0) + r.goals;
  const best = Math.max(...candidates.map(keyOf));
  return candidates.filter((r) => keyOf(r) === best).map((r) => r.playerId);
}

/** Homme(s) de chaque match : identifiant du match → joueurs. */
export function mvpsByMatch(records: readonly PlayerMatchRecord[]): Map<string, string[]> {
  const byMatch = new Map<string, PlayerMatchRecord[]>();
  for (const r of records) byMatch.set(r.matchId, [...(byMatch.get(r.matchId) ?? []), r]);
  return new Map([...byMatch].map(([id, list]) => [id, mvpsOfMatch(list)]));
}

/** Homme(s) d'un match terminé ; vide tant que le match n'est pas fini. */
export function matchMvps({ match, players, goals, events }: MatchDetails): MatchPlayer[] {
  if (match.status !== 'finished') return [];
  const score = teamScore(goals);
  const ids = mvpsOfMatch(
    players.map((p) => {
      const mine = goals.filter((g) => g.playerId === p.playerId);
      const ownGoals = mine.filter((g) => isOwnGoal(g, players)).length;
      const cards = (kind: string) =>
        events.filter((e) => e.playerId === p.playerId && e.kind === kind).length;
      return {
        matchId: match.id,
        playerId: p.playerId,
        scoreFor: score[p.team],
        scoreAgainst: score[p.team === 'A' ? 'B' : 'A'],
        goals: mine.length - ownGoals,
        ownGoals,
        assists: goals.filter((g) => g.assistPlayerId === p.playerId).length,
        yellowCards: cards('yellow'),
        redCards: cards('red'),
        mvpVote: match.mvpPlayerId,
      };
    }),
  );
  return players.filter((p) => ids.includes(p.playerId));
}
