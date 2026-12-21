import { expiryTimestamp } from './clock';
import { halfTimePoint, halfTimeTimestamp } from './halfTime';
import { canRotate, keeperIntervalMs, keepersAt } from './keeper';
import type { SoundPreferences } from './sounds';
import { teamScore } from './stats';
import type { MatchDetails } from './types';
import { msg, t } from '@/i18n/i18n';

/**
 * Alerte de fin de match quand l'application n'est pas à l'écran (écran éteint, autre application).
 * Elle prend la forme d'une notification locale programmée pour l'instant exact où le chrono
 * atteint zéro. Ce module décide seulement *quoi* programmer ; l'envoi au système est ailleurs.
 */

export const MATCH_END_ALERT_PREFIX = 'match-end-';
/** Nom du fichier de son embarqué dans l'application (voir le plugin expo-notifications). */
export const FINAL_WHISTLE_FILE = 'final_whistle.wav';

/**
 * Sur Android, le son et la vibration d'une notification sont fixés par son canal, et un canal
 * ne peut plus être modifié une fois créé. D'où un canal par combinaison de réglages.
 */
export const MATCH_END_CHANNELS = {
  soundAndVibration: {
    id: 'match-end',
    name: msg('Fin de match : sifflet et vibration'),
    sound: true,
    vibration: true,
  },
  sound: { id: 'match-end-sound', name: msg('Fin de match : sifflet seul'), sound: true, vibration: false },
  vibration: {
    id: 'match-end-vibration',
    name: msg('Fin de match : vibration seule'),
    sound: false,
    vibration: true,
  },
} as const;

export type MatchEndChannel = (typeof MATCH_END_CHANNELS)[keyof typeof MATCH_END_CHANNELS];

export const MATCH_END_VIBRATION_PATTERN = [0, 600, 250, 600, 250, 1200];

export interface MatchEndAlertPlan {
  identifier: string;
  /** Instant (epoch ms) de la notification : la fin exacte du temps de jeu. */
  at: number;
  channel: MatchEndChannel;
  title: string;
  body: string;
  matchId: string;
}

export function channelFor(
  prefs: Pick<SoundPreferences, 'endWhistle' | 'vibrations'>,
): MatchEndChannel | null {
  if (prefs.endWhistle && prefs.vibrations) return MATCH_END_CHANNELS.soundAndVibration;
  if (prefs.endWhistle) return MATCH_END_CHANNELS.sound;
  if (prefs.vibrations) return MATCH_END_CHANNELS.vibration;
  return null;
}

export const isMatchEndAlert = (identifier: string) => identifier.startsWith(MATCH_END_ALERT_PREFIX);

/** null : aucune alerte à programmer (match en pause ou terminé, alerte coupée, fin déjà passée). */
export function planMatchEndAlert(
  details: MatchDetails | undefined,
  prefs: Pick<SoundPreferences, 'endWhistle' | 'vibrations'>,
  now: number,
): MatchEndAlertPlan | null {
  if (!details || details.match.status !== 'running') return null;
  const channel = channelFor(prefs);
  if (!channel) return null;
  const { match } = details;
  const score = teamScore(details.goals);
  const scoreLine = `${match.teamAName} ${score.A} – ${score.B} ${match.teamBName}`;
  // Mi-temps à venir : c'est elle qui arrive d'abord (le chrono s'y arrête).
  const half = halfTimeTimestamp(match);
  if (half !== null) {
    if (half <= now) return null;
    return {
      identifier: MATCH_END_ALERT_PREFIX + match.id,
      at: half,
      channel,
      title: t('Mi-temps'),
      body: `${t('Fin de la première mi-temps.')} ${scoreLine}`,
      matchId: match.id,
    };
  }
  const at = expiryTimestamp(match);
  if (at === null || at <= now) return null;
  return {
    identifier: MATCH_END_ALERT_PREFIX + match.id,
    at,
    channel,
    title: t('Fin du match'),
    body: `${t('Le temps est écoulé.')} ${scoreLine}`,
    matchId: match.id,
  };
}

/** Nombre de changements de gardien programmés d'avance (reprogrammés à chaque but, pause, reprise). */
export const KEEPER_ALERTS_AHEAD = 12;

/**
 * Alertes de changement de gardien, écran éteint. Celles qui tombent à la mi-temps, à la fin ou
 * après n'y sont pas : le chrono s'arrête et une autre alerte prévient déjà.
 */
export function planKeeperAlerts(
  details: MatchDetails | undefined,
  prefs: Pick<SoundPreferences, 'endWhistle' | 'vibrations'>,
  now: number,
): MatchEndAlertPlan[] {
  if (!details || details.match.status !== 'running') return [];
  const { match, players } = details;
  if (match.runningSince === null) return [];
  const interval = keeperIntervalMs(match);
  const channel = channelFor(prefs);
  if (!channel || interval <= 0 || !canRotate(players)) return [];
  const stop = match.halfTime === 'pending' ? halfTimePoint(match) : match.plannedDurationMs;
  // Instant réel où le temps de jeu vaut zéro, si le chrono n'avait jamais été arrêté.
  const origin = match.runningSince - match.elapsedBeforePauseMs;
  const plans: MatchEndAlertPlan[] = [];
  const first = Math.floor(Math.max(0, now - origin) / interval) + 1;
  for (let shift = first; shift * interval < stop && plans.length < KEEPER_ALERTS_AHEAD; shift++) {
    const keepers = keepersAt(players, shift);
    plans.push({
      identifier: `${MATCH_END_ALERT_PREFIX}keeper-${shift}-${match.id}`,
      at: origin + shift * interval,
      channel,
      title: t('Changement de gardien'),
      body: `🧤 ${match.teamAName}${t(' : ')}${keepers.A} · ${match.teamBName}${t(' : ')}${keepers.B}`,
      matchId: match.id,
    });
  }
  return plans;
}
