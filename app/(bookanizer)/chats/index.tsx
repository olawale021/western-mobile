import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { adminApi } from '../../../services/api';
import { ChatSession } from '../../../types/global';
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { StatusBadge } from '../../../components/admin/StatusBadge';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

type StatusFilter =
  | 'all'
  | 'active'
  | 'ai_handling'
  | 'escalated'
  | 'admin_handling'
  | 'resolved';

const FILTERS: { label: string; value: StatusFilter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'AI', value: 'ai_handling' },
  { label: 'Escalated', value: 'escalated' },
  { label: 'Handling', value: 'admin_handling' },
  { label: 'Resolved', value: 'resolved' },
];

const formatRelative = (iso?: string) => {
  if (!iso) return '';
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.floor(hr / 24);
  return `${d}d ago`;
};

export default function ChatsListScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [data, setData] = useState<ChatSession[] | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('active');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.listChatSessions({ status: filter, limit: 50 });
      if (res.success && res.data) {
        setData(res.data.sessions);
      } else {
        setError(res.message || 'Failed to load sessions');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {

    setRefreshing(true);
    load();
  };

  const renderItem = useCallback(
    ({ item }: { item: ChatSession }) => {
      const title =
        item.business_name ||
        item.user_name ||
        (item.user_id ? `User #${item.user_id.slice(0, 6)}` : 'Untitled session');
      const preview = item.last_message?.content || 'No messages yet';

      return (
        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          onPress={() =>
            router.push({
              pathname: '/(bookanizer)/chats/[id]',
              params: { id: item.id },
            })
          }
        >
          <View style={styles.avatar}>
            <Ionicons name="chatbubbles" size={20} color={colors.bookanizerOrange} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.titleRow}>
              <Text style={styles.titleText} numberOfLines={1}>
                {title}
              </Text>
              <Text style={styles.timeText}>
                {formatRelative(item.last_message_at || item.created_at)}
              </Text>
            </View>
            <Text style={styles.preview} numberOfLines={1}>
              {preview}
            </Text>
            <View style={{ flexDirection: 'row' }}>
              <StatusBadge status={item.status} />
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
        </TouchableOpacity>
      );
    },
    []
  );

  return (
    <View style={styles.container}>
      <AdminHeader />

      <View style={styles.list}>
        <View style={styles.titleArea}>
          <Text style={styles.title}>Chat Sessions</Text>
          <Text style={styles.subtitle}>Live Chat + human handoff</Text>
        </View>

        <View style={styles.chipsRow}>
          {FILTERS.map((f) => {
            const active = f.value === filter;
            return (
              <TouchableOpacity
                key={f.value}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setFilter(f.value)}
                activeOpacity={0.7}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <FlatList
          data={data ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            loading ? (
              <View style={styles.center}>
                <ActivityIndicator color={colors.bookanizerOrange} />
              </View>
            ) : (
              <View style={styles.center}>
                <Text style={styles.empty}>No sessions in this view</Text>
              </View>
            )
          }
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.bookanizerOrange}
            />
          }
        />
      </View>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  list: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  titleArea: { marginBottom: spacing.md },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.textPrimary },
  subtitle: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: {
    backgroundColor: colors.bookanizerOrange,
    borderColor: colors.bookanizerOrange,
  },
  chipText: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '500' },
  chipTextActive: { color: colors.textInverse, fontWeight: '600' },
  listContent: { paddingBottom: spacing.xxl, flexGrow: 1 },
  separator: { height: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFF1EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleText: {
    flex: 1,
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  timeText: { fontSize: fontSize.xs, color: colors.textTertiary },
  preview: { fontSize: fontSize.sm, color: colors.textSecondary },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxl },
  empty: { color: colors.textSecondary, fontSize: fontSize.sm },
});
