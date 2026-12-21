import { msg } from '@/i18n/i18n';

import type { TeamSide } from './types';

/**
 * Mème affiché à chaque but : un dessin et deux légendes, choisis selon ce que le but change au
 * score. Les dessins (assets/memes/) sont originaux, voir scripts/generate_memes.py.
 */

/** Situation de l'équipe qui vient de marquer. */
export type MemeMoment = 'lead' | 'level' | 'behind' | 'own';

export type MemeImage = 'king' | 'goat' | 'cup' | 'fire' | 'cat' | 'rooster' | 'net' | 'snail' | 'oops';

export interface Meme {
  id: string;
  image: MemeImage;
  moments: readonly MemeMoment[];
  /** Légendes du haut et du bas ; {name} : le buteur, {team} : l'équipe qui marque. */
  top: string;
  bottom: string;
}

export const MEMES: readonly Meme[] = [
  // L'équipe qui marque mène.
  {
    id: 'king',
    image: 'king',
    moments: ['lead'],
    top: msg('À genoux'),
    bottom: msg('Le roi {name} est arrivé'),
  },
  {
    id: 'cup',
    image: 'cup',
    moments: ['lead'],
    top: msg('{team} soulève déjà la coupe'),
    bottom: msg('Le match n’est pas fini'),
  },
  {
    id: 'cat',
    image: 'cat',
    moments: ['lead'],
    top: msg('{name} après son but'),
    bottom: msg('Tranquille. Normal.'),
  },
  {
    id: 'rooster',
    image: 'rooster',
    moments: ['lead'],
    top: msg('Cocorico !'),
    bottom: msg('La victoire se lève tôt'),
  },
  {
    id: 'cat-speech',
    image: 'cat',
    moments: ['lead'],
    top: msg('Discours de victoire'),
    bottom: msg('Déjà écrit, déjà appris'),
  },
  {
    id: 'king-throne',
    image: 'king',
    moments: ['lead'],
    top: msg('{team} sur le trône'),
    bottom: msg('Prière de ne pas déranger'),
  },
  // Dans tous les cas, sauf contre son camp.
  {
    id: 'goat',
    image: 'goat',
    moments: ['lead', 'level', 'behind'],
    top: msg('On cherchait la chèvre'),
    bottom: msg('C’est {name}'),
  },
  {
    id: 'net',
    image: 'net',
    moments: ['lead', 'level', 'behind'],
    top: msg('Le filet demande une pause'),
    bottom: msg('{name} a dit non'),
  },
  {
    id: 'snail',
    image: 'snail',
    moments: ['lead', 'level', 'behind'],
    top: msg('Le gardien est bien parti'),
    bottom: msg('Il arrive demain'),
  },
  // Égalisation.
  {
    id: 'fire-level',
    image: 'fire',
    moments: ['level'],
    top: msg('Vous fêtiez déjà ?'),
    bottom: msg('{name} a éteint la musique'),
  },
  {
    id: 'cup-level',
    image: 'cup',
    moments: ['level'],
    top: msg('La coupe hésite'),
    bottom: msg('{team} revient à égalité'),
  },
  {
    id: 'rooster-level',
    image: 'rooster',
    moments: ['level'],
    top: msg('Réveil général'),
    bottom: msg('Tout est à refaire'),
  },
  // Encore derrière au score.
  {
    id: 'fire-behind',
    image: 'fire',
    moments: ['behind'],
    top: msg('La remontada commence'),
    bottom: msg('{name} a mis le feu'),
  },
  {
    id: 'cat-behind',
    image: 'cat',
    moments: ['behind'],
    top: msg('On perd ?'),
    bottom: msg('Non, on prépare la victoire'),
  },
  {
    id: 'cup-behind',
    image: 'cup',
    moments: ['behind'],
    top: msg('Gardez la coupe au chaud'),
    bottom: msg('{team} arrive'),
  },
  // But contre son camp.
  {
    id: 'oops-gift',
    image: 'oops',
    moments: ['own'],
    top: msg('{name}, le père Noël'),
    bottom: msg('Merci pour le cadeau'),
  },
  {
    id: 'oops-side',
    image: 'oops',
    moments: ['own'],
    top: msg('Belle frappe, {name}'),
    bottom: msg('L’autre but, la prochaine fois'),
  },
  {
    id: 'net-own',
    image: 'net',
    moments: ['own'],
    top: msg('Même le filet est gêné'),
    bottom: msg('{name}, on en reparle ?'),
  },
];

/** `score` : le score une fois le but compté ; `team` : l'équipe qui bénéficie du but. */
export function memeMoment(score: Record<TeamSide, number>, team: TeamSide, ownGoal: boolean): MemeMoment {
  if (ownGoal) return 'own';
  const diff = score[team] - score[team === 'A' ? 'B' : 'A'];
  return diff > 0 ? 'lead' : diff === 0 ? 'level' : 'behind';
}

/** Un mème au hasard pour ce moment, parmi les moins vus du match (`seen` : identifiants déjà montrés). */
export function pickMeme(
  moment: MemeMoment,
  seen: readonly string[],
  random: () => number = Math.random,
): Meme {
  const fitting = MEMES.filter((m) => m.moments.includes(moment));
  const count = (m: Meme) => seen.filter((id) => id === m.id).length;
  const fewest = Math.min(...fitting.map(count));
  const last = MEMES.find((m) => m.id === seen[seen.length - 1])?.image;
  const least = fitting.filter((m) => count(m) === fewest);
  // Jamais deux fois de suite le même dessin quand il y a le choix.
  const fresh = least.filter((m) => m.image !== last);
  const pool = fresh.length > 0 ? fresh : least;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}
