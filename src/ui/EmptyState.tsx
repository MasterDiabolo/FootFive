import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from './theme';

export function EmptyState({
  icon,
  title,
  message,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  message?: string;
}) {
  return (
    <View style={styles.box}>
      <Ionicons name={icon} size={44} color={colors.textFaint} />
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  message: { color: colors.textMuted, fontSize: 14, textAlign: 'center', maxWidth: 280 },
});
