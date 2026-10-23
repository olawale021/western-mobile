import React, { useCallback, useMemo, useState } from 'react';
import { MarketplaceShell, Chips } from '../../components/admin/marketplace/MarketplaceShell';
import { RewardsOverview } from '../../components/admin/rewards/RewardsOverview';
import { RewardsSettingsForm } from '../../components/admin/rewards/RewardsSettingsForm';
import { RewardsHistory, HistoryUserFilter } from '../../components/admin/rewards/RewardsHistory';
import { RewardsAdjust } from '../../components/admin/rewards/RewardsAdjust';
import { RewardsBackfill } from '../../components/admin/rewards/RewardsBackfill';
import { useAuth } from '../../contexts/AuthContext';

type Segment = 'overview' | 'settings' | 'history' | 'adjust' | 'backfill';

/**
 * Bookanizer Points (BP) admin — mirrors /api/admin/rewards/*.
 * Everyone with admin access can view; settings changes, point adjustments
 * and milestone backfills are super-admin only (server enforces the same).
 */
export default function RewardsScreen() {
  const { isSuperAdmin } = useAuth();
  const [segment, setSegment] = useState<Segment>('overview');
  const [reloadKey, setReloadKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [historyUser, setHistoryUser] = useState<HistoryUserFilter | null>(null);

  const segments = useMemo(
    () => [
      { key: 'overview', label: 'Overview' },
      { key: 'settings', label: 'Settings' },
      { key: 'history', label: 'History' },
      ...(isSuperAdmin
        ? [
            { key: 'adjust', label: 'Adjust' },
            { key: 'backfill', label: 'Backfill' },
          ]
        : []),
    ],
    [isSuperAdmin]
  );

  const onDone = useCallback(() => setRefreshing(false), []);
  const onRefresh = () => {
    setRefreshing(true);
    setReloadKey((k) => k + 1);
  };
  const viewHistory = (f: HistoryUserFilter) => {
    setHistoryUser(f);
    setSegment('history');
  };

  return (
    <MarketplaceShell title="Rewards" refreshing={refreshing} onRefresh={segment === 'adjust' ? undefined : onRefresh}>
      <Chips options={segments} value={segment} onChange={(k) => setSegment(k as Segment)} />
      {segment === 'overview' && <RewardsOverview reloadKey={reloadKey} onDone={onDone} />}
      {segment === 'settings' && <RewardsSettingsForm reloadKey={reloadKey} onDone={onDone} canEdit={isSuperAdmin} />}
      {segment === 'history' && (
        <RewardsHistory reloadKey={reloadKey} onDone={onDone} userFilter={historyUser} onClearUserFilter={() => setHistoryUser(null)} />
      )}
      {segment === 'adjust' && isSuperAdmin && <RewardsAdjust onViewHistory={viewHistory} />}
      {segment === 'backfill' && isSuperAdmin && <RewardsBackfill reloadKey={reloadKey} onDone={onDone} />}
    </MarketplaceShell>
  );
}
