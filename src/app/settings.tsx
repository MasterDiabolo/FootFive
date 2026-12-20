import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { ThemePreference } from '@/domain/appearance';
import { Screen } from '@/ui/Screen';
import { Muted, SectionTitle } from '@/ui/Text';
import { radius, spacing, touch } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';

const OPTIONS: {
  value: ThemePreference;
  label: string;
  description: string;
  icon: ComponentProps<typeof Ionicons>['name'];
}[] = [
  {
    value: 'dark',
    label: 'Sombre',
    description: 'Fond noir, idéal le soir et sous les projecteurs.',
    icon: 'moon',
  },
  { value: 'light', label: 'Clair', description: 'Fond clair, plus lisible en plein soleil.', icon: 'sunny' },
  {
    value: 'system',
    label: 'Automatique',
    description: 'Suit le réglage clair / sombre du téléphone.',
    icon: 'phone-portrait-outline',
  },
];

export default function SettingsScreen() {
  const styles = useStyles();
  const { colors, preference, setPreference } = useTheme();

  return (
    <Screen>
      <SectionTitle>Apparence</SectionTitle>
      <View style={styles.group} accessibilityRole="radiogroup">
        {OPTIONS.map((option, i) => {
          const selected = option.value === preference;
          return (
            <Pressable
              key={option.value}
              onPress={() => setPreference(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected, checked: selected }}
              accessibilityLabel={option.label}
              accessibilityHint={option.description}
              testID={`theme-${option.value}`}
              style={({ pressed }) => [
                styles.option,
                i > 0 && styles.separator,
                pressed && { backgroundColor: colors.surfaceRaised },
              ]}
            >
              <View style={[styles.icon, selected && styles.iconSelected]}>
                <Ionicons
                  name={option.icon}
                  size={22}
                  color={selected ? colors.onPrimary : colors.textMuted}
                />
              </View>
              <View style={styles.texts}>
                <Text style={styles.label}>{option.label}</Text>
                <Text style={styles.description}>{option.description}</Text>
              </View>
              <Ionicons
                name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                size={26}
                color={selected ? colors.primaryText : colors.textFaint}
              />
            </Pressable>
          );
        })}
      </View>
      <Muted>Le mode sombre est utilisé par défaut. Ton choix est conservé sur ce téléphone.</Muted>
    </Screen>
  );
}

const useStyles = createThemedStyles((colors) => ({
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touch.large + 12,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  separator: { borderTopWidth: 1, borderTopColor: colors.border },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  iconSelected: { backgroundColor: colors.primary },
  texts: { flex: 1, gap: 2 },
  label: { color: colors.text, fontSize: 17, fontWeight: '700' },
  description: { color: colors.textMuted, fontSize: 13 },
}));
