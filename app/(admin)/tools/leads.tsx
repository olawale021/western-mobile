import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { adminApi } from '../../../services/api';
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { ToolsTabBar } from '../../../components/admin/ToolsTabBar';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

interface Lead {
  id: string;
  name: string;
  address: string | null;
  phone_local: string | null;
  phone_international: string | null;
  rating: number | null;
  rating_count: number | null;
  city: string | null;
  service_type: string | null;
  contacted: boolean;
}

const LIMIT = 30;

export default function LeadsToolScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [query, setQuery] = useState('');
  const [maxPages, setMaxPages] = useState('5');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<string | null>(null);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [nameSearch, setNameSearch] = useState('');
  const [contactedFilter, setContactedFilter] = useState<'all' | 'true' | 'false'>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    const r = await adminApi.getToolsLeads({
      page, limit: LIMIT,
      ...(nameSearch ? { search: nameSearch } : {}),
      ...(contactedFilter !== 'all' ? { contacted: contactedFilter } : {}),
    });
    if (r.success && r.data) {
      setLeads(r.data.leads || []);
      setTotal(r.data.total || 0);
    }
    setLoading(false);
  }, [page, nameSearch, contactedFilter]);

  useEffect(() => { loadLeads(); }, [loadLeads]);

  const doSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setSearchResult(null);
    const r = await adminApi.searchToolsLeads(query.trim(), parseInt(maxPages, 10) || 5);
    setSearching(false);
    if (r.success && r.data) {
      setSearchResult(r.data.error
        ? `Error: ${r.data.error}`
        : `Found ${r.data.totalFound} · Added ${r.data.totalInserted} new · Skipped ${r.data.totalSkipped}`);
      loadLeads();
    } else {
      setSearchResult(`Error: ${r.message || 'Search failed'}`);
    }
  };

  const toggleContacted = async (lead: Lead) => {
    setBusyId(lead.id);
    const r = await adminApi.updateToolsLead(lead.id, { contacted: !lead.contacted });
    setBusyId(null);
    if (r.success) loadLeads();
  };

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <AdminHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Tools</Text>
        <ToolsTabBar />

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Leads Scraper</Text>
          <Text style={styles.subtitle}>Searches Google Places for Nigerian beauty businesses. Duplicates are skipped automatically.</Text>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="e.g. hair salon Lagos"
            placeholderTextColor={colors.textTertiary}
            style={styles.input}
          />
          <View style={styles.row}>
            <TextInput
              value={maxPages}
              onChangeText={setMaxPages}
              keyboardType="number-pad"
              style={[styles.input, styles.maxPagesInput]}
            />
            <TouchableOpacity onPress={doSearch} disabled={searching || !query.trim()} style={[styles.primaryBtn, (searching || !query.trim()) && { opacity: 0.5 }]}>
              <Text style={styles.primaryBtnText}>{searching ? 'Searching…' : 'Search'}</Text>
            </TouchableOpacity>
          </View>
          {searchResult && <Text style={styles.resultText}>{searchResult}</Text>}
        </View>

        <TextInput
          value={nameSearch}
          onChangeText={(v) => { setNameSearch(v); setPage(1); }}
          placeholder="Search by name…"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { marginTop: spacing.md }]}
        />
        <View style={styles.chipRow}>
          {(['all', 'true', 'false'] as const).map((f) => (
            <TouchableOpacity key={f} onPress={() => { setContactedFilter(f); setPage(1); }} style={[styles.chip, contactedFilter === f && { backgroundColor: colors.bookanizerOrange }]}>
              <Text style={[styles.chipText, contactedFilter === f && { color: '#fff' }]}>
                {f === 'all' ? 'All leads' : f === 'true' ? 'Contacted' : 'Not contacted'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.totalText}>{total} total</Text>

        {loading ? (
          <ActivityIndicator color={colors.bookanizerOrange} style={{ marginTop: spacing.xl }} />
        ) : leads.length === 0 ? (
          <Text style={styles.empty}>No leads found. Try a search above.</Text>
        ) : leads.map((l) => (
          <View key={l.id} style={styles.card}>
            <Text style={styles.leadName}>{l.name}</Text>
            <Text style={styles.leadSub}>{l.phone_international || l.phone_local || '—'} · {l.city || '—'} · {l.service_type || '—'}</Text>
            {l.rating ? <Text style={styles.leadSub}>⭐ {l.rating} ({l.rating_count})</Text> : null}
            <View style={styles.cardFooter}>
              <View style={[styles.badge, l.contacted ? styles.badgeGreen : styles.badgeGray]}>
                <Text style={[styles.badgeText, l.contacted ? styles.badgeTextGreen : styles.badgeTextGray]}>{l.contacted ? 'Contacted' : 'Not contacted'}</Text>
              </View>
              <TouchableOpacity onPress={() => toggleContacted(l)} disabled={busyId === l.id} style={styles.smallBtn}>
                <Text style={styles.smallBtnText}>Mark {l.contacted ? 'not contacted' : 'contacted'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        {totalPages > 1 && (
          <View style={styles.pagination}>
            <TouchableOpacity onPress={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} style={[styles.pageBtn, page <= 1 && { opacity: 0.5 }]}>
              <Text style={styles.pageBtnText}>Previous</Text>
            </TouchableOpacity>
            <Text style={styles.pageLabel}>Page {page} of {totalPages}</Text>
            <TouchableOpacity onPress={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} style={[styles.pageBtn, page >= totalPages && { opacity: 0.5 }]}>
              <Text style={styles.pageBtnText}>Next</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.md },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm },
  cardTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  subtitle: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2, marginBottom: spacing.sm },
  input: { backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 10, color: colors.textPrimary, fontSize: fontSize.sm },
  row: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, alignItems: 'center' },
  maxPagesInput: { width: 60, textAlign: 'center' },
  primaryBtn: { flex: 1, backgroundColor: colors.bookanizerOrange, borderRadius: radius.md, paddingVertical: 10, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: fontSize.sm },
  resultText: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: spacing.sm, backgroundColor: colors.surfaceMuted, padding: spacing.sm, borderRadius: radius.sm },
  chipRow: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm },
  chip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted },
  chipText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
  totalText: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.sm },
  empty: { textAlign: 'center', color: colors.textSecondary, fontSize: fontSize.sm, paddingVertical: spacing.xl },
  leadName: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  leadSub: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  badge: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: radius.sm },
  badgeGreen: { backgroundColor: colors.successBg },
  badgeGray: { backgroundColor: colors.surfaceMuted },
  badgeText: { fontSize: 10, fontWeight: '700' },
  badgeTextGreen: { color: colors.success },
  badgeTextGray: { color: colors.textTertiary },
  smallBtn: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 10 },
  smallBtnText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
  pagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md, marginTop: spacing.md },
  pageBtn: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 12 },
  pageBtnText: { fontSize: fontSize.xs, color: colors.textPrimary, fontWeight: '600' },
  pageLabel: { fontSize: fontSize.xs, color: colors.textSecondary },
});
