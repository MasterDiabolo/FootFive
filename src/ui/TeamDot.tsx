import { StyleSheet, View } from 'react-native';

import type { TeamSide } from '@/domain/types';

import { colors } from './theme';

export function TeamDot({ team, size = 10 }: { team: TeamSide; size?: number }) {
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

const styles = StyleSheet.create({ dot: {} });
