import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { radius, touch } from './theme';
import { createThemedStyles, useTheme } from './ThemeContext';

interface Props {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  color?: string;
  testID?: string;
}

/** Bouton icône avec une zone tactile d'au moins 48 px et un libellé d'accessibilité. */
export function IconButton({ icon, label, onPress, color, testID }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.base, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={22} color={color ?? colors.textMuted} />
    </Pressable>
  );
}

const useStyles = createThemedStyles((colors) => ({
  base: {
    width: touch.min,
    height: touch.min,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.surfaceRaised },
}));
