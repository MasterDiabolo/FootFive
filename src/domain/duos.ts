import { resultOf, type PlayerMatchRecord } from './career';

/** Deux joueurs qui ont joué dans la même équipe. */
export interface Duo {
  players: [{ id: string; nickname: string }, { id: string; nickname: string }];
  matches: number;
  wins: number;
  winRate: number;
}

const collator = new Intl.Collator('fr', { sensitivity: 'base' });

/** Tous les duos, de celui qui a gagné le plus de matchs ensemble à celui qui en a gagné le moins. */
export function computeDuos(records: readonly PlayerMatchRecord[]): Duo[] {
  const teams = new Map<string, PlayerMatchRecord[]>();
  for (const r of records) {
    const key = `${r.matchId}/${r.team}`;
    teams.set(key, [...(teams.get(key) ?? []), r]);
  }
  const duos = new Map<string, Duo>();
  for (const team of teams.values()) {
    team.forEach((x, i) => {
      for (const y of team.slice(i + 1)) {
        const [a, b] = x.playerId < y.playerId ? [x, y] : [y, x];
        const key = `${a.playerId}/${b.playerId}`;
        const duo = duos.get(key) ?? {
          players: [
            { id: a.playerId, nickname: a.nickname },
            { id: b.playerId, nickname: b.nickname },
          ],
          matches: 0,
          wins: 0,
          winRate: 0,
        };
        duo.matches += 1;
        if (resultOf(a) === 'win') duo.wins += 1;
        duo.winRate = duo.wins / duo.matches;
        duos.set(key, duo);
      }
    });
  }
  const list = [...duos.values()];
  for (const duo of list) duo.players.sort((a, b) => collator.compare(a.nickname, b.nickname));
  return list.sort(
    (a, b) =>
      b.wins - a.wins ||
      b.winRate - a.winRate ||
      collator.compare(a.players[0].nickname, b.players[0].nickname) ||
      collator.compare(a.players[1].nickname, b.players[1].nickname),
  );
}
