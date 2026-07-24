import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fontSize, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

type AttachmentOption = {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  iconBg: string;
  onPress: () => void;
};

type Props = {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  disabled?: boolean;
  canAttachImages?: boolean;
  canAttachFiles?: boolean;
  onCamera: () => void;
  onPhotos: () => void;
  onFile: () => void;
  onQuickReply: () => void;
};

export default function ChatAttachmentMenu({
  open,
  onToggle,
  onClose,
  disabled,
  canAttachImages,
  canAttachFiles,
  onCamera,
  onPhotos,
  onFile,
  onQuickReply,
}: Props) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: open ? 1 : 0,
        useNativeDriver: true,
        tension: 120,
        friction: 14,
      }),
      Animated.spring(rotateAnim, {
        toValue: open ? 1 : 0,
        useNativeDriver: true,
        tension: 120,
        friction: 14,
      }),
    ]).start();
  }, [open, rotateAnim, slideAnim]);

  const options: AttachmentOption[] = [
    canAttachImages && {
      id: 'camera',
      label: 'Camera',
      icon: 'camera',
      iconColor: '#1F2937',
      iconBg: '#D1D5DB',
      onPress: onCamera,
    },
    canAttachImages && {
      id: 'photos',
      label: 'Photos',
      icon: 'images',
      iconColor: '#FFFFFF',
      iconBg: '#FF6A2B',
      onPress: onPhotos,
    },
    canAttachFiles && {
      id: 'file',
      label: 'File',
      icon: 'document-text',
      iconColor: '#FFFFFF',
      iconBg: '#4A90D9',
      onPress: onFile,
    },
    {
      id: 'quick-reply',
      label: 'Quick Reply',
      icon: 'flash',
      iconColor: '#FFFFFF',
      iconBg: '#F59E0B',
      onPress: onQuickReply,
    },
  ].filter(Boolean) as AttachmentOption[];

  const handleOption = (option: AttachmentOption) => {
    onClose();
    setTimeout(() => option.onPress(), 280);
  };

  const menuTranslateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  });
  const menuOpacity = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });
  const plusRotation = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });

  const hasOptions = options.length > 0;

  return (
    <View style={styles.wrap}>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={onClose}
        statusBarTranslucent
      >
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable onPress={(e) => e.stopPropagation()}>
            <Animated.View
              style={[
                styles.menuPanel,
                isDark && styles.menuPanelDark,
                {
                  opacity: menuOpacity,
                  transform: [{ translateY: menuTranslateY }],
                },
              ]}
            >
              {options.map((option) => (
                <TouchableOpacity
                  key={option.id}
                  style={styles.menuRow}
                  activeOpacity={0.65}
                  onPress={() => handleOption(option)}
                >
                  <View style={[styles.menuIcon, { backgroundColor: option.iconBg }]}>
                    <Ionicons name={option.icon} size={20} color={option.iconColor} />
                  </View>
                  <Text style={styles.menuLabel}>{option.label}</Text>
                </TouchableOpacity>
              ))}
            </Animated.View>
          </Pressable>
        </Pressable>
      </Modal>

      <TouchableOpacity
        style={[styles.plusBtn, open && styles.plusBtnActive, disabled && styles.plusBtnDisabled]}
        onPress={hasOptions ? onToggle : undefined}
        disabled={disabled || !hasOptions}
        activeOpacity={0.75}
        accessibilityLabel={open ? 'Close attachments' : 'Add attachment'}
      >
        <Animated.View style={{ transform: [{ rotate: plusRotation }] }}>
          <Ionicons
            name="add"
            size={24}
            color={open ? colors.textPrimary : colors.textSecondary}
          />
        </Animated.View>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    wrap: {
      alignSelf: 'flex-end',
    },
    plusBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.divider,
      marginBottom: 2,
    },
    plusBtnActive: {
      backgroundColor: colors.border,
    },
    plusBtnDisabled: {
      opacity: 0.45,
    },
    backdrop: {
      flex: 1,
      justifyContent: 'flex-end',
      paddingHorizontal: spacing.md,
      paddingBottom: 88,
    },
    menuPanel: {
      alignSelf: 'flex-start',
      minWidth: 220,
      borderRadius: 20,
      paddingVertical: spacing.sm,
      backgroundColor: 'rgba(255, 255, 255, 0.94)',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: 'rgba(0, 0, 0, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.18,
      shadowRadius: 24,
      elevation: 12,
    },
    menuPanelDark: {
      backgroundColor: 'rgba(28, 32, 38, 0.94)',
      borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    menuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: 11,
    },
    menuIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuLabel: {
      fontSize: fontSize.md,
      fontWeight: '500',
      color: colors.textPrimary,
      letterSpacing: -0.2,
    },
  });
