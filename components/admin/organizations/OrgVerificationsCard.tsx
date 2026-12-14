/**
 * Admin → Organization: NIN / CAC checks the organization did itself.
 * Mirrors bookanizer_landing_page/components/admin/organizations/OrgVerifications.tsx.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SkeletonBlock } from '../../shared/Skeleton';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useTheme } from '../../../contexts/ThemeContext';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { orgAdminApi } from '../../../services/orgAdmin';
import {
  OrgVerificationAttempt,
  OrgVerifications,
  VERIFICATION_LABEL,
  fmtDay,
  verificationTone,
} from '../../../types/organizations';
import { OrgButton, Pill } from './OrgUi';
import { ReasonModal } from './OrgModals';

export const OrgVerificationsCard: React.FC<{
  organizationId: string;
  organizationName: string;
  canEdit: boolean;
  /** Bumped by the parent on pull-to-refresh. */
  reloadKey: number;
  onChanged: () => void;
}> = ({ organizationId, organizationName, canEdit, reloadKey, onChanged }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [data, setData] = useState<OrgVerifications | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const [declining, setDeclining] = useState<OrgVerificationAttempt | null>(null);

  const load = useCallback(async () => {
    const r = await orgAdminApi.verifications(organizationId);
    if (r.success && r.data) { setData(r.data); setError(null); } else setError(r.message || 'Could not load verification');
  }, [organizationId]);
  useEffect(() => { load(); }, [load, reloadKey]);

  const check = async (a: OrgVerificationAttempt) => {
    setBusy(a.verification_id); setError(null); setNote(null);
    const r = await orgAdminApi.checkVerification(organizationId, a.verification_id);
    setBusy(null);
    if (!r.success || !r.data) { setError(r.message || 'Something went wrong'); return; }
    setData({ attempts: r.data.attempts, lookup_configured: r.data.lookup_configured });
    setNote(r.data.outcome === 'unchanged' ? `No change yet${r.data.note ? `: ${r.data.note}` : ''}` : `Dojah says: ${r.data.outcome}`);
    onChanged();
  };

  const decide = async (a: OrgVerificationAttempt, decision: 'verified' | 'failed', reason?: string): Promise<string | null> => {
    setBusy(a.verification_id); setError(null); setNote(null);
    const r = await orgAdminApi.decideVerification(organizationId, a.verification_id, decision, reason);
    setBusy(null);
    if (!r.success || !r.data) return r.message || 'Something went wrong';
    setData({ attempts: r.data.attempts, lookup_configured: r.data.lookup_configured });
    onChanged();
    return null;
  };

  const approve = (a: OrgVerificationAttempt) =>
    Alert.alert(
      `Approve ${a.document_type}?`,
      `Approve ${a.document_type} for ${organizationName}?\n\nOnly do this after checking the session in the Dojah dashboard (reference ${a.reference_id}).`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Approve', onPress: async () => { const err = await decide(a, 'verified'); if (err) setError(err); } },
      ]
    );

  const current = (t: 'NIN' | 'CAC') => {
    const mine = data?.attempts.filter((a) => a.document_type === t) || [];
    return mine.find((a) => a.status === 'verified') || mine[0];
  };
  const shown = [current('NIN'), current('CAC')].filter(Boolean) as OrgVerificationAttempt[];
  const older = data?.attempts.filter((a) => !shown.includes(a)) || [];

  const row = (a: OrgVerificationAttempt) => (
    <View key={a.verification_id} style={styles.row}>
      <View style={styles.rowHead}>
        <Text style={styles.rowTitle}>{a.document_type === 'NIN' ? 'Identity (NIN)' : 'Business (CAC)'}</Text>
        <Pill tone={verificationTone(a.status)} label={VERIFICATION_LABEL[a.status]} />
      </View>
      <Text style={styles.meta}>
        {[a.registered_name, a.document_number].filter(Boolean).join(' · ') || 'No details yet'} · {fmtDay(a.reviewed_at || a.submitted_at || a.created_at)}
        {a.reviewed_by ? ` · by ${a.reviewed_by.startsWith('admin:') ? 'an admin' : 'Dojah'}` : ''}
      </Text>
      {a.status === 'failed' && a.failure_reason ? <Text style={[styles.meta, { color: colors.danger }]}>{a.failure_reason}</Text> : null}
      <Text style={styles.ref} selectable>Dojah reference: {a.reference_id}</Text>
      {a.document_file ? (
        <TouchableOpacity onPress={() => Linking.openURL(a.document_file!)}>
          <Text style={styles.link}>View CAC document</Text>
        </TouchableOpacity>
      ) : null}
      {canEdit && a.status !== 'verified' && (
        <View style={styles.actions}>
          {data?.lookup_configured && (a.status === 'pending' || a.status === 'started') && (
            <OrgButton small label="Check with Dojah" busy={busy === a.verification_id} disabled={!!busy} onPress={() => check(a)} />
          )}
          {a.status !== 'started' && <OrgButton small label="Approve" disabled={!!busy} onPress={() => approve(a)} />}
          {a.status === 'pending' && <OrgButton small kind="danger" label="Decline" disabled={!!busy} onPress={() => setDeclining(a)} />}
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Verification</Text>
      <Text style={styles.meta}>The organization is verified automatically once NIN and CAC are both verified. Check that the names match the organization.</Text>
      {error ? <Text style={[styles.meta, { color: colors.danger, marginTop: spacing.sm }]}>{error}</Text> : null}
      {note ? <Text style={[styles.meta, { marginTop: spacing.sm }]}>{note}</Text> : null}
      {data && !data.lookup_configured ? (
        <Text style={[styles.meta, { color: colors.warning, marginTop: spacing.sm }]}>
          This server can’t ask Dojah for results (no secret key), so each submission needs your decision.
        </Text>
      ) : null}
      {!data && !error ? (
        <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
          <SkeletonBlock height={44} />
          <SkeletonBlock height={44} />
        </View>
      ) : null}
      {data && (shown.length ? shown.map(row) : <Text style={[styles.meta, { marginTop: spacing.sm }]}>The organization hasn’t started verification yet.</Text>)}
      {older.length > 0 && (
        <>
          <TouchableOpacity onPress={() => setHistory((h) => !h)} style={{ marginTop: spacing.sm }}>
            <Text style={styles.link}>{history ? 'Hide' : 'Show'} {older.length} earlier {older.length === 1 ? 'attempt' : 'attempts'}</Text>
          </TouchableOpacity>
          {history && older.map(row)}
        </>
      )}

      <ReasonModal
        visible={!!declining}
        title={`Decline ${declining?.document_type ?? ''}`}
        message="Why? The organization will see this."
        submitLabel="Decline"
        minLength={1}
        onClose={() => setDeclining(null)}
        onSubmit={(reason) => decide(declining!, 'failed', reason)}
      />
    </View>
  );
};

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg },
    title: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary, marginBottom: 2 },
    meta: { fontSize: fontSize.xs, color: colors.textSecondary, lineHeight: 16, marginTop: 2 },
    ref: { fontSize: 10, color: colors.textTertiary, marginTop: 2 },
    link: { fontSize: fontSize.xs, color: colors.bookanizerOrange, fontWeight: '600', marginTop: 2 },
    row: { paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider, marginTop: spacing.sm },
    rowHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
    rowTitle: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textPrimary },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  });
