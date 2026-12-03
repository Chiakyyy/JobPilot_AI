import { Platform, TextStyle, ViewStyle } from 'react-native';

// Centralized color palette with high-contrast neutrals, brand indigo, and semantic status tones.
export const colors = {
  brand: {
    primary: '#4F46E5',
    primaryDark: '#3730A3',
    primaryLight: '#EEF2FF',
    primaryBorder: '#C7D2FE',
    secondary: '#0F172A',
    accent: '#0EA5E9',
  },
  neutral: {
    background: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceMuted: '#F1F5F9',
    border: '#E2E8F0',
    borderFocus: '#4F46E5',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#64748B',
    textInverse: '#FFFFFF',
    disabledBg: '#E2E8F0',
    disabledText: '#94A3B8',
  },
  semantic: {
    successBg: '#ECFDF5',
    successBorder: '#A7F3D0',
    successText: '#047857',
    warningBg: '#FFFBEB',
    warningBorder: '#FDE68A',
    warningText: '#B45309',
    errorBg: '#FEF2F2',
    errorBorder: '#FECACA',
    errorText: '#B91C1C',
    infoBg: '#EFF6FF',
    infoBorder: '#BFDBFE',
    infoText: '#1D4ED8',
    purpleBg: '#F5F3FF',
    purpleBorder: '#DDD6FE',
    purpleText: '#6D28D9',
  },
} as const;

// Consistent spacing scale based on a four-point grid.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

// Consistent border radius tokens for cards, inputs, buttons, and pills.
export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

// Typography scale with clear hierarchy for mobile readability.
export const typography: Record<
  'display' | 'h1' | 'h2' | 'h3' | 'body' | 'bodyMedium' | 'caption' | 'badge',
  TextStyle
> = {
  display: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    color: colors.neutral.textPrimary,
    letterSpacing: -0.5,
  },
  h1: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    color: colors.neutral.textPrimary,
    letterSpacing: -0.3,
  },
  h2: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    color: colors.neutral.textPrimary,
  },
  h3: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    color: colors.neutral.textPrimary,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400',
    color: colors.neutral.textPrimary,
  },
  bodyMedium: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
    color: colors.neutral.textPrimary,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
    color: colors.neutral.textSecondary,
  },
  badge: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
};

// Subtle cross-platform elevation and shadow tokens.
export const shadows: Record<'sm' | 'md', ViewStyle> = {
  sm: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
    },
    android: {
      elevation: 1,
    },
    default: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
    },
  }) as ViewStyle,
  md: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 10,
    },
    android: {
      elevation: 3,
    },
    default: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 10,
    },
  }) as ViewStyle,
};

// Minimum accessible touch target height in points.
export const TOUCH_TARGET_MIN = 44;
