import {
  computeCareer,
  computeCareers,
  rankGeneral,
  rankScorers,
  type Career,
  type PlayerMatchRecord,
  type Ranked,
} from '@/domain/career';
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
}

const RECORDS_SQL = `
  SELECT mp.match_id, mp.player_id, p.nickname, m.started_at, mp.team,
         m.team_a_name, m.team_b_name,
         (SELECT COUNT(*) FROM goals g WHERE g.match_id = m.id AND g.team = 'A') AS score_a,
         (SELECT COUNT(*) FROM goals g WHERE g.match_id = m.id AND g.team = 'B') AS score_b,
         (SELECT COUNT(*) FROM goals g
           WHERE g.match_id = m.id AND g.player_id = mp.player_id AND g.team = mp.team) AS goals,
         (SELECT COUNT(*) FROM goals g
           WHERE g.match_id = m.id AND g.player_id = mp.player_id AND g.team <> mp.team) AS own_goals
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

  const careers = computeCareers(getPlayerMatchRecords(db));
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
  };
}

export interface PlayerProfile {
  career: Career;
  /** Rang au classement des buteurs et au classement général, parmi tous les joueurs. */
  scorerRank: number;
  generalRank: number;
  playerCount: number;
  records: PlayerMatchRecord[];
}

/** Fiche d'un joueur ; undefined s'il n'existe pas. Un joueur sans match terminé a un bilan vide. */
export function getPlayerProfile(db: Db, playerId: string): PlayerProfile | undefined {
  const player = db.get<{ nickname: string }>('SELECT nickname FROM players WHERE id = ?', [playerId]);
  if (!player) return undefined;
  const records = getPlayerMatchRecords(db, playerId);
  const career = computeCareer(playerId, player.nickname, records);
  const stats = getGlobalStats(db);
  const rankIn = (list: Ranked<Career>[]) => list.find((r) => r.item.playerId === playerId)?.rank ?? 0;
  return {
    career,
    scorerRank: rankIn(stats.scorers),
    generalRank: rankIn(stats.general),
    playerCount: stats.careers.length,
    records,
  };
}
