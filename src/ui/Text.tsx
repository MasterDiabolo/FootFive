import { Text, type TextProps } from 'react-native';
import { createThemedStyles } from './ThemeContext';

export function Title(props: TextProps) {
  const styles = useStyles();
  return <Text accessibilityRole="header" {...props} style={[styles.title, props.style]} />;
}

export function SectionTitle(props: TextProps) {
  const styles = useStyles();
  return <Text accessibilityRole="header" {...props} style={[styles.section, props.style]} />;
}

export function Body(props: TextProps) {
  const styles = useStyles();
  return <Text {...props} style={[styles.body, props.style]} />;
}

export function Muted(props: TextProps) {
  const styles = useStyles();
  return <Text {...props} style={[styles.muted, props.style]} />;
}

const useStyles = createThemedStyles((colors) => ({
  title: { color: colors.text, fontSize: 26, fontWeight: '800' },
  section: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  body: { color: colors.text, fontSize: 16 },
  muted: { color: colors.textMuted, fontSize: 14 },
}));
