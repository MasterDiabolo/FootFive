import { formatDuration } from './clock';
import { formatMinute } from './minute';
import { buildTimeline, goalsLabel, rankScorers, teamScore } from './stats';
import type { MatchDetails } from './types';

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Par ex. « Dimanche 20 décembre 2026 à 18:00 ». */
export function formatMatchDate(timestamp: number): string {
  const text = dateFormatter.format(new Date(timestamp));
  return text.charAt(0).toLocaleUpperCase('fr-FR') + text.slice(1);
}

/** Récapitulatif texte du match, pour la fonction de partage du téléphone. */
export function buildShareText({ match, players, goals }: MatchDetails, playedDurationMs: number): string {
  const score = teamScore(goals);
  const ranking = rankScorers(players, goals);
  const timeline = buildTimeline(match, players, goals);
  const lines: string[] = [];

  lines.push('⚽ FIVE – Résumé du match');
  lines.push(formatMatchDate(match.startedAt));
  lines.push('');
  lines.push(`${match.teamAName} ${score.A} – ${score.B} ${match.teamBName}`);
  if (score.A === score.B) lines.push('Match nul');
  else lines.push(`Victoire : ${score.A > score.B ? match.teamAName : match.teamBName}`);
  lines.push('');
  lines.push(
    `Durée : ${formatDuration(playedDurationMs)} jouées sur ${formatDuration(match.plannedDurationMs)}`,
  );
  if (match.extraTimeMs > 0) lines.push(`dont ${formatDuration(match.extraTimeMs)} de prolongation`);
  lines.push(`${goalsLabel(goals.length)} · ${players.length} joueurs`);
  lines.push('');
  lines.push('🏆 Classement des buteurs');
  for (const row of ranking) {
    const team = row.team === 'A' ? match.teamAName : match.teamBName;
    const csc = row.ownGoals > 0 ? ` (+${row.ownGoals} csc)` : '';
    lines.push(`${row.rank}. ${row.nickname} (${team}) : ${goalsLabel(row.goals)}${csc}`);
  }
  if (timeline.length > 0) {
    lines.push('');
    lines.push('⏱ Buts');
    for (const t of timeline) {
      const csc = t.ownGoal ? ' (csc)' : '';
      lines.push(`${formatMinute(t.minute)} – ${t.nickname}${csc} · ${t.score.A}-${t.score.B}`);
    }
  }
  return lines.join('\n');
}
