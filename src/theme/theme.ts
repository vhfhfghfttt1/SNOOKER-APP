import { UI_CONFIG } from '../domain/constants';

export const theme = {
  colors: {
    ...UI_CONFIG.COLORS,
    gradients: {
      training: ['#1E40AF', '#3B82F6'],
      history: ['#0F766E', '#14B8A6'],
      calibration: ['#7C3AED', '#A855F7'],
      settings: ['#DC2626', '#EF4444'],
    },
  },
  
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  
  borderRadius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
  },
  
  typography: {
    sizes: {
      xs: 12,
      sm: 14,
      md: 16,
      lg: 18,
      xl: 20,
      xxl: 24,
      xxxl: 28,
      display: 36,
    },
    weights: {
      regular: '400' as const,
      semibold: '600' as const,
      bold: '700' as const,
    },
    lineHeights: {
      tight: 1.2,
      normal: 1.5,
      relaxed: 1.8,
    },
  },
  
  shadows: {
    sm: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 1,
    },
    md: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    lg: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
      elevation: 4,
    },
    xl: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.2,
      shadowRadius: 16,
      elevation: 8,
    },
  },
  
  animations: {
    duration: {
      fast: 150,
      normal: 300,
      slow: 500,
    },
    easing: {
      easeInOut: 'ease-in-out',
      easeOut: 'ease-out',
      spring: 'spring',
    },
  },
} as const;

export type Theme = typeof theme;

// Helper functions for consistent styling
export const createStyles = {
  card: (shadow: keyof typeof theme.shadows = 'md') => ({
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    ...theme.shadows[shadow],
  }),
  
  button: (variant: 'primary' | 'secondary' | 'danger' = 'primary') => {
    const colors = {
      primary: theme.colors.primary,
      secondary: theme.colors.secondary,
      danger: theme.colors.error,
    };
    
    return {
      backgroundColor: colors[variant],
      borderRadius: theme.borderRadius.md,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      ...theme.shadows.md,
    };
  },
  
  text: (
    size: keyof typeof theme.typography.sizes = 'md',
    weight: keyof typeof theme.typography.weights = 'regular',
    color: string = theme.colors.text
  ) => ({
    fontSize: theme.typography.sizes[size],
    fontWeight: theme.typography.weights[weight],
    color,
    textAlign: 'right' as const,
  }),
  
  container: (padding: keyof typeof theme.spacing = 'lg') => ({
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.spacing[padding],
  }),
  
  header: (gradient: keyof typeof theme.colors.gradients) => ({
    paddingTop: 60,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
    borderBottomLeftRadius: theme.borderRadius.xl,
    borderBottomRightRadius: theme.borderRadius.xl,
  }),
};