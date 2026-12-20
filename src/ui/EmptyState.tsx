import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Text, View } from 'react-native';

import { spacing } from './theme';
import { createThemedStyles, useTheme } from './ThemeContext';

export function EmptyState({
  icon,
  title,
  message,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  message?: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.box}>
      <Ionicons name={icon} size={44} color={colors.textFaint} />
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  box: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  message: { color: colors.textMuted, fontSize: 14, textAlign: 'center', maxWidth: 280 },
}));
