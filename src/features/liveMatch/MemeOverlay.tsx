import { useEffect, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import type { Meme, MemeImage } from '@/domain/memes';
import { t } from '@/i18n/i18n';
import { radius, spacing } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';

const IMAGES: Record<MemeImage, ImageSourcePropType> = {
  king: require('../../../assets/memes/king.png'),
  goat: require('../../../assets/memes/goat.png'),
  cup: require('../../../assets/memes/cup.png'),
  fire: require('../../../assets/memes/fire.png'),
  cat: require('../../../assets/memes/cat.png'),
  rooster: require('../../../assets/memes/rooster.png'),
  net: require('../../../assets/memes/net.png'),
  snail: require('../../../assets/memes/snail.png'),
  oops: require('../../../assets/memes/oops.png'),
};

/** Durée d'affichage : le temps de rire, sans attendre pour la suite. */
export const MEME_DURATION_MS = 4500;

export interface ShownMeme {
  /** Change à chaque but : relance l'animation et le minuteur. */
  key: string;
  meme: Meme;
  name: string;
  team: string;
}

/**
 * Mème du but, posé sur les listes seulement : le chrono, le score et le bouton BUT restent
 * visibles et utilisables. Disparaît tout seul, ou d'un appui.
 */
export function MemeOverlay({ shown, onClose }: { shown: ShownMeme; onClose: () => void }) {
  const styles = useStyles();
  const [pop] = useState(() => new Animated.Value(0));
  const { meme, name, team } = shown;
  const top = t(meme.top, { name, team });
  const bottom = t(meme.bottom, { name, team });

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }).start();
  }, [pop]);

  useEffect(() => {
    const timer = setTimeout(onClose, MEME_DURATION_MS);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <Pressable
      style={styles.backdrop}
      onPress={onClose}
      accessibilityRole="button"
      accessibilityLabel={`${top}. ${bottom}`}
      accessibilityHint={t('Fermer le mème')}
      testID="meme"
    >
      <Animated.View
        style={[
          styles.card,
          {
            opacity: pop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
            transform: [
              { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) },
              { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-14deg', '-2deg'] }) },
            ],
          },
        ]}
      >
        <Image source={IMAGES[meme.image]} style={styles.image} resizeMode="cover" />
        <View style={styles.captions}>
          <Caption text={top} />
          <Caption text={bottom} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

function Caption({ text }: { text: string }) {
  const styles = useStyles();
  return (
    <Text style={styles.caption} numberOfLines={2} adjustsFontSizeToFit>
      {text.toLocaleUpperCase()}
    </Text>
  );
}

const useStyles = createThemedStyles((colors) => ({
  backdrop: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
    backgroundColor: colors.backdrop,
  },
  card: {
    height: '100%',
    maxHeight: 340,
    aspectRatio: 1,
    maxWidth: '100%',
    borderRadius: radius.lg,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    elevation: 12,
  },
  image: { width: '100%', height: '100%' },
  captions: { ...StyleSheet.absoluteFill, justifyContent: 'space-between' },
  // Blanc sur bandeau noir, quel que soit le thème : lisible sur tous les dessins.
  caption: {
    color: '#FFFFFF',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
}));
