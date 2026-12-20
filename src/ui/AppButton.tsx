import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, spacing, touch, type Palette } from './theme';
import { createThemedStyles, useTheme } from './ThemeContext';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: 'md' | 'lg';
  icon?: ComponentProps<typeof Ionicons>['name'];
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityHint?: string;
}

function variantColors(
  colors: Palette,
  variant: Variant,
): { bg: string; pressed: string; fg: string; border?: string } {
  switch (variant) {
    case 'primary':
      return { bg: colors.primary, pressed: colors.primaryPressed, fg: colors.onPrimary };
    case 'secondary':
      return { bg: colors.surfaceRaised, pressed: colors.border, fg: colors.text, border: colors.border };
    case 'danger':
      return {
        bg: colors.dangerSurface,
        pressed: colors.dangerPressed,
        fg: colors.danger,
        border: colors.dangerBorder,
      };
    case 'ghost':
      return { bg: 'transparent', pressed: colors.surface, fg: colors.textMuted };
  }
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  style,
  testID,
  accessibilityHint,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const p = variantColors(colors, variant);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        size === 'lg' ? styles.lg : styles.md,
        { backgroundColor: pressed ? p.pressed : p.bg, borderColor: p.border ?? 'transparent' },
        disabled && styles.disabled,
        style,
      ]}
    >
      <View style={styles.row}>
        {icon ? <Ionicons name={icon} size={size === 'lg' ? 24 : 20} color={p.fg} /> : null}
        <Text style={[styles.label, size === 'lg' && styles.labelLg, { color: p.fg }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const useStyles = createThemedStyles((colors) => ({
  base: {
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  md: { minHeight: touch.min },
  lg: { minHeight: touch.large + 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
  labelLg: { fontSize: 18, fontWeight: '800', letterSpacing: 1 },
  disabled: { opacity: 0.35 },
}));
