import { useColorScheme } from 'react-native';
import { designTokens } from '../theme/designSystem';

export function useTheme() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  const colors = isDark ? designTokens.colors.dark : designTokens.colors.light;
  
  return {
    colors,
    radii: designTokens.radii,
    spacing: designTokens.spacing,
    elevation: designTokens.elevation,
    typography: designTokens.typography,
    fontFamily: designTokens.fontFamily,
    animations: designTokens.animations,
    isDark,
  };
}

export type Theme = ReturnType<typeof useTheme>;