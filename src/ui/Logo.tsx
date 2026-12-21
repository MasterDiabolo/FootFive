import { Text, View } from 'react-native';
import { createThemedStyles } from './ThemeContext';
import { t } from '@/i18n/i18n';

/** Logo de l'application : un ballon dans un terrain stylisé, et le nom FIVE. */
export function Logo() {
  const styles = useStyles();
  return (
    <View style={styles.wrap} accessible accessibilityLabel="Five">
      <View style={styles.pitch}>
        <View style={styles.midline} />
        <View style={styles.circle}>
          <Text style={styles.ball}>⚽</Text>
        </View>
      </View>
      <Text style={styles.word}>FIVE</Text>
      <Text style={styles.tagline}>{t('Le chrono et les buts de ton five')}</Text>
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  wrap: { alignItems: 'center', gap: 10 },
  pitch: {
    width: 120,
    height: 84,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: colors.primary,
    backgroundColor: colors.pitch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  midline: { position: 'absolute', width: 3, top: 0, bottom: 0, backgroundColor: colors.primary },
  circle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 3,
    borderColor: colors.primary,
    backgroundColor: colors.pitch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ball: { fontSize: 26 },
  word: { color: colors.text, fontSize: 44, fontWeight: '900', letterSpacing: 10, marginTop: 4 },
  tagline: { color: colors.textMuted, fontSize: 14 },
}));
