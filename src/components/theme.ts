import { createContext, useContext, useEffect } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import type { status, ThemePreference } from '../utils/model';

const light = {
  paper: '#f6f5f0',
  surface: '#ffffff',
  canvas: '#ffffff',
  raised: '#ffffff',
  inset: '#f0eee7',
  ink: '#16211c',
  soft: '#525c57',
  line: '#e7e4db',
  accent: '#0e6b50',
  primary: '#0e6b50',
  onPrimary: '#ffffff',
  tint: '#e2f0e9',
  green: '#0b5a43',
  greenTint: '#e2f0e9',
  red: '#c8372d',
  redTint: '#fbe9e6',
  amber: '#9a5b00',
  goldTint: '#fff0d4',
  compose: '#0e6b50',
  toast: '#16211c',
  toastText: '#ffffff',
};

const dark: typeof light = {
  paper: '#000000',
  surface: '#1b1b1d',
  canvas: '#000000',
  raised: '#303033',
  inset: '#29292c',
  ink: '#ecf1ee',
  soft: '#b1b1b8',
  line: '#333336',
  accent: '#6fd3a8',
  primary: '#17805e',
  onPrimary: '#ffffff',
  tint: '#1b3a2f',
  green: '#8ee0bc',
  greenTint: '#1b3a2f',
  red: '#ff8f84',
  redTint: '#3d1f1c',
  amber: '#f2b65a',
  goldTint: '#3a2d14',
  compose: '#ff5852',
  toast: '#313134',
  toastText: '#ecf1ee',
};

const themes = { light: { colors: light, isDark: false }, dark: { colors: dark, isDark: true } };
export const ThemeContext = createContext(themes.light);
export const useTheme = () => useContext(ThemeContext);
export const useColors = () => useTheme().colors;

export function billStatusColors(colors: typeof light, state: ReturnType<typeof status>, daysUntilDue: number) {
  if (state === 'Paid') return [colors.green, colors.tint];
  if (state === 'Overdue') return [colors.red, colors.redTint];
  if (state === 'Due today' || (state === 'Due soon' && daysUntilDue < 4)) return [colors.amber, colors.goldTint];
  return [colors.soft, colors.inset];
}

export function useAppTheme(preference: ThemePreference) {
  const nativeScheme = useColorScheme();
  useEffect(() => {
    Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
  }, [preference]);
  const scheme = preference === 'system' ? nativeScheme : preference;
  return scheme === 'dark' ? themes.dark : themes.light;
}
