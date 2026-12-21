import { balanceTeams } from '@/domain/balance';
import { DURATION_DEFAULT_MIN } from '@/domain/duration';
import { validateNickname, type NicknameError } from '@/domain/nickname';
import { DEFAULT_TEAM_NAMES, shuffleTeams, teamForNewPlayer } from '@/domain/teams';
import { otherTeam, type TeamSide } from '@/domain/types';
import { t } from '@/i18n/i18n';

export interface DraftPlayer {
  /** Clé locale, stable pendant l'édition (le vrai identifiant est attribué au lancement). */
  key: string;
  nickname: string;
  team: TeamSide;
}

export interface Draft {
  players: DraftPlayer[];
  teamNames: Record<TeamSide, string>;
  durationMinutes: number;
  /** Arrêt automatique du chrono à la moitié du temps. */
  halfTime: boolean;
  /** Gardien tournant : minutes entre deux changements, 0 si aucun rappel. */
  keeperMinutes: number;
}

export const emptyDraft = (): Draft => ({
  players: [],
  teamNames: { A: t(DEFAULT_TEAM_NAMES.A), B: t(DEFAULT_TEAM_NAMES.B) },
  durationMinutes: DURATION_DEFAULT_MIN,
  halfTime: false,
  keeperMinutes: 0,
});

export type DraftResult = { ok: true; draft: Draft } | { ok: false; error: NicknameError };

let keySeq = 0;
const nextKey = () => `p${Date.now().toString(36)}${(keySeq++).toString(36)}`;

export function addPlayer(draft: Draft, raw: string): DraftResult {
  const v = validateNickname(
    raw,
    draft.players.map((p) => p.nickname),
  );
  if (!v.ok) return v;
  const team = teamForNewPlayer(draft.players.map((p) => p.team));
  return {
    ok: true,
    draft: { ...draft, players: [...draft.players, { key: nextKey(), nickname: v.value, team }] },
  };
}

export function renamePlayer(draft: Draft, key: string, raw: string): DraftResult {
  const index = draft.players.findIndex((p) => p.key === key);
  if (index < 0) return { ok: true, draft };
  const v = validateNickname(
    raw,
    draft.players.map((p) => p.nickname),
    index,
  );
  if (!v.ok) return v;
  const players = draft.players.map((p) => (p.key === key ? { ...p, nickname: v.value } : p));
  return { ok: true, draft: { ...draft, players } };
}

export const removePlayer = (draft: Draft, key: string): Draft => ({
  ...draft,
  players: draft.players.filter((p) => p.key !== key),
});

export const togglePlayerTeam = (draft: Draft, key: string): Draft => ({
  ...draft,
  players: draft.players.map((p) => (p.key === key ? { ...p, team: otherTeam(p.team) } : p)),
});

export function shufflePlayers(draft: Draft, random?: () => number): Draft {
  const teams = shuffleTeams(draft.players.length, random);
  return { ...draft, players: draft.players.map((p, i) => ({ ...p, team: teams[i] })) };
}

/**
 * Équipes équilibrées selon le niveau de chaque joueur (voir domain/balance.ts).
 * Renvoie aussi le niveau cumulé de chaque équipe, pour l'afficher.
 */
export function balancePlayers(
  draft: Draft,
  ratingOf: (nickname: string) => number,
  random?: () => number,
): { draft: Draft; strength: Record<TeamSide, number> } {
  const { teams, strength } = balanceTeams(
    draft.players.map((p) => ratingOf(p.nickname)),
    random,
  );
  return { draft: { ...draft, players: draft.players.map((p, i) => ({ ...p, team: teams[i] })) }, strength };
}

/** Empreinte de la composition : sert à savoir si elle a changé depuis l'équilibrage. */
export const lineupSignature = (draft: Draft) =>
  draft.players.map((p) => `${p.nickname}:${p.team}`).join('|');

/** Brouillon pré-rempli avec les joueurs, les équipes et la durée d'un match précédent. */
export function draftFromMatch(
  players: readonly { nickname: string; team: TeamSide }[],
  teamNames: Record<TeamSide, string>,
  durationMinutes: number,
  halfTime = false,
  keeperMinutes = 0,
): Draft {
  return {
    players: players.map((p) => ({ key: nextKey(), nickname: p.nickname, team: p.team })),
    teamNames: { ...teamNames },
    durationMinutes,
    halfTime,
    keeperMinutes,
  };
}
