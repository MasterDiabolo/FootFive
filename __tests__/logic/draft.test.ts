import {
  addPlayer,
  emptyDraft,
  removePlayer,
  renamePlayer,
  shufflePlayers,
  togglePlayerTeam,
  type Draft,
} from '@/features/newMatch/draft';

const add = (d: Draft, name: string) => {
  const r = addPlayer(d, name);
  if (!r.ok) throw new Error(r.error);
  return r.draft;
};

describe('brouillon de match', () => {
  it('démarre vide avec 40 minutes et deux équipes nommées', () => {
    const d = emptyDraft();
    expect(d.players).toEqual([]);
    expect(d.durationMinutes).toBe(40);
    expect(d.teamNames).toEqual({ A: 'Équipe A', B: 'Équipe B' });
  });

  it('ajoute des joueurs en alternant les équipes', () => {
    let d = emptyDraft();
    for (const n of ['Kylian', 'Lucas', 'Mehdi', 'Thomas', 'Zoé']) d = add(d, n);
    expect(d.players.map((p) => p.team)).toEqual(['A', 'B', 'A', 'B', 'A']);
    expect(new Set(d.players.map((p) => p.key)).size).toBe(5);
  });

  it('refuse un surnom vide ou en double', () => {
    const d = add(emptyDraft(), 'Lucas');
    expect(addPlayer(d, '  ')).toEqual({ ok: false, error: 'empty' });
    expect(addPlayer(d, 'lucas')).toEqual({ ok: false, error: 'duplicate' });
  });

  it('modifie et supprime un joueur', () => {
    let d = add(add(emptyDraft(), 'Lucas'), 'Mehdi');
    const [lucas, mehdi] = d.players;
    expect(renamePlayer(d, lucas.key, 'Mehdi')).toEqual({ ok: false, error: 'duplicate' });
    const r = renamePlayer(d, lucas.key, 'Luca');
    expect(r.ok && r.draft.players[0].nickname).toBe('Luca');
    d = removePlayer(d, mehdi.key);
    expect(d.players.map((p) => p.nickname)).toEqual(['Lucas']);
  });

  it('change un joueur d’équipe et mélange les équipes', () => {
    let d = add(add(emptyDraft(), 'Lucas'), 'Mehdi');
    d = togglePlayerTeam(d, d.players[0].key);
    expect(d.players.map((p) => p.team)).toEqual(['B', 'B']);
    d = shufflePlayers(d);
    expect(d.players.map((p) => p.team).sort()).toEqual(['A', 'B']);
  });
});
