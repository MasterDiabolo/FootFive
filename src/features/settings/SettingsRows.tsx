import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';

import { radius, spacing, touch } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';
import { t } from '@/i18n/i18n';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Carte qui regroupe des lignes de réglage, séparées par un filet. */
export function SettingsGroup({ children, radio = false }: { children: ReactNode; radio?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.group} accessibilityRole={radio ? 'radiogroup' : undefined}>
      {children}
    </View>
  );
}

interface RowBase {
  label: string;
  description?: string;
  icon: IconName;
  first?: boolean;
  testID?: string;
}

/** Choix exclusif parmi plusieurs (comme un bouton radio). */
export function RadioRow({
  label,
  description,
  icon,
  first,
  testID,
  selected,
  onPress,
}: RowBase & { selected: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={label}
      accessibilityHint={description}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
        !first && styles.separator,
        pressed && { backgroundColor: colors.surfaceRaised },
      ]}
    >
      <View style={[styles.icon, selected && styles.iconSelected]}>
        <Ionicons name={icon} size={22} color={selected ? colors.onPrimary : colors.textMuted} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      <Ionicons
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        size={26}
        color={selected ? colors.primaryText : colors.textFaint}
      />
    </Pressable>
  );
}

/** Réglage activé / désactivé. Toute la ligne est touchable, pas seulement l'interrupteur. */
export function SwitchRow({
  label,
  description,
  icon,
  first,
  testID,
  value,
  onChange,
}: RowBase & { value: boolean; onChange: (value: boolean) => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      accessibilityHint={description}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
        !first && styles.separator,
        pressed && { backgroundColor: colors.surfaceRaised },
      ]}
    >
      <View style={[styles.icon, value && styles.iconSelected]}>
        <Ionicons name={icon} size={22} color={value ? colors.onPrimary : colors.textMuted} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor="#FFFFFF"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      />
    </Pressable>
  );
}

/** Ligne qui lance une action (ex. « Enregistrer une sauvegarde »). */
export function ActionRow({
  label,
  description,
  icon,
  first,
  testID,
  disabled = false,
  onPress,
}: RowBase & { disabled?: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
      accessibilityHint={description}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
        !first && styles.separator,
        pressed && { backgroundColor: colors.surfaceRaised },
        disabled && { opacity: 0.5 },
      ]}
    >
      <View style={styles.icon}>
        <Ionicons name={icon} size={22} color={colors.primaryText} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={22} color={colors.textFaint} />
    </Pressable>
  );
}

/** Ligne d'information avec, si besoin, une action à droite (ex. « Autoriser »). */
export function StatusRow({
  label,
  description,
  icon,
  first,
  testID,
  ok,
  actionLabel,
  onAction,
}: RowBase & { ok: boolean; actionLabel?: string; onAction?: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={[styles.row, !first && styles.separator]} testID={testID}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={22} color={ok ? colors.primaryText : colors.warning} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      {ok ? (
        <Ionicons
          name="checkmark-circle"
          size={26}
          color={colors.primaryText}
          accessibilityLabel={t('Autorisé')}
        />
      ) : actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={`${actionLabel}${t(' : ')}${label}`}
          testID={testID ? `${testID}-action` : undefined}
          style={({ pressed }) => [styles.action, pressed && { backgroundColor: colors.primaryPressed }]}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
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
  row: {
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
  action: {
    minHeight: touch.min,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  actionText: { color: colors.onPrimary, fontSize: 14, fontWeight: '800' },
}));
