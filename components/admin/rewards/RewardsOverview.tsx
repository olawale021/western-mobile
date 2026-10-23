import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { adminApi, RewardsSettings, RewardsSummary } from '../../../services/api';
import { Card, Pill, Row } from '../marketplace/MarketplaceShell';
import { StatGridCard } from '../StatGridCard';
import { fmtBP, fmtDay, fmtSignedBP, errMsg, Notice, OverviewSkeleton, SectionTitle, typeLabel } from './RewardsShared';
import { fontSize, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

export const RewardsOverview: React.FC<{ reloadKey: number; onDone: () => void }> = ({ reloadKey, onDone }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [summary, setSummary] = useState<RewardsSummary | null>(null);
  const [settings, setSettings] = useState<RewardsSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [s, cfg] = await Promise.all([adminApi.getRewardsSummary(), adminApi.getRewardsSettings()]);
      if (s.success && s.data) setSummary(s.data);
      else setError(s.message || 'Could not load rewards summary');
      if (cfg.success && cfg.data) setSettings(cfg.data);
    } catch (err) {
      setError(errMsg(err, 'Could not load rewards summary'));
    } finally {
      onDone();
    }
  }, [onDone]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const byType = useMemo(() => {
    const entries = Object.entries(summary?.last_30_days_by_type || {});
    return entries.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  }, [summary]);
  const issued = byType.reduce((n, [, v]) => (v > 0 ? n + v : n), 0);
  const used = byType.reduce((n, [, v]) => (v < 0 ? n + v : n), 0);

  if (!summary && !error) return <OverviewSkeleton />;

  return (
    <View style={{ gap: spacing.md }}>
      {!!error && <Notice tone="danger" text={error} icon="alert-circle-outline" />}
      {settings && (
        <View style={styles.statusRow}>
          <Pill label={settings.enabled ? 'Bookanizer Points is ON' : 'Bookanizer Points is OFF'} tone={settings.enabled ? 'success' : 'danger'} />
          <Text style={styles.statusText}>
            Milestones count from {settings.milestones_count_from ? fmtDay(settings.milestones_count_from) : 'all history'}
          </Text>
        </View>
      )}
      {summary && (
        <>
          <StatGridCard label="Outstanding BP (all users)" value={fmtBP(summary.outstanding.total)} subline={`≈ ₦${Math.round(summary.outstanding.total).toLocaleString('en-NG')} liability`} accent="yellow" />
          <View style={styles.gridRow}>
            <StatGridCard label="Clients hold" value={fmtBP(summary.outstanding.clients)} />
            <StatGridCard label="Beauticians hold" value={fmtBP(summary.outstanding.beauticians)} accent="green" />
          </View>

          <SectionTitle title="Last 30 days" hint="Net points moved per transaction type." />
          <View style={styles.gridRow}>
            <StatGridCard label="Issued" value={fmtSignedBP(issued)} accent="green" />
            <StatGridCard label="Used / withdrawn" value={fmtSignedBP(used)} accent="red" />
          </View>
          <Card>
            {byType.length === 0 ? (
              <Text style={styles.empty}>No points activity in the last 30 days.</Text>
            ) : (
              byType.map(([type, pts]) => (
                <Row
                  key={type}
                  label={typeLabel(type) + (type === 'referee_bonus' ? ' (referee)' : type === 'redemption' ? ' (redemption)' : '')}
                  value={
                    <Text style={[styles.pts, { color: pts > 0 ? colors.success : pts < 0 ? colors.danger : colors.textPrimary }]}>
                      {fmtSignedBP(pts)}
                    </Text>
                  }
                />
              ))
            )}
          </Card>
        </>
      )}
    </View>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    gridRow: { flexDirection: 'row', gap: spacing.md },
    statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
    statusText: { fontSize: fontSize.xs, color: colors.textSecondary },
    pts: { fontSize: fontSize.sm, fontWeight: '700' },
    empty: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.md },
  });
