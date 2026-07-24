import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { radius } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';

type SkeletonBlockProps = {
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
};

export const SkeletonBlock: React.FC<SkeletonBlockProps> = ({
  width = '100%',
  height,
  borderRadius = radius.md,
  style,
}) => {
  const styles = useThemedStyles(createStyles);
  const pulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.85,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.35,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        styles.block,
        { width, height, borderRadius, opacity: pulse },
        style,
      ]}
    />
  );
};

export const AuthSplashSkeleton: React.FC = () => {
  const styles = useThemedStyles(createSkeletonStyles);

  return (
    <View style={styles.group}>
      <SkeletonBlock height={52} />
      <SkeletonBlock height={52} />
      <SkeletonBlock height={52} style={styles.button} />
    </View>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    block: {
      backgroundColor: colors.divider,
    },
  });

const createSkeletonStyles = (_colors: AppColors) =>
  StyleSheet.create({
    group: {
      width: '100%',
      maxWidth: 320,
      gap: 12,
      marginTop: 8,
    },
    button: {
      marginTop: 4,
    },
  });
