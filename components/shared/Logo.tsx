import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'drawer';
  align?: 'left' | 'center';
}

/**
 * Dark mode uses the white-wordmark asset (474×151 px, from
 * western-web/public/western-logo.png); light mode uses the black-wordmark
 * variant (462×147 px, from western-dashboard/public/logo.png).
 */
const darkLogo = {
  source: require('../../assets/western-logo.png'),
  aspect: 474 / 151,
} as const;
const lightLogo = {
  source: require('../../assets/western-logo-light.png'),
  aspect: 462 / 147,
} as const;

const widths = {
  sm: 132,
  md: 200,
  lg: 260,
  /** Fits the 260px admin drawer with horizontal padding. */
  drawer: 228,
} as const;

export const Logo: React.FC<LogoProps> = ({ size = 'md', align = 'center' }) => {
  const { isDark } = useTheme();
  const logo = isDark ? darkLogo : lightLogo;
  const width = widths[size];
  const height = width / logo.aspect;

  return (
    <View style={[styles.wrap, align === 'left' && styles.wrapLeft]}>
      <Image
        source={logo.source}
        style={{ width, height }}
        resizeMode="contain"
        accessibilityLabel="Western Innovation Technology Limited"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrapLeft: {
    alignItems: 'flex-start',
    alignSelf: 'stretch',
  },
});
