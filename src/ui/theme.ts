import type { TeamSide } from '@/domain/types';

export type ColorScheme = 'dark' | 'light';

export interface Palette {
  scheme: ColorScheme;
  background: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  /** Fond des boutons principaux (vert gazon). */
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  /** Vert utilisé comme couleur de texte ou d'icône sur le fond de l'écran. */
  primaryText: string;
  /** Fond du bouton BUT (vert fluo). */
  accent: string;
  accentPressed: string;
  accentBorder: string;
  onAccent: string;
  /** Couleur d'accent utilisée comme texte (minutes, leader). */
  accentText: string;
  danger: string;
  dangerSurface: string;
  dangerPressed: string;
  dangerBorder: string;
  warning: string;
  teams: Record<TeamSide, string>;
  /** Fond teinté du tableau de score de chaque équipe. */
  teamSurface: Record<TeamSide, string>;
  /** Pelouse du logo. */
  pitch: string;
  /** Voile derrière les fenêtres modales. */
  backdrop: string;
}

const dark: Palette = {
  scheme: 'dark',
  background: '#0A0D0B',
  surface: '#141A16',
  surfaceRaised: '#1C241F',
  border: '#2A342D',
  text: '#FFFFFF',
  textMuted: '#9AA79F',
  textFaint: '#66736B',
  primary: '#22C55E',
  primaryPressed: '#16A34A',
  onPrimary: '#04140A',
  primaryText: '#22C55E',
  accent: '#C8FF2E',
  accentPressed: '#A9DB1A',
  accentBorder: '#C8FF2E',
  onAccent: '#0A1400',
  accentText: '#C8FF2E',
  danger: '#F05252',
  dangerSurface: '#2A1414',
  dangerPressed: '#3A1A1A',
  dangerBorder: '#4A2222',
  warning: '#FBBF24',
  teams: { A: '#38BDF8', B: '#FB923C' },
  teamSurface: { A: '#0B1F2A', B: '#2A190D' },
  pitch: '#0F2A18',
  backdrop: 'rgba(0,0,0,0.6)',
};

const light: Palette = {
  scheme: 'light',
  background: '#F3F6F4',
  surface: '#FFFFFF',
  surfaceRaised: '#E7EDE9',
  border: '#D0DAD3',
  text: '#0B140E',
  textMuted: '#4B5950',
  textFaint: '#6B7A71',
  primary: '#22C55E',
  primaryPressed: '#16A34A',
  onPrimary: '#04140A',
  primaryText: '#157A3A',
  accent: '#C8FF2E',
  accentPressed: '#B5EB1A',
  accentBorder: '#86B300',
  onAccent: '#0A1400',
  accentText: '#3F6212',
  danger: '#C62828',
  dangerSurface: '#FDECEC',
  dangerPressed: '#F9D6D6',
  dangerBorder: '#F2B8B8',
  warning: '#A14A07',
  teams: { A: '#0369A1', B: '#B13A0B' },
  teamSurface: { A: '#E3F1FA', B: '#FAEAE2' },
  pitch: '#DCFCE7',
  backdrop: 'rgba(0,0,0,0.4)',
};

export const palettes: Record<ColorScheme, Palette> = { dark, light };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { sm: 8, md: 14, lg: 20, pill: 999 };

/** Taille minimale des zones tactiles importantes (doigts, gants, sueur…). */
export const touch = { min: 48, large: 60 };

export const font = {
  tabular: { fontVariant: ['tabular-nums'] as 'tabular-nums'[] },
};
