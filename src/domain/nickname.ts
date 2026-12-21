import { t } from '@/i18n/i18n';

export const NICKNAME_MAX_LENGTH = 20;

/** Nettoie la saisie : espaces superflus retirés. */
export function cleanNickname(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/**
 * Clé de comparaison : insensible à la casse, aux accents et aux espaces.
 * « Kylian », « kylian » et « Kÿlian » désignent le même joueur.
 */
export function nicknameKey(raw: string): string {
  return cleanNickname(raw).normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('fr-FR');
}

export type NicknameError = 'empty' | 'too_long' | 'duplicate';

export type NicknameValidation =
  { ok: true; value: string; key: string } | { ok: false; error: NicknameError };

/**
 * @param existing surnoms déjà présents dans la liste
 * @param ignoreIndex index du surnom en cours de modification (ignoré pour les doublons)
 */
export function validateNickname(
  raw: string,
  existing: readonly string[],
  ignoreIndex?: number,
): NicknameValidation {
  const value = cleanNickname(raw);
  if (value.length === 0) return { ok: false, error: 'empty' };
  if (value.length > NICKNAME_MAX_LENGTH) return { ok: false, error: 'too_long' };
  const key = nicknameKey(value);
  const duplicate = existing.some((name, i) => i !== ignoreIndex && nicknameKey(name) === key);
  if (duplicate) return { ok: false, error: 'duplicate' };
  return { ok: true, value, key };
}

export function nicknameErrorMessage(error: NicknameError, raw: string): string {
  switch (error) {
    case 'empty':
      return t('Saisis un surnom.');
    case 'too_long':
      return t('{n} caractères maximum.', { n: NICKNAME_MAX_LENGTH });
    case 'duplicate':
      return t('« {name} » est déjà dans la liste.', { name: cleanNickname(raw) });
  }
}
