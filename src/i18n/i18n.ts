import { en } from './en';

/**
 * Traductions. Le français est la langue de référence : chaque texte est écrit en français dans le
 * code, `t('Nouveau match')`, et `en.ts` donne sa version anglaise. Un texte sans traduction reste
 * en français (un test vérifie qu'il n'en manque aucune).
 *
 * La langue est un réglage global ; quand elle change, l'application redessine tous ses écrans
 * (voir `LanguageProvider`), si bien que `t` peut être appelé partout, y compris hors des composants.
 */

export type Language = 'fr' | 'en';
export const LANGUAGES: readonly Language[] = ['fr', 'en'];

export const parseLanguage = (value: string | null | undefined): Language => (value === 'en' ? 'en' : 'fr');

let current: Language = 'fr';

export const getLanguage = (): Language => current;
export function setLanguage(language: Language): void {
  current = language;
}

/** Locale pour les dates et les nombres. */
export const locale = (): string => (current === 'en' ? 'en-GB' : 'fr-FR');

export type Params = Record<string, string | number>;

const fill = (text: string, params?: Params) =>
  params
    ? text.replace(/\{(\w+)\}/g, (match, key: string) => (key in params ? String(params[key]) : match))
    : text;

/** Texte dans la langue choisie. Les `{nom}` sont remplacés par `params.nom`. */
export function t(french: string, params?: Params): string {
  return fill(current === 'en' ? (en[french] ?? french) : french, params);
}

/**
 * Singulier ou pluriel selon `n`, puis traduction. `{n}` vaut `n`.
 * Français : 0 et 1 au singulier (« 0 but », « 1 but », « 2 buts ») ; anglais : 1 seul (« 0 goals »).
 */
export function tp(n: number, one: string, other: string, params?: Params): string {
  const plural = current === 'en' ? n !== 1 : n > 1;
  return t(plural ? other : one, { n, ...params });
}

/** Marque un texte à traduire plus tard, là où il est affiché : `t(option.label)`. */
export const msg = <T extends string>(french: T): T => french;
