import { formatDuration } from './clock';
import { buildEventRows, EVENT_ICON } from './events';
import { joinNames } from './career';
import { matchMvps } from './mvp';
import { formatMinute } from './minute';
import { assistsLabel, buildTimeline, goalsLabel, playersLabel, rankScorers, teamScore } from './stats';
import type { MatchDetails } from './types';
import { locale, t } from '@/i18n/i18n';

const DATE_FORMAT: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
};
const dateFormatters = new Map<string, Intl.DateTimeFormat>();

/** Par ex. « Dimanche 20 décembre 2026 à 18:00 ». */
export function formatMatchDate(timestamp: number): string {
  const tag = locale();
  const formatter = dateFormatters.get(tag) ?? new Intl.DateTimeFormat(tag, DATE_FORMAT);
  dateFormatters.set(tag, formatter);
  const text = formatter.format(new Date(timestamp));
  return text.charAt(0).toLocaleUpperCase(locale()) + text.slice(1);
}

/** Récapitulatif texte du match, pour la fonction de partage du téléphone. */
export function buildShareText(details: MatchDetails, playedDurationMs: number): string {
  const { match, players, goals, events } = details;
  const mvps = matchMvps(details);
  const score = teamScore(goals);
  const ranking = rankScorers(players, goals);
  const timeline = buildTimeline(match, players, goals);
  const lines: string[] = [];

  lines.push(`⚽ FIVE – ${t('Résumé du match')}`);
  lines.push(formatMatchDate(match.startedAt));
  lines.push('');
  lines.push(`${match.teamAName} ${score.A} – ${score.B} ${match.teamBName}`);
  if (score.A === score.B) lines.push(t('Match nul'));
  else lines.push(t('Victoire : {team}', { team: score.A > score.B ? match.teamAName : match.teamBName }));
  lines.push('');
  lines.push(
    t('Durée : {played} jouées sur {planned}', {
      played: formatDuration(playedDurationMs),
      planned: formatDuration(match.plannedDurationMs),
    }),
  );
  if (match.extraTimeMs > 0)
    lines.push(t('dont {extra} de prolongation', { extra: formatDuration(match.extraTimeMs) }));
  lines.push(`${goalsLabel(goals.length)} · ${playersLabel(players.length)}`);
  lines.push('');
  if (mvps.length > 0) {
    lines.push(`⭐ ${t('Homme du match')}${t(' : ')}${joinNames(mvps.map((p) => p.nickname))}`);
    lines.push('');
  }
  lines.push(`🏆 ${t('Classement des buteurs')}`);
  for (const row of ranking) {
    const team = row.team === 'A' ? match.teamAName : match.teamBName;
    const csc = row.ownGoals > 0 ? ` (+${row.ownGoals} ${t('csc')})` : '';
    lines.push(
      `${row.rank}. ${row.nickname} (${team})${t(' : ')}${goalsLabel(row.goals)}${csc}${row.assists > 0 ? `, ${assistsLabel(row.assists)}` : ''}`,
    );
  }
  if (timeline.length > 0) {
    lines.push('');
    lines.push(`⏱ ${t('Buts')}`);
    for (const row of timeline) {
      const csc = row.ownGoal ? ` ${t('(csc)')}` : '';
      const assist = row.assist ? ` (${t('passe de {name}', { name: row.assist })})` : '';
      lines.push(
        `${formatMinute(row.minute)} – ${row.nickname}${csc}${assist} · ${row.score.A}-${row.score.B}`,
      );
    }
  }
  const cards = buildEventRows(match, players, events).filter((r) => r.event.kind !== 'foul');
  if (cards.length > 0) {
    lines.push('');
    for (const r of cards)
      lines.push(`${EVENT_ICON[r.event.kind]} ${formatMinute(r.minute)} – ${r.nickname}`);
  }
  return lines.join('\n');
}
