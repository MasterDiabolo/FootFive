import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { ScreenPreferences } from '@/domain/screen';
import type { SoundPreferences } from '@/domain/sounds';
import { getActiveMatch, getMatchDetails } from '@/data/matchRepository';
import {
  getScreenPreferences,
  getSoundPreferences,
  setScreenPreferences,
  setSoundPreferences,
} from '@/data/settingsRepository';
import { syncMatchEndAlert } from '@/features/feedback/matchEndAlert';
import { useDb } from '@/hooks/DbContext';

interface PreferencesValue {
  sounds: SoundPreferences;
  updateSounds: (changes: Partial<SoundPreferences>) => void;
  screen: ScreenPreferences;
  updateScreen: (changes: Partial<ScreenPreferences>) => void;
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

/** Réglages de l'application (hors thème), lus une fois dans la base puis gardés à jour. */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const [sounds, setSounds] = useState<SoundPreferences>(() => getSoundPreferences(db));
  const [screen, setScreen] = useState<ScreenPreferences>(() => getScreenPreferences(db));

  const updateSounds = useCallback(
    (changes: Partial<SoundPreferences>) => {
      setSoundPreferences(db, changes);
      setSounds((current) => ({ ...current, ...changes }));
    },
    [db],
  );

  const updateScreen = useCallback(
    (changes: Partial<ScreenPreferences>) => {
      setScreenPreferences(db, changes);
      setScreen((current) => ({ ...current, ...changes }));
    },
    [db],
  );

  // Au lancement et à chaque changement de réglage : l'alerte de fin du match en cours
  // (s'il y en a un) est reprogrammée avec les bons réglages, ou retirée.
  const { endWhistle, vibrations } = sounds;
  useEffect(() => {
    const active = getActiveMatch(db);
    syncMatchEndAlert(active ? getMatchDetails(db, active.id) : undefined, { endWhistle, vibrations });
  }, [db, endWhistle, vibrations]);

  const value = useMemo(
    () => ({ sounds, updateSounds, screen, updateScreen }),
    [sounds, updateSounds, screen, updateScreen],
  );
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesValue {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error('usePreferences doit être utilisé dans un PreferencesProvider');
  return value;
}
