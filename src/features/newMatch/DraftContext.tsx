import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import { emptyDraft, type Draft } from './draft';

interface DraftContextValue {
  draft: Draft;
  setDraft: (updater: (draft: Draft) => Draft) => void;
  resetDraft: () => void;
}

const Ctx = createContext<DraftContextValue | null>(null);

/** Brouillon du match en préparation (joueurs, équipes, durée), conservé entre les écrans 2 et 3. */
export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraftState] = useState<Draft>(emptyDraft);
  const value = useMemo<DraftContextValue>(
    () => ({
      draft,
      setDraft: (updater) => setDraftState((d) => updater(d)),
      resetDraft: () => setDraftState(emptyDraft()),
    }),
    [draft],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDraft(): DraftContextValue {
  const value = useContext(Ctx);
  if (!value) throw new Error('useDraft doit être utilisé dans un DraftProvider');
  return value;
}
