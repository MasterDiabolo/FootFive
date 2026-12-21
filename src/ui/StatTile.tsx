import { Text, View } from 'react-native';

import { t } from '@/i18n/i18n';

import { font, radius, spacing } from './theme';
import { createThemedStyles } from './ThemeContext';

export function StatTile({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}${t(' : ')}${value}`}>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
  },
  value: { color: colors.text, fontSize: 24, fontWeight: '800', ...font.tabular },
  label: { color: colors.textMuted, fontSize: 13 },
}));
