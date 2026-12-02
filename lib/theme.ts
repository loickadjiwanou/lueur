import { Platform } from 'react-native';

export type ColorSchemeName = 'light' | 'dark';

export interface Palette {
  /** Fond derrière l'écran principal (visible quand la sidebar est ouverte). */
  backdrop: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentEnd: string;
  onAccent: string;
  danger: string;
  dangerSoft: string;
  overlay: string;
  codeBackground: string;
  codeHeader: string;
  shadow: string;
  /** Couleur de repli (Android) quand le flou n'est pas disponible. */
  glass: string;
}

export interface SyntaxPalette {
  plain: string;
  comment: string;
  keyword: string;
  string: string;
  number: string;
  function: string;
  className: string;
  builtin: string;
  property: string;
  operator: string;
  punctuation: string;
  tag: string;
  attr: string;
  regex: string;
}

export interface Theme {
  scheme: ColorSchemeName;
  dark: boolean;
  colors: Palette;
  syntax: SyntaxPalette;
}

const ACCENT = '#D97757';
const ACCENT_END = '#E8A87C';

const darkColors: Palette = {
  backdrop: '#080706',
  background: '#0F0E0C',
  surface: '#1A1916',
  surfaceElevated: '#24221E',
  border: 'rgba(245, 241, 234, 0.08)',
  text: '#F5F1EA',
  textSecondary: '#A39E93',
  textTertiary: '#6E6A62',
  accent: ACCENT,
  accentEnd: ACCENT_END,
  onAccent: '#FFF8F2',
  danger: '#E5675A',
  dangerSoft: 'rgba(229, 103, 90, 0.12)',
  overlay: 'rgba(0, 0, 0, 0.45)',
  codeBackground: '#141310',
  codeHeader: '#1E1C19',
  shadow: '#000000',
  glass: 'rgba(26, 25, 22, 0.95)',
};

const lightColors: Palette = {
  backdrop: '#ECE6DC',
  background: '#FAF8F4',
  surface: '#FFFFFF',
  surfaceElevated: '#F3EFE8',
  border: 'rgba(31, 29, 26, 0.08)',
  text: '#1F1D1A',
  textSecondary: '#6F695F',
  textTertiary: '#A39E93',
  accent: ACCENT,
  accentEnd: ACCENT_END,
  onAccent: '#FFFFFF',
  danger: '#C8473A',
  dangerSoft: 'rgba(200, 71, 58, 0.1)',
  overlay: 'rgba(31, 29, 26, 0.25)',
  codeBackground: '#F6F2EB',
  codeHeader: '#EEE8DE',
  shadow: '#5B4A36',
  glass: 'rgba(255, 255, 255, 0.95)',
};

const darkSyntax: SyntaxPalette = {
  plain: '#E9E3D9',
  comment: '#7A746A',
  keyword: '#E5865F',
  string: '#B5C98A',
  number: '#E8B86C',
  function: '#8DB5D9',
  className: '#E8C57C',
  builtin: '#C49BD6',
  property: '#9CC5C1',
  operator: '#C9C2B6',
  punctuation: '#8F897F',
  tag: '#E5865F',
  attr: '#E8B86C',
  regex: '#D9A0A0',
};

const lightSyntax: SyntaxPalette = {
  plain: '#2A2724',
  comment: '#9A9387',
  keyword: '#B8532F',
  string: '#5A7A2E',
  number: '#A86A12',
  function: '#2F6A9A',
  className: '#9A6A10',
  builtin: '#7D4A9A',
  property: '#2E7A74',
  operator: '#5A554D',
  punctuation: '#7A746A',
  tag: '#B8532F',
  attr: '#A86A12',
  regex: '#A04848',
};

export const themes: Record<ColorSchemeName, Theme> = {
  dark: { scheme: 'dark', dark: true, colors: darkColors, syntax: darkSyntax },
  light: { scheme: 'light', dark: false, colors: lightColors, syntax: lightSyntax },
};

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  mono: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

/** Ressort partagé par toute l'app : réactif sans rebond excessif. */
export const springs = {
  snappy: { damping: 20, stiffness: 260, mass: 0.8 },
  gentle: { damping: 18, stiffness: 160, mass: 1 },
  drawer: { damping: 24, stiffness: 230, mass: 0.9, overshootClamping: false },
} as const;

export const isIOS = Platform.OS === 'ios';
