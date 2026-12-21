import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/i18n/i18n';

import { radius, spacing, touch } from './theme';
import { createThemedStyles } from './ThemeContext';

interface Props {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Recréé à chaque ouverture : un choix en plusieurs étapes repart toujours du début. */
  children: ReactNode;
  testID?: string;
}

/** Fenêtre qui monte du bas de l'écran, avec un titre et un bouton Annuler. */
export function BottomSheet({ visible, title, onClose, children, testID }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {visible ? (
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('Fermer')} />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]} testID={testID}>
            <View style={styles.handle} />
            <Text style={styles.title}>{title}</Text>
            <ScrollView style={styles.list} contentContainerStyle={styles.content}>
              {children}
            </ScrollView>
            <Pressable onPress={onClose} accessibilityRole="button" style={styles.cancel}>
              <Text style={styles.cancelText}>{t('Annuler')}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </Modal>
  );
}

/** Grille de gros boutons (joueurs, types de carton…). */
export function SheetGrid({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.grid}>{children}</View>;
}

export function SheetButton({
  label,
  onPress,
  color,
  selected,
  testID,
}: {
  label: string;
  onPress: () => void;
  /** Couleur du bord (équipe du joueur). */
  color?: string;
  selected?: boolean;
  testID?: string;
}) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: selected === true }}
      accessibilityLabel={label}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        color ? { borderColor: color } : null,
        (pressed || selected) && styles.buttonActive,
      ]}
    >
      <Text
        style={[styles.buttonText, selected && styles.buttonTextActive]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = createThemedStyles((colors) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.backdrop },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.md,
    maxHeight: '88%',
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border },
  title: { color: colors.text, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  list: { flexGrow: 0 },
  content: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  button: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: touch.large,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  buttonActive: { backgroundColor: colors.primary },
  buttonText: { color: colors.text, fontSize: 18, fontWeight: '800' },
  buttonTextActive: { color: colors.onPrimary },
  cancel: { minHeight: touch.min, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: colors.textMuted, fontSize: 16, fontWeight: '700' },
}));
