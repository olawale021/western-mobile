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
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatGridCard } from '../../components/admin/StatGridCard';
import { useAuth } from '../../contexts/AuthContext';
import { adminApi } from '../../services/api';
import {
  CronJob,
  LogEntry,
  SecurityDashboard,
  SecurityRange,
  SecurityRecentEvent,
  ServiceCheck,
  ServiceStatus,
  SuspiciousIP,
  SystemHealth,
} from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

const RANGES: SecurityRange[] = ['24h', '7d', '30d'];

const statusTone = (
  colors: AppColors
): Record<ServiceStatus, { bg: string; color: string; label: string }> => ({
  healthy: { bg: colors.successBg, color: colors.success, label: 'Healthy' },
  degraded: { bg: colors.warningBg, color: colors.warning, label: 'Degraded' },
  down: { bg: colors.dangerBg, color: colors.danger, label: 'Down' },
  unknown: { bg: colors.divider, color: colors.textSecondary, label: 'Not Configured' },
});

function formatRelative(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function eventLabel(eventType: string): string {
  return eventType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

type Tab = 'security' | 'system';

type LoginLogStatus = 'all' | 'success' | 'failed' | 'rate_limited' | 'password_reset' | 'otp';

type SecurityLogsParams = {
  title: string;
  status?: LoginLogStatus;
  search?: string;
  category?: string;
};

const openSecurityLogs = ({ title, status, search, category }: SecurityLogsParams) => {
  router.push({
    pathname: '/(bookanizer)/logs',
    params: {
      title,
      ...(status ? { status } : {}),
      ...(search ? { search } : {}),
      ...(category ? { category } : {}),
    },
  });
};

export default function SecurityScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);


  const { isSuperAdmin } = useAuth();

  const [tab, setTab] = useState<Tab>('security');
  const [range, setRange] = useState<SecurityRange>('24h');
  const [dashboard, setDashboard] = useState<SecurityDashboard | null>(null);
  const [health, setHealth] = useState<SystemHealth | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedEvent, setSelectedEvent] = useState<SecurityRecentEvent | null>(null);
  const [selectedLog, setSelectedLog] = useState<LogEntry | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceCheck | null>(null);
  const [selectedCron, setSelectedCron] = useState<CronJob | null>(null);
  const [selectedIp, setSelectedIp] = useState<SuspiciousIP | null>(null);

  const load = useCallback(async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const [dashRes, healthRes] = await Promise.all([
        adminApi.getSecurityDashboard(range),
        adminApi.getSystemHealth(),
      ]);
      if (dashRes.success && dashRes.data) setDashboard(dashRes.data);
      if (healthRes.success && healthRes.data) setHealth(healthRes.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isSuperAdmin, range]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const closeEventDetail = () => {
    setSelectedEvent(null);
    setSelectedLog(null);
    setDetailLoading(false);
  };

  const openEventDetail = async (ev: SecurityRecentEvent) => {
    setSelectedEvent(ev);
    setSelectedLog(null);
    setDetailLoading(true);
    try {
      const search = ev.email || ev.event_type.replace(/_/g, ' ');
      const res = await adminApi.getLogs({ search, page: 1, limit: 50 });
      const full = res.data?.logs.find((log) => log.log_id === ev.log_id);
      if (full) setSelectedLog(full);
    } catch {
      // Show summary fields only when full log fetch fails.
    } finally {
      setDetailLoading(false);
    }
  };

  if (!isSuperAdmin) {
    return (
      <View style={styles.container}>
        <AdminHeader />
        <View style={styles.gateBox}>
          <Ionicons name="lock-closed-outline" size={32} color={colors.textTertiary} />
          <Text style={styles.gateText}>
            Only super admins can access System &amp; Security.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.bookanizerOrange}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>System &amp; Security</Text>

        {/* Tab switch */}
        <View style={styles.tabRow}>
          {(['security', 'system'] as Tab[]).map((t) => (
            <TouchableOpacity
              key={t}
              onPress={() => setTab(t)}
              style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                {t === 'security' ? 'Security' : 'System Health'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {loading ? (
          <View style={styles.emptyBox}>
            <ActivityIndicator color={colors.bookanizerOrange} />
          </View>
        ) : tab === 'security' ? (
          <>
            {/* Range toggle */}
            <View style={styles.rangeRow}>
              {RANGES.map((r) => (
                <TouchableOpacity
                  key={r}
                  onPress={() => setRange(r)}
                  style={[styles.rangePill, range === r && styles.rangePillActive]}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[styles.rangeText, range === r && styles.rangeTextActive]}
                  >
                    {r}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {dashboard && (
              <>
                <Text style={styles.sectionLabel}>Authentication Health</Text>
                <View style={styles.gridRow}>
                  <StatGridCard
                    label="Failed Logins"
                    value={dashboard.metrics.failedLogins}
                    accent="red"
                    onPress={() =>
                      openSecurityLogs({ title: 'Failed Logins', status: 'failed' })
                    }
                  />
                  <StatGridCard
                    label="Successful Logins"
                    value={dashboard.metrics.successfulLogins}
                    accent="green"
                    onPress={() =>
                      openSecurityLogs({ title: 'Successful Logins', status: 'success' })
                    }
                  />
                </View>
                <View style={styles.gridRow}>
                  <StatGridCard
                    label="Password Resets"
                    value={dashboard.metrics.passwordResets}
                    onPress={() =>
                      openSecurityLogs({ title: 'Password Resets', status: 'password_reset' })
                    }
                  />
                  <StatGridCard
                    label="OTP Activity"
                    value={dashboard.metrics.otpActivity}
                    onPress={() => openSecurityLogs({ title: 'OTP Activity', status: 'otp' })}
                  />
                </View>

                <Text style={styles.sectionLabel}>Threat Indicators</Text>
                <View style={styles.gridRow}>
                  <StatGridCard
                    label="Rate Limited"
                    value={dashboard.metrics.rateLimited}
                    accent="yellow"
                    onPress={() =>
                      openSecurityLogs({ title: 'Rate Limited', status: 'rate_limited' })
                    }
                  />
                  <StatGridCard
                    label="Blocked IPs"
                    value={dashboard.metrics.blockedIPs}
                    accent="red"
                    onPress={() =>
                      openSecurityLogs({ title: 'Blocked IPs', status: 'failed' })
                    }
                  />
                </View>
                <View style={styles.gridRow}>
                  <StatGridCard
                    label="Suspicious IPs"
                    value={dashboard.metrics.suspiciousIPs}
                    onPress={() =>
                      openSecurityLogs({ title: 'Suspicious IPs', status: 'failed' })
                    }
                  />
                  <StatGridCard
                    label="Admin Logins"
                    value={dashboard.metrics.adminLogins}
                    onPress={() =>
                      openSecurityLogs({
                        title: 'Admin Logins',
                        category: 'admin',
                        search: 'admin_login',
                      })
                    }
                  />
                </View>

                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionLabel}>Top Suspicious IPs</Text>
                  <TouchableOpacity
                    onPress={() =>
                      openSecurityLogs({ title: 'Failed Login Attempts', status: 'failed' })
                    }
                    hitSlop={8}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.viewAllLink}>View all</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.card}>
                  {dashboard.topSuspiciousIPs.length === 0 ? (
                    <View style={styles.emptyBox}>
                      <Text style={styles.emptyText}>No suspicious IPs detected</Text>
                    </View>
                  ) : (
                    dashboard.topSuspiciousIPs.map((item, i) => (
                      <TouchableOpacity
                        key={item.ip}
                        style={[
                          styles.row,
                          styles.rowPressable,
                          i < dashboard.topSuspiciousIPs.length - 1 && styles.rowBorder,
                        ]}
                        onPress={() => setSelectedIp(item)}
                        activeOpacity={0.7}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.mono} numberOfLines={1}>
                            {item.ip}
                          </Text>
                          <Text style={styles.rowSub}>
                            {item.attempts} failed
                            {item.lastSeen ? ` · ${formatRelative(item.lastSeen)}` : ''}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.pill,
                            {
                              backgroundColor: item.blocked
                                ? colors.dangerBg
                                : colors.warningBg,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.pillText,
                              { color: item.blocked ? colors.danger : colors.warning },
                            ]}
                          >
                            {item.blocked ? 'Blocked' : 'Watching'}
                          </Text>
                        </View>
                        <Ionicons
                          name="chevron-forward"
                          size={16}
                          color={colors.textTertiary}
                        />
                      </TouchableOpacity>
                    ))
                  )}
                </View>

                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionLabel}>Recent Security Events</Text>
                  <TouchableOpacity
                    onPress={() =>
                      openSecurityLogs({ title: 'Security Events', status: 'all' })
                    }
                    hitSlop={8}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.viewAllLink}>View all</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.card}>
                  {dashboard.recentEvents.length === 0 ? (
                    <View style={styles.emptyBox}>
                      <Text style={styles.emptyText}>No security events yet</Text>
                    </View>
                  ) : (
                    dashboard.recentEvents.map((ev, i) => {
                      const dot =
                        ev.status === 'success'
                          ? colors.success
                          : ev.status === 'failed'
                          ? colors.danger
                          : colors.textTertiary;
                      return (
                        <TouchableOpacity
                          key={ev.log_id}
                          style={[
                            styles.row,
                            styles.rowPressable,
                            i < dashboard.recentEvents.length - 1 && styles.rowBorder,
                          ]}
                          onPress={() => openEventDetail(ev)}
                          activeOpacity={0.7}
                        >
                          <View style={[styles.statusDot, { backgroundColor: dot }]} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rowName} numberOfLines={1}>
                              {eventLabel(ev.event_type)}
                            </Text>
                            <Text style={styles.rowSub} numberOfLines={1}>
                              {ev.email || ev.ip || 'Unknown'}
                              {ev.reason ? ` · ${ev.reason}` : ''}
                            </Text>
                          </View>
                          <Text style={styles.rowTime}>{formatRelative(ev.created_at)}</Text>
                          <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={colors.textTertiary}
                          />
                        </TouchableOpacity>
                      );
                    })
                  )}
                </View>
              </>
            )}
          </>
        ) : (
          health && (
            <>
              <TouchableOpacity
                style={[
                  styles.overallBox,
                  { backgroundColor: statusTone(colors)[health.status].bg },
                ]}
                onPress={() =>
                  setSelectedService({
                    name: 'System Overview',
                    status: health.status,
                    configured: true,
                    details: {
                      environment: health.environment,
                      uptime: health.uptime_human,
                      heap_used_mb: health.memory.heap_used_mb,
                      heap_total_mb: health.memory.heap_total_mb,
                      rss_mb: health.memory.rss_mb,
                      checked_at: health.checked_at,
                    },
                  })
                }
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: statusTone(colors)[health.status].color },
                  ]}
                />
                <Text
                  style={[styles.overallText, { color: statusTone(colors)[health.status].color }]}
                >
                  {statusTone(colors)[health.status].label}
                </Text>
                <Text style={styles.overallMeta}>· {health.environment}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
              </TouchableOpacity>

              <View style={styles.gridRow}>
                <StatGridCard
                  label="Uptime"
                  value={health.uptime_human}
                  onPress={() =>
                    setSelectedService({
                      name: 'Server Uptime',
                      status: health.status,
                      configured: true,
                      details: {
                        uptime: health.uptime_human,
                        uptime_seconds: health.uptime_seconds,
                        environment: health.environment,
                      },
                    })
                  }
                />
                <StatGridCard
                  label="Heap (MB)"
                  value={`${health.memory.heap_used_mb}/${health.memory.heap_total_mb}`}
                  onPress={() =>
                    setSelectedService({
                      name: 'Memory Usage',
                      status: health.status,
                      configured: true,
                      details: health.memory,
                    })
                  }
                />
              </View>

              <Text style={styles.sectionLabel}>Services</Text>
              <View style={styles.card}>
                {health.services.map((svc, i) => {
                  const tone = statusTone(colors)[svc.status];
                  return (
                    <TouchableOpacity
                      key={svc.name}
                      style={[
                        styles.row,
                        styles.rowPressable,
                        i < health.services.length - 1 && styles.rowBorder,
                      ]}
                      onPress={() => setSelectedService(svc)}
                      activeOpacity={0.7}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowName}>{svc.name}</Text>
                        {svc.error ? (
                          <Text style={styles.rowSub} numberOfLines={1}>
                            {svc.error}
                          </Text>
                        ) : svc.responseMs != null ? (
                          <Text style={styles.rowSub}>{svc.responseMs}ms</Text>
                        ) : null}
                      </View>
                      <View style={[styles.pill, { backgroundColor: tone.bg }]}>
                        <Text style={[styles.pillText, { color: tone.color }]}>
                          {tone.label}
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.textTertiary}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.sectionLabel}>Cron Jobs</Text>
              <View style={styles.card}>
                {health.cron_jobs.map((job, i) => (
                  <TouchableOpacity
                    key={job.name}
                    style={[
                      styles.row,
                      styles.rowPressable,
                      i < health.cron_jobs.length - 1 && styles.rowBorder,
                    ]}
                    onPress={() => setSelectedCron(job)}
                    activeOpacity={0.7}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowName}>{job.name}</Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {job.schedule} · {job.description}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.pill,
                        {
                          backgroundColor: job.running ? colors.successBg : colors.dangerBg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          { color: job.running ? colors.success : colors.danger },
                        ]}
                      >
                        {job.running ? 'Running' : 'Stopped'}
                      </Text>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.textTertiary}
                    />
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.checkedAt}>
                Checked {formatRelative(health.checked_at)}
              </Text>
            </>
          )
        )}
      </ScrollView>

      <Modal
        visible={!!selectedIp}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedIp(null)}
        statusBarTranslucent
      >
        <Pressable style={styles.modalOverlay} onPress={() => setSelectedIp(null)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            {selectedIp && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Suspicious IP</Text>
                  <TouchableOpacity onPress={() => setSelectedIp(null)} hitSlop={8}>
                    <Ionicons name="close" size={22} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                <DetailField label="IP Address" value={selectedIp.ip} />
                <DetailField label="Failed Attempts" value={String(selectedIp.attempts)} />
                <DetailField
                  label="Last Seen"
                  value={selectedIp.lastSeen ? formatTime(selectedIp.lastSeen) : '—'}
                />
                <DetailField label="Status" value={selectedIp.blocked ? 'Blocked' : 'Watching'} />
                <TouchableOpacity
                  style={styles.viewLogsBtn}
                  onPress={() => {
                    const ip = selectedIp.ip;
                    setSelectedIp(null);
                    openSecurityLogs({ title: `Logs for ${ip}`, search: ip, status: 'failed' });
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.viewLogsBtnText}>View Login Logs</Text>
                </TouchableOpacity>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={!!selectedService}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedService(null)}
        statusBarTranslucent
      >
        <Pressable style={styles.modalOverlay} onPress={() => setSelectedService(null)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            {selectedService && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>{selectedService.name}</Text>
                  <TouchableOpacity onPress={() => setSelectedService(null)} hitSlop={8}>
                    <Ionicons name="close" size={22} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                <DetailField
                  label="Status"
                  value={statusTone(colors)[selectedService.status].label}
                />
                {selectedService.responseMs != null ? (
                  <DetailField label="Response Time" value={`${selectedService.responseMs}ms`} />
                ) : null}
                {selectedService.error ? (
                  <DetailField label="Error" value={selectedService.error} />
                ) : null}
                <Text style={styles.detailFieldLabel}>Details</Text>
                <View style={styles.jsonBox}>
                  <Text style={styles.jsonText}>
                    {JSON.stringify(selectedService.details || {}, null, 2)}
                  </Text>
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={!!selectedCron}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedCron(null)}
        statusBarTranslucent
      >
        <Pressable style={styles.modalOverlay} onPress={() => setSelectedCron(null)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            {selectedCron && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>{selectedCron.name}</Text>
                  <TouchableOpacity onPress={() => setSelectedCron(null)} hitSlop={8}>
                    <Ionicons name="close" size={22} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                <DetailField label="Schedule" value={selectedCron.schedule} />
                <DetailField label="State" value={selectedCron.running ? 'Running' : 'Stopped'} />
                <DetailField label="Description" value={selectedCron.description} />
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={!!selectedEvent}
        transparent
        animationType="fade"
        onRequestClose={closeEventDetail}
        statusBarTranslucent
      >
        <Pressable style={styles.modalOverlay} onPress={closeEventDetail}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            {selectedEvent && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>
                    {eventLabel(selectedEvent.event_type)}
                  </Text>
                  <TouchableOpacity onPress={closeEventDetail} hitSlop={8}>
                    <Ionicons name="close" size={22} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                {detailLoading ? (
                  <View style={styles.modalLoading}>
                    <ActivityIndicator color={colors.bookanizerOrange} />
                  </View>
                ) : (
                  <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
                    {selectedEvent.status ? (
                      <View
                        style={[
                          styles.detailStatusPill,
                          selectedEvent.status === 'success'
                            ? styles.detailStatusSuccess
                            : selectedEvent.status === 'failed'
                              ? styles.detailStatusFailed
                              : styles.detailStatusNeutral,
                        ]}
                      >
                        <Text
                          style={[
                            styles.detailStatusText,
                            selectedEvent.status === 'success'
                              ? styles.detailStatusTextSuccess
                              : selectedEvent.status === 'failed'
                                ? styles.detailStatusTextFailed
                                : styles.detailStatusTextNeutral,
                          ]}
                        >
                          {selectedEvent.status}
                        </Text>
                      </View>
                    ) : null}

                    <DetailField label="When" value={formatTime(selectedEvent.created_at)} />
                    <DetailField
                      label={
                        selectedLog?.entity_type === 'client'
                          ? 'Client Email'
                          : selectedLog?.entity_type === 'vendor'
                            ? 'Vendor Email'
                            : selectedLog?.entity_type === 'admin'
                              ? 'Admin Email'
                              : 'Email'
                      }
                      value={
                        selectedLog?.details?.email ||
                        selectedEvent.email ||
                        '—'
                      }
                    />
                    <DetailField label="IP Address" value={selectedEvent.ip || '—'} />
                    <DetailField label="Reason" value={selectedEvent.reason || '—'} />
                    <DetailField label="Log ID" value={selectedEvent.log_id} />

                    {selectedLog ? (
                      <>
                        <DetailField label="Entity Type" value={selectedLog.entity_type || '—'} />
                        <DetailField label="Entity ID" value={selectedLog.entity_id || '—'} />
                        <Text style={styles.detailFieldLabel}>Full Details</Text>
                        <View style={styles.jsonBox}>
                          <Text style={styles.jsonText}>
                            {selectedLog.details
                              ? JSON.stringify(selectedLog.details, null, 2)
                              : 'No additional details'}
                          </Text>
                        </View>
                      </>
                    ) : null}

                    <TouchableOpacity
                      style={styles.viewLogsBtn}
                      onPress={() => {
                        closeEventDetail();
                        openSecurityLogs({ title: 'Security Events', status: 'all' });
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.viewLogsBtnText}>Open Security Logs</Text>
                    </TouchableOpacity>
                  </ScrollView>
                )}
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const DetailField: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.detailField}>
      <Text style={styles.detailFieldLabel}>{label}</Text>
      <Text style={styles.detailFieldValue}>{value}</Text>
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  title: { fontSize: fontSize.xxl, fontWeight: '700', color: colors.textPrimary },
  gateBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  gateText: { color: colors.textSecondary, fontSize: fontSize.md, textAlign: 'center' },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  tabBtn: { flex: 1, paddingVertical: spacing.md, alignItems: 'center' },
  tabBtnActive: { backgroundColor: colors.bookanizerOrange },
  tabText: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '600' },
  tabTextActive: { color: colors.textInverse },
  rangeRow: { flexDirection: 'row', gap: spacing.sm },
  rangePill: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rangePillActive: { backgroundColor: colors.bookanizerOrange, borderColor: colors.bookanizerOrange },
  rangeText: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '500' },
  rangeTextActive: { color: colors.textInverse, fontWeight: '600' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    textTransform: 'uppercase',
    fontWeight: '700',
    marginTop: spacing.sm,
  },
  viewAllLink: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.bookanizerOrange,
  },
  gridRow: { flexDirection: 'row', gap: spacing.md },
  errorBox: { backgroundColor: colors.dangerBg, borderRadius: radius.md, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm },
  rowPressable: { backgroundColor: colors.surface },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowName: { fontSize: fontSize.md, fontWeight: '600', color: colors.textPrimary },
  rowSub: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  rowTime: { fontSize: fontSize.xs, color: colors.textTertiary },
  mono: { fontSize: fontSize.sm, color: colors.textPrimary, fontFamily: 'Courier' },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  pill: { paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill },
  pillText: { fontSize: fontSize.xs, fontWeight: '600' },
  emptyBox: { padding: spacing.xxl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
  overallBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  overallText: { fontSize: fontSize.md, fontWeight: '700' },
  overallMeta: { fontSize: fontSize.sm, color: colors.textSecondary },
  checkedAt: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  modalTitle: {
    flex: 1,
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.textPrimary,
    paddingRight: spacing.sm,
  },
  modalLoading: { paddingVertical: spacing.xxl, alignItems: 'center' },
  modalScroll: { flexGrow: 0 },
  detailStatusPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    marginBottom: spacing.sm,
  },
  detailStatusSuccess: { backgroundColor: colors.successBg },
  detailStatusFailed: { backgroundColor: colors.dangerBg },
  detailStatusNeutral: { backgroundColor: colors.divider },
  detailStatusText: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'capitalize' },
  detailStatusTextSuccess: { color: colors.success },
  detailStatusTextFailed: { color: colors.danger },
  detailStatusTextNeutral: { color: colors.textSecondary },
  detailField: {
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  detailFieldLabel: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    textTransform: 'uppercase',
    fontWeight: '700',
    marginTop: spacing.sm,
  },
  detailFieldValue: { fontSize: fontSize.sm, color: colors.textPrimary, marginTop: 2 },
  jsonBox: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.xs,
  },
  jsonText: { fontSize: fontSize.xs, color: colors.textSecondary, fontFamily: 'Courier' },
  viewLogsBtn: {
    marginTop: spacing.lg,
    backgroundColor: colors.bookanizerOrange,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  viewLogsBtnText: { color: colors.textInverse, fontSize: fontSize.sm, fontWeight: '700' },
});
