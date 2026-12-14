import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { OrgAvatar, OrgButton, Pill } from '../../../components/admin/organizations/OrgUi';
import {
  ApproveRequestModal,
  AttachBranchModal,
  CreateBranchModal,
  EditBranchModal,
  EditOrganizationModal,
  InviteMemberModal,
  ReasonModal,
} from '../../../components/admin/organizations/OrgModals';
import { OrgVerificationsCard } from '../../../components/admin/organizations/OrgVerificationsCard';
import { SkeletonBlock } from '../../../components/shared/Skeleton';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useAuth } from '../../../contexts/AuthContext';
import { useTheme } from '../../../contexts/ThemeContext';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { OrgResult, orgAdminApi } from '../../../services/orgAdmin';
import {
  AdminBranchRequest,
  MEMBER_STATUS_LABEL,
  OrgBranch,
  OrgDetail,
  OrgMember,
  REQUEST_STATUS_LABEL,
  ROLE_LABEL,
  branchLabel,
  fmtDay,
  memberTone,
  requestTone,
} from '../../../types/organizations';

/** Mirrors the admin web page /admin/organizations/[organizationId]. */

type Tab = 'branches' | 'requests' | 'members' | 'details';
type Notice = { tone: 'ok' | 'warn' | 'err'; text: string };

const WEB_BASE = 'https://bookanizer.com';

const confirm = (title: string, message: string, action: string, onYes: () => void, destructive = false) =>
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: destructive ? 'destructive' : 'default', onPress: onYes },
  ]);

export default function OrganizationDetailScreen() {
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: string }>();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { isSuperAdmin } = useAuth();

  const [org, setOrg] = useState<OrgDetail | null>(null);
  const [requests, setRequests] = useState<AdminBranchRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('branches');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [editBranch, setEditBranch] = useState<OrgBranch | null>(null);
  const [inviting, setInviting] = useState(false);
  const [approving, setApproving] = useState<AdminBranchRequest | null>(null);
  const [declining, setDeclining] = useState<AdminBranchRequest | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const [r, rq] = await Promise.all([orgAdminApi.get(id), orgAdminApi.requests(id)]);
    if (r.success && r.data) { setOrg(r.data); setError(null); } else setError(r.message || 'Could not load this organization');
    if (rq.success && rq.data) setRequests(rq.data);
    setLoading(false);
    setRefreshing(false);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const pendingRequests = requests.filter((q) => q.status === 'pending');

  // Land on the requests tab when opened from a pending request.
  useEffect(() => {
    if (tabParam === 'requests' && pendingRequests.length) setTab('requests');
  }, [tabParam, pendingRequests.length]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  const refresh = () => load();
  const done = (text: string, tone: Notice['tone'] = 'ok') => { setNotice({ tone, text }); refresh(); };

  const run = async (key: string, fn: () => Promise<OrgResult>, okText: string) => {
    setBusy(key);
    const r = await fn();
    setBusy(null);
    if (!r.success) { setNotice({ tone: 'err', text: r.message || 'Something went wrong' }); return; }
    done(okText);
  };

  const onPullRefresh = () => { setRefreshing(true); setReloadKey((k) => k + 1); load(); };

  if (loading) {
    return (
      <View style={styles.container}>
        <AdminHeader />
        <ScrollView contentContainerStyle={styles.scroll}>
          <SkeletonBlock width={110} height={14} />
          <View style={styles.headRow}>
            <SkeletonBlock width={64} height={64} borderRadius={radius.pill} />
            <View style={{ flex: 1, gap: spacing.sm }}>
              <SkeletonBlock width="70%" height={22} />
              <SkeletonBlock width="50%" height={13} />
            </View>
          </View>
          <View style={styles.statGrid}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={styles.statCard}>
                <SkeletonBlock width="60%" height={12} />
                <SkeletonBlock width="40%" height={22} style={{ marginTop: spacing.sm }} />
              </View>
            ))}
          </View>
          <SkeletonBlock height={120} borderRadius={radius.lg} />
          <View style={styles.tabs}>
            {[0, 1, 2].map((i) => <SkeletonBlock key={i} width={80} height={16} />)}
          </View>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={styles.card}>
              <View style={styles.cardTop}>
                <SkeletonBlock width={36} height={36} borderRadius={radius.pill} />
                <View style={{ flex: 1, gap: 6 }}>
                  <SkeletonBlock width="55%" height={14} />
                  <SkeletonBlock width="35%" height={11} />
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  }

  if (error || !org) {
    return (
      <View style={styles.container}>
        <AdminHeader />
        <ScrollView contentContainerStyle={styles.scroll}>
          <BackLink styles={styles} />
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Couldn’t open this organization</Text>
            <Text style={styles.emptyBody}>{error || 'Not found'}</Text>
            <OrgButton label="Try again" onPress={() => { setLoading(true); load(); }} />
          </View>
        </ScrollView>
      </View>
    );
  }

  const suspended = org.status === 'suspended';
  const activeMembers = org.members.filter((m) => m.status === 'active').length;
  const pendingInvites = org.members.filter((m) => m.status === 'invited').length;
  const owner = org.members.find((m) => m.role === 'org_owner' && m.status !== 'revoked');
  const branchName = (bid: string) => {
    const b = org.branches.find((x) => x.vendor_id === bid);
    return b ? branchLabel(b) : 'Removed branch';
  };

  const toggleOrgStatus = () =>
    suspended
      ? confirm('Reactivate organization?', `Reactivate ${org.name}? Its organization logins will work again.`, 'Reactivate', () =>
          run('org-status', () => orgAdminApi.update(org.organization_id, { status: 'active' }), 'Organization reactivated'))
      : confirm(
          'Suspend organization?',
          `Suspend ${org.name}?\n\nNobody will be able to sign in with an Organization login and the branches lose organization Premium. Branch logins and bookings are not affected.`,
          'Suspend',
          () => run('org-status', () => orgAdminApi.update(org.organization_id, { status: 'suspended' }), 'Organization suspended'),
          true
        );

  const toggleVerified = () => {
    const next = !org.is_verified;
    confirm(
      next ? 'Mark as verified?' : 'Remove verification?',
      next
        ? `Mark ${org.name} as verified?\n\nConfirm you've checked the business (e.g. CAC registration and the owner's ID). Every branch shows the verified badge and none of them is asked to verify.`
        : `Remove verification from ${org.name}?\n\nIts branches lose the verified badge (except a branch that verified its own identity before joining).`,
      next ? 'Mark verified' : 'Remove',
      () => run('org-verify', () => orgAdminApi.update(org.organization_id, { is_verified: next }), next ? 'Organization verified. All branches now show as verified.' : 'Verification removed'),
      !next
    );
  };

  const detach = (b: OrgBranch) =>
    confirm(
      'Remove branch?',
      `Remove ${branchLabel(b)} from ${org.name}?\n\nThe account becomes an independent beautician again: it keeps its login, services, bookings and wallet, goes back to its own plan, and the organization can no longer manage it.`,
      'Remove',
      () => run(`detach-${b.vendor_id}`, () => orgAdminApi.detachBranch(org.organization_id, b.vendor_id), `${branchLabel(b)} removed from the organization`),
      true
    );

  const setMember = (m: OrgMember, status: 'active' | 'suspended' | 'revoked') => {
    const who = m.full_name || m.email;
    const msg =
      status === 'revoked'
        ? m.status === 'invited' ? `Cancel the invite for ${who}?` : `Remove ${who} from ${org.name}? They will lose access straight away.`
        : status === 'suspended' ? `Suspend ${who}? They won’t be able to sign in until reactivated.` : `Reactivate ${who}?`;
    const ok =
      status === 'revoked' ? (m.status === 'invited' ? 'Invite cancelled' : `${who} removed`) : status === 'suspended' ? `${who} suspended` : `${who} reactivated`;
    const action = status === 'revoked' ? (m.status === 'invited' ? 'Cancel invite' : 'Remove') : status === 'suspended' ? 'Suspend' : 'Reactivate';
    confirm(action, msg, action, () => run(`member-${m.member_id}`, () => orgAdminApi.setMemberStatus(org.organization_id, m.member_id, status), ok), status !== 'active');
  };

  const resend = (m: OrgMember) =>
    run(
      `resend-${m.member_id}`,
      async () => {
        const r = await orgAdminApi.resendInvite(org.organization_id, m.member_id);
        if (r.success && r.data && !r.data.invite_link_sent) return { success: false, message: 'A new invite link was made but the email failed to send. Try again.' };
        return r;
      },
      `New invite sent to ${m.email}`
    );

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: 'branches', label: 'Branches', count: org.branches.length },
    { key: 'requests', label: 'Branch requests', count: pendingRequests.length || undefined },
    { key: 'members', label: 'Organization logins', count: org.members.length },
    { key: 'details', label: 'Details' },
  ];

  const branchButtons = (
    <View style={styles.btnRow}>
      <OrgButton small label="Add existing beautician" disabled={suspended} onPress={() => setAttaching(true)} />
      <OrgButton small kind="primary" label="+ Create branch login" disabled={suspended} onPress={() => setCreatingBranch(true)} />
    </View>
  );

  return (
    <View style={styles.container}>
      <AdminHeader />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onPullRefresh} tintColor={colors.bookanizerOrange} />}
      >
        <BackLink styles={styles} />

        {/* Header */}
        <View style={styles.headRow}>
          <OrgAvatar name={org.name} logo={org.logo_url} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{org.name}</Text>
            <View style={styles.pills}>
              <Pill tone={suspended ? 'red' : 'green'} label={suspended ? 'Suspended' : 'Active'} />
              {org.is_verified && <Pill tone="blue" label="Verified" />}
            </View>
            <Text style={styles.meta}>
              {[org.category, [org.city, org.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || 'No category or location yet'}
            </Text>
            <TouchableOpacity onPress={() => Linking.openURL(`${WEB_BASE}/book/${org.slug}`)}>
              <Text style={styles.link}>bookanizer.com/book/{org.slug}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {isSuperAdmin && (
          <View style={styles.btnRow}>
            <OrgButton small kind="primary" label={owner ? '+ Invite' : '+ Invite owner'} disabled={suspended} onPress={() => setInviting(true)} />
            <OrgButton small label="Edit details" onPress={() => setEditing(true)} />
            <OrgButton small label={org.is_verified ? 'Remove verification' : 'Mark verified'} busy={busy === 'org-verify'} onPress={toggleVerified} />
            <OrgButton small kind={suspended ? 'outline' : 'danger'} label={suspended ? 'Reactivate' : 'Suspend'} busy={busy === 'org-status'} onPress={toggleOrgStatus} />
          </View>
        )}

        {suspended && (
          <View style={[styles.banner, styles.bannerErr]}>
            <Text style={styles.bannerErrText}>
              This organization is suspended. Organization logins are blocked and branches don’t get organization Premium. Branch logins still work.
            </Text>
          </View>
        )}
        {notice && (
          <View style={[styles.banner, notice.tone === 'ok' ? styles.bannerOk : notice.tone === 'warn' ? styles.bannerWarn : styles.bannerErr]}>
            <Text style={notice.tone === 'ok' ? styles.bannerOkText : notice.tone === 'warn' ? styles.bannerWarnText : styles.bannerErrText}>{notice.text}</Text>
          </View>
        )}

        {/* Stats */}
        <View style={styles.statGrid}>
          <Stat styles={styles} label="Branches" value={org.branches.length} />
          <Stat
            styles={styles}
            label="Organization logins"
            value={activeMembers}
            sub={pendingInvites ? `${pendingInvites} invite${pendingInvites > 1 ? 's' : ''} pending` : undefined}
          />
          {owner || !isSuperAdmin || suspended ? (
            <Stat
              styles={styles}
              label="Owner"
              value={owner ? owner.full_name || owner.email.split('@')[0] : '—'}
              sub={owner ? (owner.status === 'invited' ? 'Invite pending' : owner.email) : 'No owner invited yet'}
            />
          ) : (
            <TouchableOpacity style={[styles.statCard, styles.statCardCta]} onPress={() => setInviting(true)}>
              <Text style={styles.statLabel}>Owner</Text>
              <Text style={[styles.statValue, { color: colors.bookanizerOrange, fontSize: fontSize.md }]}>+ Invite owner</Text>
              <Text style={styles.statSub}>They’ll get an email to set up their login</Text>
            </TouchableOpacity>
          )}
          <Stat styles={styles} label="Created" value={fmtDay(org.created_at)} />
        </View>

        {/* Setup hint */}
        {isSuperAdmin && (org.branches.length === 0 || !owner) && (
          <View style={styles.setupBox}>
            <Text style={styles.setupTitle}>Finish setting up</Text>
            {org.branches.length === 0 && (
              <View style={{ gap: spacing.sm }}>
                <Text style={styles.setupText}>Add the first branch: link the owner’s existing beautician account, or create a new branch login.</Text>
                {!suspended && branchButtons}
              </View>
            )}
            {!owner && (
              <View style={{ gap: spacing.sm }}>
                <Text style={styles.setupText}>Invite the owner so they can sign in with the Organization login.</Text>
                {!suspended && <OrgButton small kind="primary" label="+ Invite owner" onPress={() => setInviting(true)} style={{ alignSelf: 'flex-start' }} />}
              </View>
            )}
          </View>
        )}

        {pendingRequests.length > 0 && tab !== 'requests' && (
          <TouchableOpacity style={[styles.banner, styles.bannerWarn]} onPress={() => setTab('requests')}>
            <Text style={styles.bannerWarnText}>
              {pendingRequests.length} branch {pendingRequests.length === 1 ? 'request is' : 'requests are'} waiting for setup.{' '}
              <Text style={{ fontWeight: '700', textDecorationLine: 'underline' }}>Review</Text>
            </Text>
          </TouchableOpacity>
        )}

        <OrgVerificationsCard
          organizationId={org.organization_id}
          organizationName={org.name}
          canEdit={isSuperAdmin}
          reloadKey={reloadKey}
          onChanged={refresh}
        />

        {/* Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {tabs.map((t) => (
            <TouchableOpacity key={t.key} onPress={() => setTab(t.key)} style={[styles.tab, tab === t.key && styles.tabOn]}>
              <Text style={[styles.tabText, tab === t.key && styles.tabTextOn]}>
                {t.label}
                {t.count !== undefined ? <Text style={styles.tabCount}> {t.count}</Text> : null}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Branches */}
        {tab === 'branches' && (
          <View style={{ gap: spacing.md }}>
            {isSuperAdmin && org.branches.length > 0 && branchButtons}
            {org.branches.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No branches yet</Text>
                <Text style={styles.emptyBody}>
                  Each branch is a beautician account with its own login, bookings and wallet. The organization controls its services, prices and withdrawals.
                </Text>
                {isSuperAdmin && !suspended && branchButtons}
              </View>
            ) : (
              org.branches.map((b) => (
                <View key={b.vendor_id} style={styles.card}>
                  <TouchableOpacity
                    style={styles.cardTop}
                    activeOpacity={0.7}
                    onPress={() => router.push({ pathname: '/(bookanizer)/beauticians/[id]', params: { id: b.vendor_id } })}
                  >
                    <OrgAvatar name={branchLabel(b)} logo={b.profile_picture} size={36} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name} numberOfLines={1}>{branchLabel(b)}</Text>
                      <Text style={styles.meta} numberOfLines={1}>
                        {b.business_name}{b.profile_slug ? ` · /book/${b.profile_slug}` : ''}
                      </Text>
                    </View>
                    <Pill tone={b.status === 'active' ? 'green' : b.status === 'pending' ? 'amber' : 'red'} label={b.status} />
                  </TouchableOpacity>
                  <Text style={styles.meta}>{[b.email, b.phone_number].filter(Boolean).join(' · ') || '—'}</Text>
                  <Text style={styles.meta}>
                    {[b.branch_city, b.branch_state].filter(Boolean).join(', ') || b.location || '—'} · Plan:{' '}
                    <Text style={{ textTransform: 'capitalize' }}>{b.current_plan || '—'}</Text> · Joined {fmtDay(b.joined_organization_at)}
                  </Text>
                  {isSuperAdmin && (
                    <View style={styles.btnRow}>
                      <OrgButton small label="Edit" onPress={() => setEditBranch(b)} />
                      <OrgButton small label="Remove" busy={busy === `detach-${b.vendor_id}`} onPress={() => detach(b)} />
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        )}

        {/* Branch requests */}
        {tab === 'requests' && (
          <View style={{ gap: spacing.md }}>
            <Text style={styles.meta}>
              New locations the organization asked for. Approving creates the branch (or links an existing account) and emails the person who asked.
            </Text>
            {requests.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No branch requests</Text>
                <Text style={styles.emptyBody}>When the organization asks for a new branch from their dashboard, it shows up here.</Text>
              </View>
            ) : (
              requests.map((q) => (
                <View key={q.request_id} style={styles.card}>
                  <View style={styles.pills}>
                    <Text style={styles.name}>{q.branch_name}</Text>
                    <Pill tone={requestTone(q.status)} label={REQUEST_STATUS_LABEL[q.status]} />
                  </View>
                  <Text style={styles.meta}>{[q.address, q.city, q.state].filter(Boolean).join(', ') || 'No address given'}</Text>
                  <Text style={styles.meta}>
                    {[
                      q.phone_number,
                      q.login_email && `Login: ${q.login_email}`,
                      q.manager_name && `Manager: ${q.manager_name}`,
                      q.opening_date && `Opens ${fmtDay(q.opening_date)}`,
                    ].filter(Boolean).join(' · ') || '—'}
                  </Text>
                  {q.notes ? <Text style={styles.notes}>{q.notes}</Text> : null}
                  <Text style={styles.meta}>
                    Requested {fmtDay(q.created_at)} by {q.requested_by_name || 'the organization'}
                    {q.handled_at ? ` · Handled ${fmtDay(q.handled_at)}` : ''}
                  </Text>
                  {q.admin_note && q.status !== 'pending' ? <Text style={styles.meta}>Note sent: {q.admin_note}</Text> : null}
                  {isSuperAdmin && q.status === 'pending' && (
                    <View style={styles.btnRow}>
                      <OrgButton small label="Decline" disabled={suspended} busy={busy === `decline-${q.request_id}`} onPress={() => setDeclining(q)} />
                      <OrgButton small kind="primary" label="Set up branch" disabled={suspended} onPress={() => setApproving(q)} />
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        )}

        {/* Members */}
        {tab === 'members' && (
          <View style={{ gap: spacing.md }}>
            <Text style={styles.meta}>
              People who sign in with the Organization option to manage all (or some) branches. Branch staff keep using their branch login.
            </Text>
            {isSuperAdmin && org.members.length > 0 && (
              <OrgButton small kind="primary" label="+ Invite" disabled={suspended} onPress={() => setInviting(true)} style={{ alignSelf: 'flex-end' }} />
            )}
            {org.members.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No organization logins yet</Text>
                <Text style={styles.emptyBody}>
                  Invite the owner first. They’ll get an email to set up their login, and can then invite their own admins and managers.
                </Text>
                {isSuperAdmin && !suspended && <OrgButton small kind="primary" label="+ Invite owner" onPress={() => setInviting(true)} />}
              </View>
            ) : (
              org.members.map((m) => {
                const expired = m.status === 'invited' && !!m.invite_expires_at && new Date(m.invite_expires_at).getTime() < Date.now();
                const isBusy = busy === `member-${m.member_id}` || busy === `resend-${m.member_id}`;
                return (
                  <View key={m.member_id} style={styles.card}>
                    <View style={styles.cardTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.name} numberOfLines={1}>{m.full_name || '—'}</Text>
                        <Text style={styles.meta} numberOfLines={1}>{m.email}</Text>
                      </View>
                      <Pill tone={expired ? 'red' : memberTone(m.status)} label={expired ? 'Invite expired' : MEMBER_STATUS_LABEL[m.status]} />
                    </View>
                    <Text style={styles.meta}>
                      {ROLE_LABEL[m.role]} ·{' '}
                      {m.role === 'branch_manager' ? (
                        m.branch_ids.length ? m.branch_ids.map(branchName).join(', ') : <Text style={{ color: colors.warning }}>No branches assigned</Text>
                      ) : 'All branches'}
                    </Text>
                    <Text style={styles.meta}>
                      {m.status === 'invited' ? `Invited ${fmtDay(m.created_at)}` : `Last sign-in ${fmtDay(m.last_sign_in_at)}`}
                    </Text>
                    {isSuperAdmin && (
                      <View style={styles.btnRow}>
                        {m.status === 'invited' && (
                          <OrgButton small label="Resend invite" busy={busy === `resend-${m.member_id}`} disabled={isBusy} onPress={() => resend(m)} />
                        )}
                        {m.status === 'active' && <OrgButton small label="Suspend" disabled={isBusy} onPress={() => setMember(m, 'suspended')} />}
                        {m.status === 'suspended' && <OrgButton small label="Reactivate" disabled={isBusy} onPress={() => setMember(m, 'active')} />}
                        {m.status !== 'revoked' && (
                          <OrgButton small label={m.status === 'invited' ? 'Cancel invite' : 'Remove'} disabled={isBusy} onPress={() => setMember(m, 'revoked')} />
                        )}
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* Details */}
        {tab === 'details' && (
          <View style={{ gap: spacing.md }}>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Business details</Text>
              {([
                ['Email', org.email],
                ['Phone', org.phone_number],
                ['Website', org.website],
                ['Instagram', org.instagram],
                ['Head office', org.address],
                ['City', org.city],
                ['State', org.state],
                ['Booking link', `bookanizer.com/book/${org.slug}`],
              ] as [string, string | null][]).map(([k, v]) => (
                <View key={k} style={styles.dlRow}>
                  <Text style={styles.dt}>{k}</Text>
                  <Text style={styles.dd} selectable>{v || '—'}</Text>
                </View>
              ))}
            </View>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>About</Text>
              <Text style={styles.body}>{org.about || 'Nothing added yet.'}</Text>
            </View>
            <View style={[styles.card, { backgroundColor: colors.warningBg, borderColor: colors.warning }]}>
              <Text style={styles.sectionTitle}>Internal notes</Text>
              <Text style={styles.body}>{org.notes || 'No notes.'}</Text>
              <Text style={styles.meta}>Only Bookanizer admins see this.</Text>
            </View>
          </View>
        )}
      </ScrollView>

      <EditOrganizationModal org={org} visible={editing} onClose={() => setEditing(false)} onSaved={() => done('Details saved')} />
      <AttachBranchModal
        orgId={org.organization_id}
        visible={attaching}
        onClose={() => setAttaching(false)}
        onSaved={() => { setTab('branches'); done('Branch added'); }}
      />
      <CreateBranchModal
        orgId={org.organization_id}
        orgName={org.name}
        visible={creatingBranch}
        onClose={() => setCreatingBranch(false)}
        onSaved={() => { setTab('branches'); done('Branch login created. Share the email and temporary password with the branch.'); }}
      />
      <EditBranchModal orgId={org.organization_id} branch={editBranch} onClose={() => setEditBranch(null)} onSaved={() => done('Branch updated')} />
      <InviteMemberModal
        org={org}
        visible={inviting}
        onClose={() => setInviting(false)}
        onSaved={(sent) => {
          setTab('members');
          done(sent ? 'Invite sent' : 'Invite created, but the email failed to send. Use “Resend invite”.', sent ? 'ok' : 'warn');
        }}
      />
      <ApproveRequestModal
        orgId={org.organization_id}
        orgName={org.name}
        request={approving}
        onClose={() => setApproving(null)}
        onSaved={(name) => done(`${name} is set up and the organization was emailed. Share the temporary password privately.`)}
      />
      <ReasonModal
        visible={!!declining}
        title={`Decline “${declining?.branch_name ?? ''}”`}
        message={`Write a short note for ${org.name} explaining why. It’s emailed to them.`}
        submitLabel="Decline request"
        onClose={() => setDeclining(null)}
        onSubmit={async (note) => {
          const q = declining!;
          setBusy(`decline-${q.request_id}`);
          const r = await orgAdminApi.declineRequest(org.organization_id, q.request_id, note);
          setBusy(null);
          if (!r.success) return r.message || 'Could not decline the request';
          done('Request declined and the organization was emailed');
          return null;
        }}
      />
    </View>
  );
}

type Styles = ReturnType<typeof createStyles>;

const BackLink: React.FC<{ styles: Styles }> = ({ styles }) => (
  <TouchableOpacity
    onPress={() => (router.canGoBack() ? router.back() : router.replace('/(bookanizer)/organizations'))}
    style={styles.back}
    hitSlop={8}
  >
    <Ionicons name="chevron-back" size={16} style={styles.backText} />
    <Text style={styles.backText}>Organizations</Text>
  </TouchableOpacity>
);

const Stat: React.FC<{ styles: Styles; label: string; value: string | number; sub?: string }> = ({ styles, label, value, sub }) => (
  <View style={styles.statCard}>
    <Text style={styles.statLabel}>{label}</Text>
    <Text style={styles.statValue} numberOfLines={1}>{value}</Text>
    {sub ? <Text style={styles.statSub} numberOfLines={1}>{sub}</Text> : null}
  </View>
);

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
    back: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' },
    backText: { fontSize: fontSize.sm, color: colors.textSecondary },
    headRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.textPrimary },
    pills: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap', marginTop: 4 },
    meta: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2, lineHeight: 16 },
    link: { fontSize: fontSize.xs, color: colors.bookanizerOrange, marginTop: 2 },
    btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    banner: { borderRadius: radius.md, padding: spacing.md, borderWidth: 1 },
    bannerOk: { backgroundColor: colors.successBg, borderColor: colors.success },
    bannerOkText: { color: colors.success, fontSize: fontSize.sm },
    bannerWarn: { backgroundColor: colors.warningBg, borderColor: colors.warning },
    bannerWarnText: { color: colors.textPrimary, fontSize: fontSize.sm },
    bannerErr: { backgroundColor: colors.dangerBg, borderColor: colors.danger },
    bannerErrText: { color: colors.danger, fontSize: fontSize.sm },
    statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    statCard: { width: '48.5%', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md },
    statCardCta: { borderStyle: 'dashed', borderColor: colors.bookanizerOrange },
    statLabel: { fontSize: fontSize.xs, color: colors.textSecondary },
    statValue: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary, marginTop: 4 },
    statSub: { fontSize: fontSize.xs, color: colors.textTertiary, marginTop: 2 },
    setupBox: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.bookanizerOrange, padding: spacing.md, gap: spacing.md },
    setupTitle: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
    setupText: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 19 },
    tabs: { flexDirection: 'row', gap: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 0 },
    tab: { paddingBottom: spacing.sm, borderBottomWidth: 2, borderBottomColor: 'transparent' },
    tabOn: { borderBottomColor: colors.bookanizerOrange },
    tabText: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '500' },
    tabTextOn: { color: colors.textPrimary, fontWeight: '700' },
    tabCount: { fontSize: fontSize.xs, color: colors.textTertiary },
    card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.xs },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    name: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
    notes: { fontSize: fontSize.sm, color: colors.textPrimary, backgroundColor: colors.background, borderRadius: radius.sm, padding: spacing.sm },
    emptyCard: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, padding: spacing.xl, alignItems: 'center', gap: spacing.sm },
    emptyTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
    emptyBody: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center', lineHeight: 19 },
    sectionTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.xs },
    body: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 19 },
    dlRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
    dt: { fontSize: fontSize.sm, color: colors.textSecondary },
    dd: { flex: 1, fontSize: fontSize.sm, color: colors.textPrimary, textAlign: 'right' },
  });
