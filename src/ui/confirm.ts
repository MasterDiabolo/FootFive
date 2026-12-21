import { Alert } from 'react-native';
import { t } from '@/i18n/i18n';

/** Boîte de confirmation native (Android et iOS). */
export function confirm(options: {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  Alert.alert(options.title, options.message, [
    { text: options.cancelLabel ?? t('Annuler'), style: 'cancel' },
    {
      text: options.confirmLabel,
      style: options.destructive ? 'destructive' : 'default',
      onPress: options.onConfirm,
    },
  ]);
}

export function showError(error: unknown) {
  const message = error instanceof Error ? error.message : t('Une erreur est survenue.');
  Alert.alert(t('Oups'), message);
}
