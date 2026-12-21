import type { TimelineRow } from '@/domain/stats';
import type { MatchPlayer } from '@/domain/types';
import { t } from '@/i18n/i18n';
import { BottomSheet, SheetButton, SheetGrid } from '@/ui/BottomSheet';

interface Props {
  /** But concerné ; null : fenêtre fermée. */
  row: TimelineRow | null;
  players: readonly MatchPlayer[];
  onSelect: (goalId: string, playerId: string | null) => void;
  onCancel: () => void;
}

/** Choix du passeur, une fois le but enregistré : les coéquipiers du buteur, ou aucun. */
export function AssistSheet({ row, players, onSelect, onCancel }: Props) {
  const goal = row?.goal;
  return (
    <BottomSheet
      visible={row !== null}
      title={row ? t('Passe pour le but de {name} ?', { name: row.nickname }) : ''}
      onClose={onCancel}
      testID="assist-sheet"
    >
      {goal ? (
        <SheetGrid>
          {players
            .filter((p) => p.team === goal.team && p.playerId !== goal.playerId)
            .map((p) => (
              <SheetButton
                key={p.playerId}
                label={p.nickname}
                selected={p.playerId === goal.assistPlayerId}
                onPress={() => onSelect(goal.id, p.playerId)}
                testID={`assist-player-${p.nickname}`}
              />
            ))}
          <SheetButton
            label={t('Pas de passe')}
            onPress={() => onSelect(goal.id, null)}
            testID="assist-none"
          />
        </SheetGrid>
      ) : null}
    </BottomSheet>
  );
}
