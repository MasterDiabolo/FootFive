import { formatDuration } from './clock';
import { formatMinute } from './minute';
import { formatMatchDate } from './shareText';
import { matchMvps } from './mvp';
import { joinNames } from './career';
import { buildTimeline, goalsLabel, playersLabel, rankScorers, teamScore } from './stats';
import type { MatchDetails, TeamSide } from './types';
import { t } from '@/i18n/i18n';

/** Contenu de l'image de partage d'un match : seulement des textes, la mise en page est ailleurs. */

export interface ShareCardScorer {
  /** Par ex. « Ana » ou « Bilal (csc) ». */
  name: string;
  /** Minutes de ses buts, dans l'ordre : « 03', 17' ». */
  minutes: string;
}

export interface ShareCardTeam {
  side: TeamSide;
  name: string;
  score: number;
  winner: boolean;
  scorers: ShareCardScorer[];
}

export interface ShareCardData {
  date: string;
  teams: [ShareCardTeam, ShareCardTeam];
  result: string;
  /** Par ex. « 40 min · 6 buts · 10 joueurs ». */
  facts: string;
  /** Meilleur(s) buteur(s) du match, ou null si personne n'a marqué. */
  topScorer: string | null;
  /** Homme(s) du match, ou null. */
  mvp: string | null;
}

export function buildShareCard(details: MatchDetails, playedDurationMs: number): ShareCardData {
  const { match, players, goals } = details;
  const mvps = matchMvps(details);
  const score = teamScore(goals);
  const timeline = buildTimeline(match, players, goals);
  const teamName = (side: TeamSide) => (side === 'A' ? match.teamAName : match.teamBName);

  const scorersOf = (side: TeamSide): ShareCardScorer[] => {
    const groups = new Map<string, { name: string; minutes: string[] }>();
    for (const row of timeline) {
      if (row.goal.team !== side) continue;
      const key = `${row.goal.playerId}${row.ownGoal ? ':csc' : ''}`;
      const group = groups.get(key) ?? {
        name: row.ownGoal ? `${row.nickname} ${t('(csc)')}` : row.nickname,
        minutes: [],
      };
      group.minutes.push(formatMinute(row.minute));
      groups.set(key, group);
    }
    return [...groups.values()].map((g) => ({ name: g.name, minutes: g.minutes.join(', ') }));
  };

  const team = (side: TeamSide): ShareCardTeam => ({
    side,
    name: teamName(side),
    score: score[side],
    winner: score[side] > score[side === 'A' ? 'B' : 'A'],
    scorers: scorersOf(side),
  });

  const ranking = rankScorers(players, goals).filter((r) => r.rank === 1 && r.goals > 0);
  const topScorer =
    ranking.length === 0
      ? null
      : `${joinNames(ranking.map((r) => r.nickname))} · ${goalsLabel(ranking[0].goals)}`;

  const duration =
    match.extraTimeMs > 0
      ? t('{played} (dont {extra} de prolongation)', {
          played: formatDuration(playedDurationMs),
          extra: formatDuration(match.extraTimeMs),
        })
      : formatDuration(playedDurationMs);

  return {
    date: formatMatchDate(match.startedAt),
    teams: [team('A'), team('B')],
    result:
      score.A === score.B
        ? t('Match nul')
        : t('Victoire : {team}', { team: teamName(score.A > score.B ? 'A' : 'B') }),
    facts: `${duration} · ${goalsLabel(goals.length)} · ${playersLabel(players.length)}`,
    topScorer,
    mvp: mvps.length === 0 ? null : joinNames(mvps.map((p) => p.nickname)),
  };
}
