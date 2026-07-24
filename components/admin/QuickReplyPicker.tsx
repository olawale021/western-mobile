import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { adminApi } from '../../services/api';
import { CannedResponse } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

export type QuickReplyPickerRef = {
  open: () => void;
};

interface QuickReplyPickerProps {
  onSelect: (content: string) => void;
  customerName?: string;
  disabled?: boolean;
  hideTrigger?: boolean;
}

const renderPreview = (content: string, customerName?: string): string => {
  const replacement = customerName?.trim() || 'there';
  return content.replace(/\{\{\s*customer_name\s*\}\}/g, replacement);
};

export const QuickReplyPicker = forwardRef<QuickReplyPickerRef, QuickReplyPickerProps>(function QuickReplyPicker(
  { onSelect, customerName, disabled, hideTrigger },
  ref,
) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [open, setOpen] = useState(false);

  useImperativeHandle(ref, () => ({
    open: () => {
      if (!disabled) setOpen(true);
    },
  }));
  const [responses, setResponses] = useState<CannedResponse[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchResponses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getCannedResponses(selectedCategory, search);
      if (res.success && res.data) {
        setResponses(res.data.responses);
        setCategories(res.data.categories);
      }
    } catch {
      // Silent — picker just shows empty state
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, search]);

  useEffect(() => {
    if (open) fetchResponses();
  }, [open, fetchResponses]);

  const handleSelect = (response: CannedResponse) => {
    const content = renderPreview(response.content, customerName);
    onSelect(content);
    adminApi.useCannedResponse(response.id);
    handleClose();
  };

  const handleClose = () => {
    setOpen(false);
    setSearch('');
    setSelectedCategory('all');
  };

  const previewName = useMemo(
    () => customerName?.trim() || 'there',
    [customerName]
  );

  return (
    <>
      {!hideTrigger && (
        <TouchableOpacity
          style={[styles.triggerBtn, disabled && styles.triggerBtnDisabled]}
          onPress={() => setOpen(true)}
          disabled={disabled}
          hitSlop={6}
          accessibilityLabel="Quick replies"
        >
          <Ionicons name="flash-outline" size={20} color={colors.textSecondary} />
        </TouchableOpacity>
      )}

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={handleClose}
        statusBarTranslucent
      >
        <Pressable style={styles.backdrop} onPress={handleClose}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            {/* Drag handle */}
            <View style={styles.handleWrap}>
              <View style={styles.handle} />
            </View>

            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Text style={styles.headerTitle}>Quick Replies</Text>
                <Text style={styles.headerSubtitle}>
                  Tap to insert into your reply
                </Text>
              </View>
              <TouchableOpacity
                onPress={handleClose}
                style={styles.closeBtn}
                hitSlop={8}
                accessibilityLabel="Close quick replies"
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Search */}
            <View style={styles.searchWrap}>
              <Ionicons
                name="search"
                size={16}
                color={colors.textTertiary}
                style={styles.searchIcon}
              />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search templates"
                placeholderTextColor={colors.textTertiary}
                style={styles.searchInput}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
              />
              {search.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSearch('')}
                  hitSlop={8}
                  style={styles.searchClear}
                >
                  <Ionicons
                    name="close-circle"
                    size={16}
                    color={colors.textTertiary}
                  />
                </TouchableOpacity>
              )}
            </View>

            {/* Category tabs */}
            {categories.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryRow}
              >
                <CategoryChip
                  label="All"
                  active={selectedCategory === 'all'}
                  onPress={() => setSelectedCategory('all')}
                />
                {categories.map((cat) => (
                  <CategoryChip
                    key={cat}
                    label={cat}
                    active={selectedCategory === cat}
                    onPress={() => setSelectedCategory(cat)}
                  />
                ))}
              </ScrollView>
            )}

            {/* List */}
            <View style={styles.listWrap}>
              {loading ? (
                <View style={styles.emptyBox}>
                  <ActivityIndicator color={colors.bookanizerOrange} />
                </View>
              ) : responses.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons
                    name="document-text-outline"
                    size={32}
                    color={colors.textTertiary}
                  />
                  <Text style={styles.emptyText}>
                    {search ? 'No matching templates' : 'No templates yet'}
                  </Text>
                  <Text style={styles.emptyHint}>
                    {search
                      ? 'Try a different keyword or category'
                      : 'Add quick replies from the admin web'}
                  </Text>
                </View>
              ) : (
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.listContent}
                >
                  {responses.map((r) => (
                    <TouchableOpacity
                      key={r.id}
                      style={styles.row}
                      onPress={() => handleSelect(r)}
                      activeOpacity={0.65}
                    >
                      <View style={styles.rowMain}>
                        <View style={styles.rowHeader}>
                          <Text style={styles.rowTitle} numberOfLines={1}>
                            {r.title}
                          </Text>
                          {r.shortcut && (
                            <View style={styles.shortcutBadge}>
                              <Text style={styles.shortcutText}>{r.shortcut}</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.rowContent} numberOfLines={2}>
                          {renderPreview(r.content, previewName)}
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.textTertiary}
                        style={styles.rowChevron}
                      />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
});

const CategoryChip: React.FC<{
  label: string;
  active: boolean;
  onPress: () => void;
}> = ({ label, active, onPress }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
      activeOpacity={0.7}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  triggerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerBtnDisabled: {
    opacity: 0.4,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    minHeight: '55%',
    paddingBottom: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 24,
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 4,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  headerLeft: {
    flex: 1,
    gap: 2,
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    marginHorizontal: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 9,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
  },
  searchClear: {
    paddingLeft: 6,
  },
  categoryRow: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.bookanizerOrange,
    borderColor: colors.bookanizerOrange,
  },
  chipText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'capitalize',
  },
  chipTextActive: {
    color: colors.textInverse,
  },
  listWrap: {
    flex: 1,
    minHeight: 240,
  },
  listContent: {
    paddingBottom: spacing.md,
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    gap: 8,
  },
  emptyText: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  emptyHint: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
    gap: spacing.sm,
  },
  rowMain: {
    flex: 1,
    gap: 4,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rowTitle: {
    flex: 1,
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.textPrimary,
    letterSpacing: -0.1,
  },
  shortcutBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  shortcutText: {
    fontSize: 10,
    fontFamily: 'monospace',
    fontWeight: '600',
    color: colors.textSecondary,
  },
  rowContent: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  rowChevron: {
    marginLeft: 4,
  },
});

export default QuickReplyPicker;
