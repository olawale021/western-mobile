import { lightColors } from './themes';

/** @deprecated Use useTheme().colors — kept for type re-exports during migration */
export const colors = lightColors;

export { lightColors, darkColors, getColorsForMode } from './themes';
export type { AppColors, ThemeMode } from './themes';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  pill: 999,
};

export const fontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};
