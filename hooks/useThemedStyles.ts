import { useMemo } from 'react';
import type { AppColors } from '../constants/themes';
import { useTheme } from '../contexts/ThemeContext';

export function useThemedStyles<T>(factory: (colors: AppColors) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [colors]);
}
