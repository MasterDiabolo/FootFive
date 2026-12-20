import { View } from 'react-native';

import type { TeamSide } from '@/domain/types';
import { createThemedStyles, useTheme } from './ThemeContext';

export function TeamDot({ team, size = 10 }: { team: TeamSide; size?: number }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        styles.dot,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.teams[team] },
      ]}
    />
  );
}

const useStyles = createThemedStyles((colors) => ({ dot: {} }));
