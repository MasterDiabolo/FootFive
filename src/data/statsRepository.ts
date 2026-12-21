import {
  computeCareer,
  computeCareers,
  rankAssists,
  rankGeneral,
  rankScorers,
  type Career,
  type PlayerMatchRecord,
  type Ranked,
} from '@/domain/career';
import { computeDuos, type Duo } from '@/domain/duos';
import { mvpsByMatch } from '@/domain/mvp';
import { computeTrophies, type PlayerTrophy, type TrophyDefinition } from '@/domain/trophies';
import type { TeamSide } from '@/domain/types';

import type { Db } from './db';

export interface PlayerCareer {
  playerId: string;
  nickname: string;
  matches: number;
  goals: number;
  wins: number;
  rank: number;
}

export interface GlobalStats {
  matchCount: number;
  goalCount: number;
  averageGoals: number;
  /** Classement des buteurs (forme historique, gardée pour l'écran et les tests existants). */
  players: PlayerCareer[];
  /** Bilan complet de chaque joueur. */
  careers: Career[];
  scorers: Ranked<Career>[];
  general: Ranked<Career>[];
  passers: Ranked<Career>[];
  duos: Duo[];
}

interface RecordRow {
  match_id: string;
  player_id: string;
  nickname: string;
  started_at: number;
  team: TeamSide;
  team_a_name: string;
  team_b_name: string;
  score_a: number;
  score_b: number;
  goals: number;
  own_goals: number;
  assists: number;
  fouls: number;
  yellow_cards: number;
  red_cards: number;
  mvp_player_id: string | null;
}

const RECORDS_SQL = `
  SELECT mp.match_id, mp.player_id, p.nickname, m.started_at, mp.team,
         m.team_a_name, m.team_b_name, m.mvp_player_id,
         (SELECT COUNT(*) FROM goals g WHERE g.match_id = m.id AND g.team = 'A') AS score_a,
         (SELECT COUNT(*) FROM goals g WHERE g.match_id = m.id AND g.team = 'B') AS score_b,
         (SELECT COUNT(*) FROM goals g
           WHERE g.match_id = m.id AND g.player_id = mp.player_id AND g.team = mp.team) AS goals,
         (SELECT COUNT(*) FROM goals g
           WHERE g.match_id = m.id AND g.player_id = mp.player_id AND g.team <> mp.team) AS own_goals,
         (SELECT COUNT(*) FROM goals g
           WHERE g.match_id = m.id AND g.assist_player_id = mp.player_id) AS assists,
         (SELECT COUNT(*) FROM match_events e
           WHERE e.match_id = m.id AND e.player_id = mp.player_id AND e.kind = 'foul') AS fouls,
         (SELECT COUNT(*) FROM match_events e
           WHERE e.match_id = m.id AND e.player_id = mp.player_id AND e.kind = 'yellow') AS yellow_cards,
         (SELECT COUNT(*) FROM match_events e
           WHERE e.match_id = m.id AND e.player_id = mp.player_id AND e.kind = 'red') AS red_cards
    FROM match_players mp
    JOIN matches m ON m.id = mp.match_id AND m.status = 'finished'
    JOIN players p ON p.id = mp.player_id`;

const toRecord = (r: RecordRow): PlayerMatchRecord => {
  const mine = r.team === 'A';
  return {
    matchId: r.match_id,
    playerId: r.player_id,
    nickname: r.nickname,
    startedAt: r.started_at,
    team: r.team,
    teamName: mine ? r.team_a_name : r.team_b_name,
    opponentName: mine ? r.team_b_name : r.team_a_name,
    scoreFor: mine ? r.score_a : r.score_b,
    scoreAgainst: mine ? r.score_b : r.score_a,
    goals: r.goals,
    ownGoals: r.own_goals,
    assists: r.assists,
    fouls: r.fouls,
    yellowCards: r.yellow_cards,
    redCards: r.red_cards,
    mvpVote: r.mvp_player_id,
  };
};

/** Matchs terminés de tous les joueurs (ou d'un seul), du plus récent au plus ancien. */
export function getPlayerMatchRecords(db: Db, playerId?: string): PlayerMatchRecord[] {
  const rows =
    playerId === undefined
      ? db.all<RecordRow>(`${RECORDS_SQL} ORDER BY m.started_at DESC`)
      : db.all<RecordRow>(`${RECORDS_SQL} WHERE mp.player_id = ? ORDER BY m.started_at DESC`, [playerId]);
  return rows.map(toRecord);
}

/** Statistiques cumulées sur tous les matchs terminés. */
export function getGlobalStats(db: Db): GlobalStats {
  const totals = db.get<{ match_count: number; goal_count: number }>(
    `SELECT COUNT(*) AS match_count,
            (SELECT COUNT(*) FROM goals g JOIN matches m ON m.id = g.match_id WHERE m.status = 'finished') AS goal_count
       FROM matches WHERE status = 'finished'`,
  ) ?? { match_count: 0, goal_count: 0 };

  const records = getPlayerMatchRecords(db);
  const careers = computeCareers(records);
  const scorers = rankScorers(careers);
  return {
    matchCount: totals.match_count,
    goalCount: totals.goal_count,
    averageGoals: totals.match_count === 0 ? 0 : totals.goal_count / totals.match_count,
    players: scorers.map(({ rank, item }) => ({
      playerId: item.playerId,
      nickname: item.nickname,
      matches: item.matches,
      goals: item.goals,
      wins: item.wins,
      rank,
    })),
    careers,
    scorers,
    general: rankGeneral(careers),
    passers: rankAssists(careers),
    duos: computeDuos(records),
  };
}

export interface PlayerProfile {
  career: Career;
  /** Rang au classement des buteurs et au classement général, parmi tous les joueurs. */
  scorerRank: number;
  generalRank: number;
  playerCount: number;
  records: PlayerMatchRecord[];
  /** Nombre de fois homme du match. */
  mvpCount: number;
  trophies: PlayerTrophy[];
  /** Ses coéquipiers, du duo le plus victorieux au moins victorieux. */
  duos: Duo[];
}

/** Fiche d'un joueur ; undefined s'il n'existe pas. Un joueur sans match terminé a un bilan vide. */
export function getPlayerProfile(db: Db, playerId: string): PlayerProfile | undefined {
  const player = db.get<{ nickname: string }>('SELECT nickname FROM players WHERE id = ?', [playerId]);
  if (!player) return undefined;
  const records = getPlayerMatchRecords(db, playerId);
  const career = computeCareer(playerId, player.nickname, records);
  const stats = getGlobalStats(db);
  const mvps = mvpMatchesOf(playerId, mvpsByMatch(getPlayerMatchRecords(db)));
  const rankIn = (list: Ranked<Career>[]) => list.find((r) => r.item.playerId === playerId)?.rank ?? 0;
  return {
    career,
    scorerRank: rankIn(stats.scorers),
    generalRank: rankIn(stats.general),
    playerCount: stats.careers.length,
    records,
    mvpCount: mvps.size,
    trophies: computeTrophies(records, mvps),
    duos: stats.duos.filter((d) => d.players.some((p) => p.id === playerId)),
  };
}

const mvpMatchesOf = (playerId: string, byMatch: Map<string, string[]>) =>
  new Set([...byMatch].filter(([, ids]) => ids.includes(playerId)).map(([matchId]) => matchId));

/** Trophées gagnés pendant un match : qui, et lequel. */
export function getTrophiesWonIn(
  db: Db,
  matchId: string,
): { playerId: string; nickname: string; trophy: TrophyDefinition }[] {
  const records = getPlayerMatchRecords(db);
  const byMatch = mvpsByMatch(records);
  return records
    .filter((r) => r.matchId === matchId)
    .flatMap((r) =>
      computeTrophies(
        records.filter((x) => x.playerId === r.playerId),
        mvpMatchesOf(r.playerId, byMatch),
      )
        .filter((x) => x.wonIn === matchId)
        .map(({ trophy }) => ({ playerId: r.playerId, nickname: r.nickname, trophy })),
    );
}
