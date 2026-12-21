import { getScreenPreferences, setScreenPreferences } from '@/data/settingsRepository';
import { DEFAULT_SCREEN_PREFERENCES, dimDelayLabel, dimDelayMs, parseDimDelay } from '@/domain/screen';

import { createTestDb } from '../helpers/testDb';

describe('réglages de l’écran pendant le match', () => {
  it('ont des valeurs par défaut : écran allumé, luminosité baissée après 1 min', () => {
    expect(DEFAULT_SCREEN_PREFERENCES).toEqual({ keepAwake: true, dimAfterSec: 60, memes: true });
    expect(parseDimDelay(undefined)).toBe(60);
    expect(parseDimDelay('')).toBe(60);
    expect(parseDimDelay('45')).toBe(60);
    expect(parseDimDelay('0')).toBe(0);
    expect(parseDimDelay('120')).toBe(120);
  });

  it('sont enregistrés en base', () => {
    const db = createTestDb();
    expect(getScreenPreferences(db)).toEqual({ keepAwake: true, dimAfterSec: 60, memes: true });
    setScreenPreferences(db, { dimAfterSec: 30 });
    setScreenPreferences(db, { keepAwake: false });
    expect(getScreenPreferences(db)).toEqual({ keepAwake: false, dimAfterSec: 30, memes: true });
    setScreenPreferences(db, { dimAfterSec: 0, keepAwake: true });
    expect(getScreenPreferences(db)).toEqual({ keepAwake: true, dimAfterSec: 0, memes: true });
  });

  it('donnent le délai de baisse de luminosité, ou aucun', () => {
    expect(dimDelayMs({ keepAwake: true, dimAfterSec: 30 }, false)).toBe(30_000);
    expect(dimDelayMs({ keepAwake: true, dimAfterSec: 120 }, false)).toBe(120_000);
    expect(dimDelayMs({ keepAwake: true, dimAfterSec: 0 }, false)).toBeNull();
    // écran laissé au système : il s'éteint de lui-même, pas de baisse par l'application
    expect(dimDelayMs({ keepAwake: false, dimAfterSec: 60 }, false)).toBeNull();
    expect(dimDelayMs({ keepAwake: true, dimAfterSec: 60 }, true)).toBeNull();
  });

  it('ont des libellés lisibles', () => {
    expect(dimDelayLabel(0)).toBe('Jamais');
    expect(dimDelayLabel(30)).toBe('Après 30 s sans toucher l’écran');
    expect(dimDelayLabel(120)).toBe('Après 2 min sans toucher l’écran');
  });
});
