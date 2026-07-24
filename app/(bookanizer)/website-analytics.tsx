import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { adminApi } from '../../services/api';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { AnalyticsRange, AnalyticsNamedCount, WebsiteAnalytics } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

const RANGE_OPTIONS: { label: string; value: AnalyticsRange }[] = [
  { label: 'Last 24 hours', value: '24h' },
  { label: 'Last 7 days', value: '7d' },
  { label: 'Last 30 days', value: '30d' },
  { label: 'Last 90 days', value: '90d' },
];

function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}

function shortenUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname === '/' ? '' : u.pathname;
    return `${u.host}${path}${u.search || ''}`;
  } catch {
    return url;
  }
}

export default function WebsiteAnalyticsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const [data, setData] = useState<WebsiteAnalytics | null>(null);
  const [range, setRange] = useState<AnalyticsRange>('7d');
  const [menuOpen, setMenuOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Track which section is open. null = none open (everything collapsed).
  const [openSection, setOpenSection] = useState<'pages' | 'referrers' | 'geo' | 'devices' | null>(
    'pages'
  );

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.getWebsiteAnalytics(range);
      if (res.success && res.data) {
        setData(res.data);
      } else {
        setError(res.message || 'Failed to load analytics');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [range]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const onRefresh = () => {

    setRefreshing(true);
    load();
  };

  const selectedRangeLabel =
    RANGE_OPTIONS.find((r) => r.value === range)?.label || 'Last 7 days';

  return (
    <View style={styles.container}>
      <AdminHeader />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Header row */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.title}>Website Analytics</Text>
            <Text style={styles.subtitle}>Pageviews & traffic sources</Text>
          </View>
          <TouchableOpacity
            onPress={() => setMenuOpen(true)}
            style={styles.rangeBtn}
            activeOpacity={0.7}
          >
            <Text style={styles.rangeBtnText} numberOfLines={1}>
              {selectedRangeLabel}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Couldn&apos;t load analytics</Text>
            <Text style={styles.errorText}>{error}</Text>
            {error.includes('POSTHOG_PERSONAL_API_KEY') ? (
              <Text style={styles.errorHint}>
                An admin needs to set POSTHOG_PERSONAL_API_KEY in the server environment
                (PostHog → Settings → Personal API Keys, scope: query:read).
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* KPI cards */}
        <View style={styles.kpiRow}>
          <KpiCard label="Pageviews" value={data ? formatNumber(data.totals.pageviews) : '—'} loading={loading && !data} />
          <KpiCard
            label="Unique Visitors"
            value={data ? formatNumber(data.totals.unique_visitors) : '—'}
            loading={loading && !data}
          />
        </View>

        {/* Sections */}
        <Section
          title="Top Pages"
          count={data?.top_pages.length || 0}
          open={openSection === 'pages'}
          onToggle={() => setOpenSection(openSection === 'pages' ? null : 'pages')}
        >
          <RowList rows={data?.top_pages || []} loading={loading && !data} renderName={shortenUrl} />
        </Section>

        <Section
          title="Top Referrers"
          count={data?.top_referrers.length || 0}
          open={openSection === 'referrers'}
          onToggle={() => setOpenSection(openSection === 'referrers' ? null : 'referrers')}
        >
          <RowList rows={data?.top_referrers || []} loading={loading && !data} />
        </Section>

        <Section
          title="Top Countries"
          count={data?.geo.length || 0}
          open={openSection === 'geo'}
          onToggle={() => setOpenSection(openSection === 'geo' ? null : 'geo')}
        >
          <RowList rows={data?.geo || []} loading={loading && !data} />
        </Section>

        <Section
          title="Device Types"
          count={data?.devices.length || 0}
          open={openSection === 'devices'}
          onToggle={() => setOpenSection(openSection === 'devices' ? null : 'devices')}
        >
          <RowList rows={data?.devices || []} loading={loading && !data} />
        </Section>
      </ScrollView>

      {/* Range picker modal */}
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setMenuOpen(false)}>
          <Pressable style={styles.menuSheet} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.menuTitle}>Time range</Text>
            {RANGE_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[styles.menuItem, range === opt.value && styles.menuItemActive]}
                onPress={() => {
                  setRange(opt.value);
                  setMenuOpen(false);
                }}
              >
                <Text style={[styles.menuItemText, range === opt.value && styles.menuItemTextActive]}>
                  {opt.label}
                </Text>
                {range === opt.value && (
                  <Ionicons name="checkmark" size={18} color={colors.bookanizerOrange} />
                )}
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function KpiCard({ label, value, loading }: { label: string; value: string; loading: boolean }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.kpiCard}>
      <Text style={styles.kpiLabel}>{label}</Text>
      {loading ? (
        <ActivityIndicator color={colors.bookanizerOrange} style={{ marginTop: 6 }} />
      ) : (
        <Text style={styles.kpiValue} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      )}
    </View>
  );
}

function Section({
  title,
  count,
  open,
  onToggle,
  children,
}: {
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.section}>
      <TouchableOpacity onPress={onToggle} style={styles.sectionHeader} activeOpacity={0.7}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <View style={styles.sectionRight}>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{count}</Text>
          </View>
          <Ionicons
            name="chevron-down"
            size={16}
            color={colors.textTertiary}
            style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
          />
        </View>
      </TouchableOpacity>
      {open ? <View style={styles.sectionBody}>{children}</View> : null}
    </View>
  );
}

function RowList({
  rows,
  loading,
  renderName,
}: {
  rows: AnalyticsNamedCount[];
  loading: boolean;
  renderName?: (name: string) => string;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  if (loading) {
    return <ActivityIndicator color={colors.bookanizerOrange} style={{ paddingVertical: spacing.md }} />;
  }
  if (rows.length === 0) {
    return <Text style={styles.emptyText}>No data for this range</Text>;
  }

  const totalViews = rows.reduce((sum, r) => sum + r.views, 0);
  const maxViews = Math.max(...rows.map((r) => r.views), 1);

  return (
    <View>
      {rows.map((r, idx) => {
        const pct = totalViews > 0 ? (r.views / totalViews) * 100 : 0;
        const barPct = (r.views / maxViews) * 100;
        return (
          <View key={`${r.name}-${idx}`} style={styles.row}>
            <View style={[styles.rowBar, { width: `${barPct}%` }]} />
            <View style={styles.rowContent}>
              <Text style={styles.rowName} numberOfLines={1}>
                {renderName ? renderName(r.name) : r.name}
              </Text>
              <Text style={styles.rowCount}>
                {formatNumber(r.views)} <Text style={styles.rowPct}>({pct.toFixed(1)}%)</Text>
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.textPrimary },
  subtitle: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },

  rangeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 160,
  },
  rangeBtnText: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '600' },

  errorCard: {
    backgroundColor: colors.dangerBg,
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorTitle: { fontSize: fontSize.sm, fontWeight: '700', color: colors.danger },
  errorText: { fontSize: fontSize.xs, color: '#7F1D1D', marginTop: 4 },
  errorHint: { fontSize: fontSize.xs, color: '#7F1D1D', marginTop: 6, lineHeight: 16 },

  kpiRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  kpiLabel: { fontSize: fontSize.xs, color: colors.textSecondary, marginBottom: 4 },
  kpiValue: { fontSize: fontSize.xxl, fontWeight: '700', color: colors.textPrimary },

  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  sectionRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  countPill: {
    backgroundColor: colors.divider,
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: radius.sm,
  },
  countPillText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
  sectionBody: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },

  row: {
    position: 'relative',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
  rowBar: {
    position: 'absolute',
    top: 0,
    left: -spacing.lg,
    bottom: 0,
    backgroundColor: colors.productBookanizer,
    opacity: 0.85,
  },
  rowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    position: 'relative',
  },
  rowName: { flex: 1, minWidth: 0, fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '500' },
  rowCount: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
  rowPct: { color: colors.textTertiary },

  emptyText: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  menuSheet: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  menuTitle: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textPrimary,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  menuItemActive: { backgroundColor: colors.brandLight },
  menuItemText: { fontSize: fontSize.sm, color: colors.textPrimary },
  menuItemTextActive: { color: colors.bookanizerOrange, fontWeight: '700' },
});
