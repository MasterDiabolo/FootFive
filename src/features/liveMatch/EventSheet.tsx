import { useState } from 'react';
import { Text } from 'react-native';

import { EVENT_ICON, EVENT_KINDS, EVENT_LABEL } from '@/domain/events';
import type { EventKind, MatchPlayer, TeamSide } from '@/domain/types';
import { t } from '@/i18n/i18n';
import { BottomSheet, SheetButton, SheetGrid } from '@/ui/BottomSheet';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';

interface Props {
  visible: boolean;
  /** Par ex. « 12' ». */
  minute: string;
  players: readonly MatchPlayer[];
  teamNames: Record<TeamSide, string>;
  onSelect: (playerId: string, kind: EventKind) => void;
  onCancel: () => void;
}

/** Faute ou carton en deux touches : quoi, puis qui. */
export function EventSheet({ visible, minute, onCancel, ...choice }: Props) {
  return (
    <BottomSheet
      visible={visible}
      title={t('Faute ou carton à la {minute}', { minute })}
      onClose={onCancel}
      testID="event-sheet"
    >
      <Choice {...choice} />
    </BottomSheet>
  );
}

function Choice({ players, teamNames, onSelect }: Omit<Props, 'visible' | 'minute' | 'onCancel'>) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [kind, setKind] = useState<EventKind | null>(null);
  if (kind === null) {
    return (
      <SheetGrid>
        {EVENT_KINDS.map((k) => (
          <SheetButton
            key={k}
            label={`${EVENT_ICON[k]} ${t(EVENT_LABEL[k])}`}
            onPress={() => setKind(k)}
            testID={`event-${k}`}
          />
        ))}
      </SheetGrid>
    );
  }
  return (
    <>
      <Text style={styles.question}>
        {EVENT_ICON[kind]} {t('{what} pour quel joueur ?', { what: t(EVENT_LABEL[kind]) })}
      </Text>
      {(['A', 'B'] as const).map((side) => (
        <SheetGrid key={side}>
          <Text style={[styles.team, { color: colors.teams[side] }]}>{teamNames[side]}</Text>
          {players
            .filter((p) => p.team === side)
            .map((p) => (
              <SheetButton
                key={p.playerId}
                label={p.nickname}
                color={colors.teams[side]}
                onPress={() => onSelect(p.playerId, kind)}
                testID={`event-player-${p.nickname}`}
              />
            ))}
        </SheetGrid>
      ))}
    </>
  );
}

const useStyles = createThemedStyles((colors) => ({
  question: { color: colors.text, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  team: { width: '100%', fontSize: 14, fontWeight: '800' },
}));
