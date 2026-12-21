import { Pressable, Text, View } from 'react-native';

import { formatMinute } from '@/domain/minute';
import type { TimelineRow } from '@/domain/stats';
import { t } from '@/i18n/i18n';
import { radius, spacing, touch } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';

interface Props {
  /** Dernier but saisi, ou null. */
  last: TimelineRow | null;
  /** But qui vient d'être annulé, que l'on peut rétablir. */
  undone: TimelineRow | null;
  /** Faux si le buteur n'a pas de coéquipier, ou pour un but contre son camp. */
  canAssist: boolean;
  onAssist: () => void;
  onUndo: () => void;
  onRestore: () => void;
  onDismiss: () => void;
}

/**
 * Juste au-dessus du bouton BUT : ajouter une passe au dernier but, ou l'annuler d'un appui.
 * L'annulation ne demande pas de confirmation parce qu'elle peut être rétablie.
 */
export function LastGoalBar({ last, undone, canAssist, onAssist, onUndo, onRestore, onDismiss }: Props) {
  const styles = useStyles();
  if (undone) {
    return (
      <View style={styles.bar} testID="undone-goal">
        <Text style={styles.text} numberOfLines={1}>
          {t('But de {name} annulé', { name: undone.nickname })}
        </Text>
        <BarButton label={t('Rétablir')} onPress={onRestore} testID="restore-goal" />
        {/* À la place du bouton « Annuler » : un double appui ne rétablit pas le but par erreur. */}
        <BarButton label="OK" onPress={onDismiss} testID="dismiss-undone" />
      </View>
    );
  }
  if (!last) return null;
  return (
    <View style={styles.bar} testID="last-goal">
      <Text style={styles.text} numberOfLines={1}>
        <Text style={styles.minute}>{formatMinute(last.minute)} </Text>
        {last.nickname}
        {last.ownGoal ? ` ${t('(csc)')}` : ''}
      </Text>
      {canAssist ? (
        <BarButton
          label={last.assist ? `👟 ${last.assist}` : t('+ Passe')}
          accessibilityLabel={
            last.assist
              ? t('Passe de {name}. Modifier', { name: last.assist })
              : t('Ajouter une passe décisive')
          }
          onPress={onAssist}
          testID="add-assist"
        />
      ) : null}
      <BarButton
        label={t('Annuler')}
        accessibilityLabel={t('Annuler le dernier but')}
        onPress={onUndo}
        danger
        testID="undo-goal"
      />
    </View>
  );
}

function BarButton({
  label,
  accessibilityLabel,
  onPress,
  danger,
  testID,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  danger?: boolean;
  testID: string;
}) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={[styles.buttonText, danger && styles.danger]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = createThemedStyles((colors) => ({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  text: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '700' },
  minute: { color: colors.accentText, fontWeight: '800' },
  button: {
    minHeight: touch.min,
    minWidth: 84,
    maxWidth: 150,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  pressed: { backgroundColor: colors.border },
  buttonText: { color: colors.text, fontSize: 15, fontWeight: '800' },
  danger: { color: colors.danger },
}));
