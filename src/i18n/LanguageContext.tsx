import { createContext, Fragment, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { getLanguagePreference, setLanguagePreference } from '@/data/settingsRepository';
import { useDb } from '@/hooks/DbContext';

import { setLanguage, type Language } from './i18n';

interface LanguageValue {
  language: Language;
  changeLanguage: (language: Language) => void;
}

const LanguageContext = createContext<LanguageValue | null>(null);

/**
 * Langue de l'application. Changer de langue recrée tous les écrans (`key`) : chaque texte est
 * ainsi recalculé, même ceux que React garde en mémoire.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const [language, setCurrent] = useState<Language>(() => {
    const saved = getLanguagePreference(db);
    setLanguage(saved);
    return saved;
  });
  const changeLanguage = useCallback(
    (next: Language) => {
      setLanguagePreference(db, next);
      setLanguage(next);
      setCurrent(next);
    },
    [db],
  );
  const value = useMemo(() => ({ language, changeLanguage }), [language, changeLanguage]);
  return (
    <LanguageContext.Provider value={value}>
      <Fragment key={language}>{children}</Fragment>
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageValue {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage doit être utilisé dans un LanguageProvider');
  return value;
}
