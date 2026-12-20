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
  players: PlayerCareer[];
}

/** Statistiques cumulées sur tous les matchs terminés. */
export function getGlobalStats(db: Db): GlobalStats {
  const totals = db.get<{ match_count: number; goal_count: number }>(
    `SELECT COUNT(*) AS match_count,
            (SELECT COUNT(*) FROM goals g JOIN matches m ON m.id = g.match_id WHERE m.status = 'finished') AS goal_count
       FROM matches WHERE status = 'finished'`,
  ) ?? { match_count: 0, goal_count: 0 };

  const rows = db.all<{ player_id: string; nickname: string; matches: number; goals: number; wins: number }>(
    `WITH scores AS (
       SELECT m.id AS match_id,
              SUM(CASE WHEN g.team = 'A' THEN 1 ELSE 0 END) AS a,
              SUM(CASE WHEN g.team = 'B' THEN 1 ELSE 0 END) AS b
         FROM matches m LEFT JOIN goals g ON g.match_id = m.id
        WHERE m.status = 'finished'
        GROUP BY m.id
     )
     SELECT p.id AS player_id, p.nickname,
            COUNT(mp.match_id) AS matches,
            (SELECT COUNT(*) FROM goals g
               JOIN matches m ON m.id = g.match_id AND m.status = 'finished'
               JOIN match_players mp2 ON mp2.match_id = g.match_id AND mp2.player_id = g.player_id
              WHERE g.player_id = p.id AND g.team = mp2.team) AS goals,
            SUM(CASE WHEN (mp.team = 'A' AND s.a > s.b) OR (mp.team = 'B' AND s.b > s.a) THEN 1 ELSE 0 END) AS wins
       FROM players p
       JOIN match_players mp ON mp.player_id = p.id
       JOIN scores s ON s.match_id = mp.match_id
      GROUP BY p.id
      ORDER BY goals DESC, wins DESC, p.nickname COLLATE NOCASE`,
  );

  const players: PlayerCareer[] = [];
  rows.forEach((r, i) => {
    const prev = players[i - 1];
    players.push({
      playerId: r.player_id,
      nickname: r.nickname,
      matches: r.matches,
      goals: r.goals,
      wins: r.wins,
      rank: prev && prev.goals === r.goals ? prev.rank : i + 1,
    });
  });

  return {
    matchCount: totals.match_count,
    goalCount: totals.goal_count,
    averageGoals: totals.match_count === 0 ? 0 : totals.goal_count / totals.match_count,
    players,
  };
}
