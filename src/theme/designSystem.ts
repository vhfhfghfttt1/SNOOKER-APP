export const designTokens = {
  colors: {
    light: {
      primary: '#16A085',
      onPrimary: '#FFFFFF',
      surface: '#F7F9FB',
      onSurface: '#0E1726',
      surfaceAlt: '#FFFFFF',
      border: '#E6ECF2',
      success: '#22C55E',
      warning: '#F59E0B',
      error: '#EF4444',
      // Additional semantic colors
      textSecondary: '#64748B',
      textTertiary: '#94A3B8',
      backgroundSecondary: '#F1F5F9',
    },
    dark: {
      primary: '#16A085',
      onPrimary: '#FFFFFF',
      surface: '#1E293B',
      onSurface: '#F8FAFC',
      surfaceAlt: '#334155',
      border: '#475569',
      success: '#22C55E',
      warning: '#F59E0B',
      error: '#EF4444',
      // Additional semantic colors
      textSecondary: '#94A3B8',
      textTertiary: '#64748B',
      backgroundSecondary: '#0F172A',
    },
  },
  
  radii: {
    sm: 8,
    md: 12,
    lg: 20,
  },
  
  spacing: {
    xs: 6,
    sm: 10,
    md: 16,
    lg: 24,
    xl: 32,
  },
  
  elevation: {
    card: 8,
    modal: 24,
  },
  
  typography: {
    display: {
      fontSize: 28,
      fontWeight: '700' as const,
      lineHeight: 36,
    },
    h1: {
      fontSize: 22,
      fontWeight: '700' as const,
      lineHeight: 28,
    },
    h2: {
      fontSize: 18,
      fontWeight: '700' as const,
      lineHeight: 24,
    },
    body: {
      fontSize: 16,
      fontWeight: '500' as const,
      lineHeight: 22,
    },
    caption: {
      fontSize: 12,
      fontWeight: '500' as const,
      lineHeight: 16,
    },
  },
  
  fontFamily: {
    primary: 'Rubik',
    fallback: 'Assistant',
    system: 'System',
  },
  
  animations: {
    duration: {
      fast: 200,
      normal: 300,
      slow: 500,
    },
    easing: {
      easeOut: 'ease-out',
      easeInOut: 'ease-in-out',
    },
  },
} as const;

export type DesignTokens = typeof designTokens;