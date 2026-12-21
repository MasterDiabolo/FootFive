import { useState } from 'react';
import { Text, View } from 'react-native';

import { joinNames } from '@/domain/career';
import { matchMvps } from '@/domain/mvp';
import type { MatchDetails } from '@/domain/types';
import { t } from '@/i18n/i18n';
import { AppButton } from '@/ui/AppButton';
import { BottomSheet, SheetButton, SheetGrid } from '@/ui/BottomSheet';
import { Card } from '@/ui/Card';
import { Muted } from '@/ui/Text';
import { spacing } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';

interface Props {
  details: MatchDetails;
  /** null : revenir au calcul automatique. */
  onChoose: (playerId: string | null) => void;
}

/** Homme du match : calculé, ou choisi par les joueurs. */
export function MvpCard({ details, onChoose }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const mvps = matchMvps(details);
  const chosen = details.match.mvpPlayerId;
  const choose = (playerId: string | null) => {
    setOpen(false);
    onChoose(playerId);
  };
  return (
    <Card>
      <View style={styles.row}>
        <Text style={styles.star}>⭐</Text>
        <View style={styles.flex} testID="mvp">
          <Text style={styles.label}>{t('Homme du match')}</Text>
          <Text style={styles.name}>
            {mvps.length === 0 ? t('Personne pour l’instant') : joinNames(mvps.map((p) => p.nickname))}
          </Text>
          <Muted>
            {chosen ? t('Choisi par les joueurs') : t('Calculé avec les buts, passes et cartons')}
          </Muted>
        </View>
        <AppButton
          label={t('Choisir')}
          variant="secondary"
          onPress={() => setOpen(true)}
          testID="choose-mvp"
        />
      </View>
      <BottomSheet
        visible={open}
        title={t('Qui est l’homme du match ?')}
        onClose={() => setOpen(false)}
        testID="mvp-sheet"
      >
        <SheetGrid>
          {details.players.map((p) => (
            <SheetButton
              key={p.playerId}
              label={p.nickname}
              color={colors.teams[p.team]}
              selected={p.playerId === chosen}
              onPress={() => choose(p.playerId)}
              testID={`mvp-player-${p.nickname}`}
            />
          ))}
        </SheetGrid>
        <SheetButton label={t('Calcul automatique')} onPress={() => choose(null)} testID="mvp-auto" />
      </BottomSheet>
    </Card>
  );
}

const useStyles = createThemedStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  star: { fontSize: 30 },
  label: { color: colors.accentText, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  name: { color: colors.text, fontSize: 20, fontWeight: '900' },
}));
