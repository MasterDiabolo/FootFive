import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { MEMES, memeMoment, pickMeme, type MemeMoment } from '@/domain/memes';

const MOMENTS: MemeMoment[] = ['lead', 'level', 'behind', 'own'];

test('moment du but : mène, égalise, reste derrière, ou contre son camp', () => {
  expect(memeMoment({ A: 1, B: 0 }, 'A', false)).toBe('lead');
  expect(memeMoment({ A: 1, B: 1 }, 'B', false)).toBe('level');
  expect(memeMoment({ A: 3, B: 1 }, 'B', false)).toBe('behind');
  expect(memeMoment({ A: 1, B: 0 }, 'A', true)).toBe('own');
});

test.each(MOMENTS)('%s : tous les mèmes passent avant une répétition, jamais le même deux fois', (moment) => {
  const fitting = MEMES.filter((m) => m.moments.includes(moment));
  for (const random of [() => 0, () => 0.5, () => 0.999]) {
    const seen: string[] = [];
    for (let i = 0; i < fitting.length * 3; i++) {
      const meme = pickMeme(moment, seen, random);
      expect(meme.moments).toContain(moment);
      expect(meme.id).not.toBe(seen.at(-1));
      seen.push(meme.id);
    }
    expect(new Set(seen.slice(0, fitting.length)).size).toBe(fitting.length);
  }
});

test('chaque mème a son dessin et un identifiant unique', () => {
  expect(new Set(MEMES.map((m) => m.id)).size).toBe(MEMES.length);
  for (const m of MEMES)
    expect(existsSync(join(__dirname, '../../assets/memes', `${m.image}.png`))).toBe(true);
});
