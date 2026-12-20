import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';
import { createThemedStyles, useTheme } from './ThemeContext';

interface Props {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

/** Gros bouton rond + / − pour régler une valeur. */
export function IconStepButton({ icon, label, onPress, disabled, testID }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.btn, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Ionicons name={icon} size={40} color={colors.onPrimary} />
    </Pressable>
  );
}

const useStyles = createThemedStyles((colors) => ({
  btn: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.primaryPressed, transform: [{ scale: 0.96 }] },
  disabled: { opacity: 0.25 },
}));
