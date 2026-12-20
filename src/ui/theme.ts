import type { TeamSide } from '@/domain/types';

export const colors = {
  background: '#0A0D0B',
  surface: '#141A16',
  surfaceRaised: '#1C241F',
  border: '#2A342D',
  text: '#FFFFFF',
  textMuted: '#9AA79F',
  textFaint: '#66736B',
  primary: '#22C55E', // vert gazon
  primaryPressed: '#16A34A',
  onPrimary: '#04140A',
  accent: '#C8FF2E', // vert fluo : bouton BUT
  accentPressed: '#A9DB1A',
  onAccent: '#0A1400',
  danger: '#F05252',
  dangerSurface: '#2A1414',
  warning: '#FBBF24',
  teams: { A: '#38BDF8', B: '#FB923C' } as Record<TeamSide, string>,
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { sm: 8, md: 14, lg: 20, pill: 999 };

/** Taille minimale des zones tactiles importantes (doigts, gants, sueur…). */
export const touch = { min: 48, large: 60 };

export const font = {
  tabular: { fontVariant: ['tabular-nums'] as 'tabular-nums'[] },
};
