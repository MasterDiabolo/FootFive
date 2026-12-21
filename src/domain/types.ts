import type { HalfTimeState } from './halfTime';

export type TeamSide = 'A' | 'B';

export type MatchStatus = 'running' | 'paused' | 'finished';

export type EndReason = 'timer' | 'manual';

export interface Player {
  id: string;
  nickname: string;
  createdAt: number;
}

export interface Match {
  id: string;
  status: MatchStatus;
  plannedDurationMs: number;
  createdAt: number;
  startedAt: number;
  endedAt: number | null;
  /** Temps de jeu cumulé avant la dernière reprise du chrono. */
  elapsedBeforePauseMs: number;
  /** Instant (epoch ms) de la dernière reprise ; null quand le chrono est arrêté. */
  runningSince: number | null;
  /** Durée réellement jouée, figée à la fin du match. */
  playedDurationMs: number | null;
  endReason: EndReason | null;
  teamAName: string;
  teamBName: string;
  /** Prolongations ajoutées après la fin du temps prévu (déjà comprises dans plannedDurationMs). */
  extraTimeMs: number;
  /** Mi-temps facultative : à venir, en cours, passée, ou aucune. */
  halfTime: HalfTimeState;
  /** Gardien tournant : minutes entre deux changements, 0 si aucun rappel. */
  keeperMinutes: number;
  /** Homme du match choisi par les joueurs ; null : calcul automatique (voir domain/mvp.ts). */
  mvpPlayerId: string | null;
  /** Photo de groupe : nom du fichier seulement (le dossier peut changer d'une version à l'autre). */
  photoFile: string | null;
}

export interface MatchPlayer {
  matchId: string;
  playerId: string;
  /** Surnom tel qu'il était au moment du match. */
  nickname: string;
  team: TeamSide;
  position: number;
}

export interface Goal {
  id: string;
  matchId: string;
  playerId: string;
  /** Équipe qui bénéficie du but. */
  team: TeamSide;
  /** Temps de jeu exact au moment de l'appui sur le bouton BUT. */
  elapsedMs: number;
  /** Heure réelle (epoch ms) de l'appui sur le bouton BUT. */
  recordedAt: number;
  updatedAt: number | null;
  /** Passeur (coéquipier du buteur), ou null. Jamais pour un but contre son camp. */
  assistPlayerId: string | null;
}

export type EventKind = 'foul' | 'yellow' | 'red';

/** Faute ou carton d'un joueur pendant un match. */
export interface MatchEvent {
  id: string;
  matchId: string;
  playerId: string;
  kind: EventKind;
  elapsedMs: number;
  recordedAt: number;
}

export interface MatchDetails {
  match: Match;
  players: MatchPlayer[];
  goals: Goal[];
  events: MatchEvent[];
}

export const otherTeam = (team: TeamSide): TeamSide => (team === 'A' ? 'B' : 'A');
