import { useColorScheme } from 'react-native';

import { themes, type Theme } from '@/lib/theme';

import { useSettings } from './useSettings';

/**
 * Thème courant : celui choisi dans les réglages, ou celui de l'appareil
 * (`system`, sombre par défaut si l'appareil ne précise rien).
 */
export function useTheme(): Theme {
  const { themePreference } = useSettings();
  const system = useColorScheme();
  const scheme = themePreference === 'system' ? system : themePreference;
  return scheme === 'light' ? themes.light : themes.dark;
}
