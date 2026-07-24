export type ThemeMode = 'light' | 'dark';

export type AppColors = {
  brand: string;
  brandDark: string;
  brandLight: string;
  brandText: string;
  background: string;
  surface: string;
  surfaceMuted: string;
  sidebar: string;
  border: string;
  divider: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textInverse: string;
  productBookanizer: string;
  bookanizerOrange: string;
  iconBg: string;
  metricAccent: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  info: string;
  infoBg: string;
  chartGrid: string;
  chartLabel: string;
  overlay: string;
};

export const lightColors: AppColors = {
  brand: '#FDB913',
  brandDark: '#E5A50F',
  brandLight: '#FFF6D6',
  brandText: '#1A1A1A',
  background: '#F5F5F7',
  surface: '#FFFFFF',
  surfaceMuted: '#FDFBF6',
  sidebar: '#F8F8F8',
  border: '#E5E7EB',
  divider: '#F3F4F6',
  textPrimary: '#2D3748',
  textSecondary: '#6B7280',
  textTertiary: '#9CA3AF',
  textInverse: '#FFFFFF',
  productBookanizer: '#FED7AA',
  bookanizerOrange: '#FF6A2B',
  iconBg: '#2D3748',
  metricAccent: '#FDB913',
  success: '#10B981',
  successBg: '#ECFDF5',
  warning: '#F59E0B',
  warningBg: '#FFFBEB',
  danger: '#EF4444',
  dangerBg: '#FEF2F2',
  info: '#4A90D9',
  infoBg: '#EFF6FF',
  chartGrid: '#E5E7EB',
  chartLabel: '#9CA3AF',
  overlay: 'rgba(0,0,0,0.35)',
};

export const darkColors: AppColors = {
  brand: '#FDB913',
  brandDark: '#E5A50F',
  brandLight: '#3D3520',
  brandText: '#1A1A1A',
  background: '#0F1115',
  surface: '#1A1F26',
  surfaceMuted: '#222830',
  sidebar: '#151A21',
  border: '#2D3748',
  divider: '#252A33',
  textPrimary: '#F3F4F6',
  textSecondary: '#9CA3AF',
  textTertiary: '#6B7280',
  textInverse: '#FFFFFF',
  productBookanizer: '#4A3528',
  bookanizerOrange: '#FF6A2B',
  iconBg: '#374151',
  metricAccent: '#FDB913',
  success: '#34D399',
  successBg: '#064E3B',
  warning: '#FBBF24',
  warningBg: '#422006',
  danger: '#F87171',
  dangerBg: '#450A0A',
  info: '#60A5FA',
  infoBg: '#1E3A5F',
  chartGrid: '#374151',
  chartLabel: '#9CA3AF',
  overlay: 'rgba(0,0,0,0.55)',
};

export const getColorsForMode = (mode: ThemeMode): AppColors =>
  mode === 'dark' ? darkColors : lightColors;
