import { cleanNickname, nicknameKey, validateNickname } from '@/domain/nickname';
import { checkTeams, cleanTeamName, shuffleTeams, teamForNewPlayer } from '@/domain/teams';

describe('surnoms', () => {
  it('nettoie les espaces', () => {
    expect(cleanNickname('  Kylian   M  ')).toBe('Kylian M');
  });

  it('compare sans tenir compte de la casse ni des accents', () => {
    expect(nicknameKey('Mehdi')).toBe(nicknameKey(' MÉHDI '));
  });

  it('refuse un surnom vide ou composé d’espaces', () => {
    expect(validateNickname('', [])).toEqual({ ok: false, error: 'empty' });
    expect(validateNickname('    ', [])).toEqual({ ok: false, error: 'empty' });
  });

  it('refuse les doublons', () => {
    expect(validateNickname('lucas', ['Kylian', 'Lucas'])).toEqual({ ok: false, error: 'duplicate' });
    expect(validateNickname('Lúcas ', ['Lucas'])).toEqual({ ok: false, error: 'duplicate' });
  });

  it('autorise à garder son propre surnom lors d’une modification', () => {
    expect(validateNickname('LUCAS', ['Kylian', 'Lucas'], 1)).toMatchObject({ ok: true, value: 'LUCAS' });
    expect(validateNickname('Kylian', ['Kylian', 'Lucas'], 1)).toEqual({ ok: false, error: 'duplicate' });
  });

  it('refuse les surnoms trop longs', () => {
    expect(validateNickname('x'.repeat(21), [])).toEqual({ ok: false, error: 'too_long' });
  });
});

describe('équipes', () => {
  it('place un nouveau joueur dans l’équipe la moins fournie', () => {
    expect(teamForNewPlayer([])).toBe('A');
    expect(teamForNewPlayer(['A'])).toBe('B');
    expect(teamForNewPlayer(['A', 'B'])).toBe('A');
    expect(teamForNewPlayer(['B', 'B', 'A'])).toBe('A');
  });

  it('mélange en deux équipes équilibrées', () => {
    for (let n = 2; n <= 11; n++) {
      const teams = shuffleTeams(n);
      const a = teams.filter((t) => t === 'A').length;
      expect(teams).toHaveLength(n);
      expect(Math.abs(a - (n - a))).toBeLessThanOrEqual(1);
    }
  });

  it('exige au moins un joueur par équipe', () => {
    expect(checkTeams(['A', 'A']).ok).toBe(false);
    expect(checkTeams(['A', 'B'])).toEqual({ ok: true, countA: 1, countB: 1 });
  });

  it('remplace un nom d’équipe vide par le nom par défaut', () => {
    expect(cleanTeamName('  ', 'B')).toBe('Équipe B');
    expect(cleanTeamName(' Les Verts ', 'A')).toBe('Les Verts');
  });
});
