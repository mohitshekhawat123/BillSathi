import { createContext, useContext, useEffect } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import type { ThemePreference } from '../utils/model';

const light = {
  paper: '#F7F6F0',
  surface: '#FFFDF8',
  ink: '#172A23',
  soft: '#53655B',
  line: '#DCE3D8',
  green: '#215C49',
  primary: '#215C49',
  onPrimary: '#FFFDF8',
  forest: '#153D32',
  onForest: '#FFFDF8',
  forestTile: '#215C49',
  forestLine: '#447065',
  tint: '#E7F0E7',
  gold: '#E8BD70',
  goldTint: '#F6ECD5',
  inverseSoft: '#C6DED1',
  red: '#9D382D',
  redTint: '#F9E7DF',
  amber: '#825314',
};

const dark: typeof light = {
  paper: '#101813',
  surface: '#1B2720',
  ink: '#EFF5EF',
  soft: '#B5C6B9',
  line: '#3A5043',
  green: '#A7D9BD',
  primary: '#AFE0BF',
  onPrimary: '#152D21',
  forest: '#24483B',
  onForest: '#F3FBF5',
  forestTile: '#345B4A',
  forestLine: '#4C6D5E',
  tint: '#263C31',
  gold: '#F0C981',
  goldTint: '#3B2E1C',
  inverseSoft: '#CCE3D7',
  red: '#FFB2A7',
  redTint: '#3E2727',
  amber: '#F3C47C',
};

const themes = { light: { colors: light, isDark: false }, dark: { colors: dark, isDark: true } };
export const ThemeContext = createContext(themes.light);
export const useTheme = () => useContext(ThemeContext);
export const useColors = () => useTheme().colors;

export function useAppTheme(preference: ThemePreference) {
  const nativeScheme = useColorScheme();
  useEffect(() => {
    Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
  }, [preference]);
  const scheme = preference === 'system' ? nativeScheme : preference;
  return scheme === 'dark' ? themes.dark : themes.light;
}
