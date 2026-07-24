import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({
  page,
  pageSize,
  total,
  onPageChange,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const [pageInput, setPageInput] = useState(String(safePage));
  const start = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, total);

  const canPrev = safePage > 1;
  const canNext = safePage < totalPages;

  useEffect(() => {
    setPageInput(String(safePage));
  }, [safePage]);

  const handlePageInputChange = (text: string) => {
    const digits = text.replace(/[^\d]/g, '');
    setPageInput(digits);
    if (!digits) return;
    const parsed = Number.parseInt(digits, 10);
    if (!Number.isFinite(parsed)) return;
    const target = Math.min(totalPages, Math.max(1, parsed));
    if (target !== safePage) {
      onPageChange(target);
    }
  };

  if (total === 0) return null;

  return (
    <View style={styles.row}>
      <Text style={styles.text}>
        Showing {start} – {end} of {total}
      </Text>
      <View style={styles.buttons}>
        <TouchableOpacity
          style={[styles.btn, !canPrev && styles.btnDisabled]}
          onPress={() => canPrev && onPageChange(safePage - 1)}
          disabled={!canPrev}
          hitSlop={6}
          activeOpacity={0.7}
        >
          <Ionicons
            name="chevron-back"
            size={16}
            color={canPrev ? colors.textPrimary : colors.textTertiary}
          />
        </TouchableOpacity>
        <Text style={styles.pageIndicator}>
          {safePage} / {totalPages}
        </Text>
        <TextInput
          value={pageInput}
          onChangeText={handlePageInputChange}
          keyboardType="number-pad"
          returnKeyType="done"
          style={styles.input}
          placeholder="Page"
          placeholderTextColor={colors.textTertiary}
        />
        <TouchableOpacity
          style={[styles.btn, !canNext && styles.btnDisabled]}
          onPress={() => canNext && onPageChange(safePage + 1)}
          disabled={!canNext}
          hitSlop={6}
          activeOpacity={0.7}
        >
          <Ionicons
            name="chevron-forward"
            size={16}
            color={canNext ? colors.textPrimary : colors.textTertiary}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  text: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  btn: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    opacity: 0.4,
  },
  pageIndicator: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.textPrimary,
    minWidth: 40,
    textAlign: 'center',
  },
  input: {
    width: 52,
    height: 32,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    fontSize: fontSize.xs,
    color: colors.textPrimary,
    textAlign: 'center',
    paddingVertical: 0,
    paddingHorizontal: spacing.xs,
  },
});
