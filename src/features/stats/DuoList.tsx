import { StyleSheet, Text, View } from 'react-native';

import { formatPercent } from '@/domain/career';
import type { Duo } from '@/domain/duos';
import { t, tp } from '@/i18n/i18n';
import { Muted } from '@/ui/Text';
import { font, radius, spacing } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';

/** Duos classés par victoires ensemble. `focus` : sur la fiche d'un joueur, on ne montre que l'autre. */
export function DuoList({ duos, focus }: { duos: readonly Duo[]; focus?: string }) {
  const styles = useStyles();
  if (duos.length === 0) return <Muted>{t('Aucun duo : il faut deux joueurs dans la même équipe.')}</Muted>;
  return (
    <View style={styles.list} testID="duos">
      {duos.map((duo, i) => {
        const names = duo.players.filter((p) => p.id !== focus).map((p) => p.nickname);
        return (
          <View
            key={duo.players.map((p) => p.id).join('/')}
            style={[styles.row, i > 0 && styles.separator]}
            accessible
            testID={`duo-${names.join('-')}`}
          >
            <View style={styles.flex}>
              <Text style={styles.names} numberOfLines={1}>
                {names.join(' + ')}
              </Text>
              <Muted>
                {tp(duo.matches, '{n} match ensemble', '{n} matchs ensemble')} · {formatPercent(duo.winRate)}
              </Muted>
            </View>
            <Text style={styles.wins}>{tp(duo.wins, '{n} victoire', '{n} victoires')}</Text>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  flex: { flex: 1 },
  list: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  names: { color: colors.text, fontSize: 16, fontWeight: '800' },
  wins: { color: colors.primaryText, fontSize: 15, fontWeight: '800', ...font.tabular },
}));
