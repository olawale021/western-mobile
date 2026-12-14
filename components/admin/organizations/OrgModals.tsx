/**
 * Forms for Admin → Organizations. Mirrors the admin web
 * (bookanizer_landing_page/components/admin/organizations/OrgModals.tsx).
 */
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { spacing } from '../../../constants/theme';
import { orgAdminApi, type AddressDetails } from '../../../services/orgAdmin';
import {
  AdminBranchRequest,
  AttachableVendor,
  ORG_ROLES,
  OrgBranch,
  OrgDetail,
  OrgRole,
  ROLE_HINT,
  ROLE_LABEL,
  branchBusinessName,
  branchLabel,
  fmtDay,
  isEmail,
  trimmed,
} from '../../../types/organizations';
import { AddressField, ChoiceCard, FormField, FormLabel, FormNote, FormSheet, PasswordField, VendorSearch } from './OrgUi';

type Done = () => void;

// ---------------------------------------------------------------------------
// Create organization
// ---------------------------------------------------------------------------

const EMPTY_ORG = { name: '', category: '', slug: '', email: '', phone_number: '', city: '', state: '', notes: '' };

export const CreateOrganizationModal: React.FC<{ visible: boolean; onClose: Done; onCreated: (id: string) => void }> = ({ visible, onClose, onCreated }) => {
  const [form, setForm] = useState(EMPTY_ORG);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (visible) { setForm(EMPTY_ORG); setError(null); } }, [visible]);
  const bind = (k: keyof typeof EMPTY_ORG) => ({ value: form[k], onChangeText: (t: string) => setForm((f) => ({ ...f, [k]: t })) });

  const submit = async () => {
    if (form.name.trim().length < 2) { setError('Enter the organization name'); return; }
    setSaving(true); setError(null);
    const r = await orgAdminApi.create(trimmed(form));
    setSaving(false);
    if (!r.success || !r.data) { setError(r.message || 'Could not create the organization'); return; }
    onClose();
    onCreated(r.data.organization_id);
  };

  return (
    <FormSheet visible={visible} title="Create organization" onClose={onClose} saving={saving} error={error} submitLabel="Create organization" onSubmit={submit}>
      <FormField label="Organization name *" placeholder="e.g. Oriki Spa" maxLength={150} {...bind('name')} />
      <FormField label="Category" placeholder="e.g. Spa, Salon" maxLength={100} {...bind('category')} />
      <FormField label="Booking link" placeholder="Leave blank to use the name" maxLength={80} autoCapitalize="none" {...bind('slug')} />
      <FormField label="Business email" keyboardType="email-address" autoCapitalize="none" maxLength={255} {...bind('email')} />
      <FormField label="Phone number" keyboardType="phone-pad" maxLength={30} {...bind('phone_number')} />
      <FormField label="City" maxLength={100} {...bind('city')} />
      <FormField label="State" maxLength={100} {...bind('state')} />
      <FormField label="Internal notes" multiline maxLength={4000} placeholder="Only Bookanizer admins see this (deal terms, contact person…)" {...bind('notes')} />
      <FormNote>Next you’ll add branches and invite the owner from the organization page.</FormNote>
    </FormSheet>
  );
};

// ---------------------------------------------------------------------------
// Edit organization details
// ---------------------------------------------------------------------------

const DETAIL_FIELDS = ['name', 'category', 'slug', 'email', 'phone_number', 'website', 'instagram', 'address', 'city', 'state', 'logo_url', 'about', 'notes'] as const;
type DetailKey = (typeof DETAIL_FIELDS)[number];
type DetailForm = Record<DetailKey, string>;

const toForm = (org: OrgDetail): DetailForm => {
  const f = {} as DetailForm;
  for (const k of DETAIL_FIELDS) f[k] = ((org[k] as string | null) ?? '').toString();
  return f;
};

export const EditOrganizationModal: React.FC<{ org: OrgDetail; visible: boolean; onClose: Done; onSaved: Done }> = ({ org, visible, onClose, onSaved }) => {
  const [form, setForm] = useState<DetailForm>(() => toForm(org));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (visible) { setForm(toForm(org)); setError(null); } }, [visible, org]);
  const bind = (k: DetailKey) => ({ value: form[k], onChangeText: (t: string) => setForm((f) => ({ ...f, [k]: t })) });

  const submit = async () => {
    if (form.name.trim().length < 2) { setError('Enter the organization name'); return; }
    // Send only what changed; empty strings clear optional fields.
    const body: Record<string, string | null> = {};
    for (const k of DETAIL_FIELDS) {
      const before = (org[k] as string | null) ?? '';
      const after = form[k].trim();
      if (after !== before) body[k] = after || (k === 'slug' || k === 'name' ? after : null);
    }
    if (!Object.keys(body).length) { onClose(); return; }
    if (body.slug === '') { setError('The booking link can’t be empty'); return; }
    setSaving(true); setError(null);
    const r = await orgAdminApi.update(org.organization_id, body);
    setSaving(false);
    if (!r.success) { setError(r.message || 'Could not save'); return; }
    onSaved();
    onClose();
  };

  return (
    <FormSheet visible={visible} title="Edit organization" onClose={onClose} saving={saving} error={error} submitLabel="Save changes" onSubmit={submit}>
      <FormField label="Organization name *" maxLength={150} {...bind('name')} />
      <FormField label="Category" maxLength={100} {...bind('category')} />
      <FormField label="Booking link" hint={`bookanizer.com/book/${form.slug || '…'}`} maxLength={80} autoCapitalize="none" {...bind('slug')} />
      <FormField label="Business email" keyboardType="email-address" autoCapitalize="none" maxLength={255} {...bind('email')} />
      <FormField label="Phone number" keyboardType="phone-pad" maxLength={30} {...bind('phone_number')} />
      <FormField label="Website" autoCapitalize="none" maxLength={255} {...bind('website')} />
      <FormField label="Instagram" autoCapitalize="none" maxLength={100} {...bind('instagram')} />
      <FormField label="City" maxLength={100} {...bind('city')} />
      <FormField label="State" maxLength={100} {...bind('state')} />
      <FormField label="Head office address" maxLength={500} {...bind('address')} />
      <FormField label="Logo URL" placeholder="https://…" autoCapitalize="none" maxLength={1000} {...bind('logo_url')} />
      <FormField label="About" multiline maxLength={4000} {...bind('about')} />
      <FormField label="Internal notes" hint="Only Bookanizer admins see this." multiline maxLength={4000} {...bind('notes')} />
    </FormSheet>
  );
};

// ---------------------------------------------------------------------------
// Branch name / city / state (shared)
// ---------------------------------------------------------------------------

const EMPTY_BRANCH = { branch_name: '', branch_city: '', branch_state: '' };
type BranchForm = typeof EMPTY_BRANCH;

const BranchFields: React.FC<{ form: BranchForm; setForm: (f: BranchForm) => void; namePlaceholder?: string }> = ({ form, setForm, namePlaceholder }) => (
  <>
    <FormField
      label="Branch name"
      hint="Shown to clients when picking a branch"
      placeholder={namePlaceholder || 'e.g. Lekki'}
      maxLength={150}
      value={form.branch_name}
      onChangeText={(t) => setForm({ ...form, branch_name: t })}
    />
    <View style={{ flexDirection: 'row', gap: spacing.md }}>
      <View style={{ flex: 1 }}>
        <FormField label="City" maxLength={100} value={form.branch_city} onChangeText={(t) => setForm({ ...form, branch_city: t })} />
      </View>
      <View style={{ flex: 1 }}>
        <FormField label="State" maxLength={100} value={form.branch_state} onChangeText={(t) => setForm({ ...form, branch_state: t })} />
      </View>
    </View>
  </>
);

// ---------------------------------------------------------------------------
// Add an existing beautician account as a branch
// ---------------------------------------------------------------------------

export const AttachBranchModal: React.FC<{ orgId: string; visible: boolean; onClose: Done; onSaved: Done }> = ({ orgId, visible, onClose, onSaved }) => {
  const [picked, setPicked] = useState<AttachableVendor | null>(null);
  const [branch, setBranch] = useState<BranchForm>(EMPTY_BRANCH);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (visible) { setPicked(null); setBranch(EMPTY_BRANCH); setError(null); } }, [visible]);

  const submit = async () => {
    if (!picked) { setError('Choose a beautician account'); return; }
    setSaving(true); setError(null);
    const r = await orgAdminApi.attachBranch(orgId, { vendor_id: picked.vendor_id, ...trimmed(branch) });
    setSaving(false);
    if (!r.success) { setError(r.message || 'Could not add the branch'); return; }
    onSaved();
    onClose();
  };

  return (
    <FormSheet visible={visible} title="Add existing beautician as a branch" onClose={onClose} saving={saving} error={error} submitLabel="Add branch" onSubmit={submit}>
      <FormNote>
        Use this when the salon already has a Bookanizer beautician account (for example the owner’s current salon). Its login,
        bookings, reviews and wallet stay as they are. After joining, the organization controls its services, prices and withdrawals.
      </FormNote>
      <VendorSearch picked={picked} onPick={setPicked} />
      <BranchFields form={branch} setForm={setBranch} namePlaceholder={picked?.business_name} />
    </FormSheet>
  );
};

// ---------------------------------------------------------------------------
// Create a brand-new branch login
// ---------------------------------------------------------------------------

const EMPTY_LOGIN = { business_name: '', email: '', password: '', phone_number: '', location: '', first_name: '', last_name: '' };
type LoginForm = typeof EMPTY_LOGIN;

type Pin = { latitude: number; longitude: number } | null;

const pinFrom = (d: AddressDetails): Pin =>
  d.latitude !== null && d.longitude !== null ? { latitude: d.latitude, longitude: d.longitude } : null;

const LoginFields: React.FC<{
  form: LoginForm;
  setForm: React.Dispatch<React.SetStateAction<LoginForm>>;
  businessHint?: string;
  businessPlaceholder?: string;
  /** Typing clears the pin; picking a suggestion sets it. */
  onAddressTyped: () => void;
  onAddressPicked: (d: AddressDetails) => void;
}> = ({ form, setForm, businessHint, businessPlaceholder, onAddressTyped, onAddressPicked }) => {
  const bind = (k: keyof LoginForm) => ({ value: form[k], onChangeText: (t: string) => setForm((f) => ({ ...f, [k]: t })) });
  return (
    <>
      <FormField label="Business name (shown on the booking page) *" hint={businessHint} placeholder={businessPlaceholder} maxLength={150} {...bind('business_name')} />
      <FormField label="Branch login email *" keyboardType="email-address" autoCapitalize="none" autoComplete="off" maxLength={255} {...bind('email')} />
      <PasswordField label="Temporary password *" value={form.password} onChangeText={(t) => setForm((f) => ({ ...f, password: t }))} />
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1 }}><FormField label="Manager first name" maxLength={100} {...bind('first_name')} /></View>
        <View style={{ flex: 1 }}><FormField label="Manager last name" maxLength={100} {...bind('last_name')} /></View>
      </View>
      <FormField label="Phone number" keyboardType="phone-pad" maxLength={30} {...bind('phone_number')} />
      <AddressField
        label="Address"
        placeholder="Start typing the branch address"
        value={form.location}
        onChangeText={(t) => { onAddressTyped(); setForm((f) => ({ ...f, location: t })); }}
        onSelect={onAddressPicked}
      />
    </>
  );
};

const loginError = (form: LoginForm, businessName: string): string | null => {
  if (businessName.length < 2) return 'Enter the branch business name';
  if (!isEmail(form.email)) return 'Enter a valid email for the branch login';
  if (form.password.length < 8) return 'Temporary password must be at least 8 characters';
  return null;
};

export const CreateBranchModal: React.FC<{ orgId: string; orgName: string; visible: boolean; onClose: Done; onSaved: Done }> = ({ orgId, orgName, visible, onClose, onSaved }) => {
  const [form, setForm] = useState<LoginForm>(EMPTY_LOGIN);
  const [branch, setBranch] = useState<BranchForm>(EMPTY_BRANCH);
  const [pin, setPin] = useState<Pin>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (visible) { setForm(EMPTY_LOGIN); setBranch(EMPTY_BRANCH); setPin(null); setError(null); } }, [visible]);

  // Picking a suggestion pins the map location and fills an empty city / state.
  const pickAddress = (d: AddressDetails) => {
    setPin(pinFrom(d));
    setBranch((b) => ({ ...b, branch_city: b.branch_city || d.city || '', branch_state: b.branch_state || d.state || '' }));
  };

  // Suggest "<Org> <Branch>" while the business name hasn't been typed by hand.
  const suggested = branchBusinessName(orgName, branch.branch_name);

  const submit = async () => {
    const business_name = form.business_name.trim() || suggested;
    const err = loginError(form, business_name);
    if (err) { setError(err); return; }
    setSaving(true); setError(null);
    const r = await orgAdminApi.createBranch(orgId, { ...trimmed(form), password: form.password, business_name, ...trimmed(branch), ...(pin || {}) });
    setSaving(false);
    if (!r.success) { setError(r.message || 'Could not create the branch'); return; }
    onSaved();
    onClose();
  };

  return (
    <FormSheet visible={visible} title="Create new branch login" onClose={onClose} saving={saving} error={error} submitLabel="Create branch" onSubmit={submit}>
      <FormNote>
        Creates a new beautician login for this branch. Staff at the branch sign in with it on the Beautician sign-in to run
        day-to-day bookings. Share the temporary password with them privately; they can change it after signing in.
      </FormNote>
      <BranchFields form={branch} setForm={setBranch} />
      <LoginFields
        form={form}
        setForm={setForm}
        businessHint={!form.business_name && suggested ? `Leave blank to use “${suggested}”` : undefined}
        businessPlaceholder={suggested || `e.g. ${orgName} Lekki`}
        onAddressTyped={() => setPin(null)}
        onAddressPicked={pickAddress}
      />
    </FormSheet>
  );
};

// ---------------------------------------------------------------------------
// Edit branch name / city
// ---------------------------------------------------------------------------

export const EditBranchModal: React.FC<{ orgId: string; branch: OrgBranch | null; onClose: Done; onSaved: Done }> = ({ orgId, branch, onClose, onSaved }) => {
  const [form, setForm] = useState<BranchForm>(EMPTY_BRANCH);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (branch) {
      setForm({ branch_name: branch.branch_name || '', branch_city: branch.branch_city || '', branch_state: branch.branch_state || '' });
      setError(null);
    }
  }, [branch]);

  const submit = async () => {
    if (!branch) return;
    if (!form.branch_name.trim()) { setError('Enter a branch name'); return; }
    setSaving(true); setError(null);
    const r = await orgAdminApi.updateBranch(orgId, branch.vendor_id, {
      branch_name: form.branch_name.trim(),
      branch_city: form.branch_city.trim() || null,
      branch_state: form.branch_state.trim() || null,
    });
    setSaving(false);
    if (!r.success) { setError(r.message || 'Could not save'); return; }
    onSaved();
    onClose();
  };

  return (
    <FormSheet visible={!!branch} title={`Edit branch${branch ? ` · ${branchLabel(branch)}` : ''}`} onClose={onClose} saving={saving} error={error} submitLabel="Save" onSubmit={submit}>
      <BranchFields form={form} setForm={setForm} />
      <FormNote>The business name on the booking page ({branch?.business_name}) doesn’t change here.</FormNote>
    </FormSheet>
  );
};

// ---------------------------------------------------------------------------
// Invite a member (Organization login)
// ---------------------------------------------------------------------------

export const InviteMemberModal: React.FC<{ org: OrgDetail; visible: boolean; onClose: Done; onSaved: (sent: boolean) => void }> = ({ org, visible, onClose, onSaved }) => {
  const hasOwner = org.members.some((m) => m.role === 'org_owner');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<OrgRole>(hasOwner ? 'org_admin' : 'org_owner');
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) { setEmail(''); setFullName(''); setRole(hasOwner ? 'org_admin' : 'org_owner'); setBranchIds([]); setError(null); }
  }, [visible, hasOwner]);

  const toggle = (id: string) => setBranchIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const submit = async () => {
    if (!isEmail(email)) { setError('Enter a valid email address'); return; }
    if (role === 'branch_manager' && branchIds.length === 0) { setError('Choose at least one branch for a branch manager'); return; }
    setSaving(true); setError(null);
    const r = await orgAdminApi.inviteMember(org.organization_id, {
      email: email.trim(),
      full_name: fullName.trim() || undefined,
      role,
      branch_ids: role === 'branch_manager' ? branchIds : undefined,
    });
    setSaving(false);
    if (!r.success) { setError(r.message || 'Could not send the invite'); return; }
    onSaved(!!r.data?.invite_link_sent);
    onClose();
  };

  return (
    <FormSheet visible={visible} title="Invite to organization" onClose={onClose} saving={saving} error={error} submitLabel="Send invite" onSubmit={submit}>
      <FormNote>
        They’ll get an email to set up an Organization login. If the email already has a Bookanizer login, they confirm with that password instead.
      </FormNote>
      <FormField label="Email *" keyboardType="email-address" autoCapitalize="none" maxLength={255} value={email} onChangeText={setEmail} />
      <FormField label="Full name" maxLength={150} value={fullName} onChangeText={setFullName} />
      <FormLabel>Role</FormLabel>
      {ORG_ROLES.map((r) => (
        <ChoiceCard
          key={r}
          title={`${ROLE_LABEL[r]}${r === 'org_owner' && hasOwner ? ' (another owner)' : ''}`}
          body={ROLE_HINT[r]}
          selected={role === r}
          onPress={() => setRole(r)}
        />
      ))}
      {role === 'branch_manager' && (
        <>
          <FormLabel>Branches they manage</FormLabel>
          {org.branches.length === 0 ? (
            <FormNote tone="warn">Add a branch first.</FormNote>
          ) : (
            org.branches.map((b) => (
              <ChoiceCard
                key={b.vendor_id}
                title={branchLabel(b)}
                body={b.branch_city || undefined}
                selected={branchIds.includes(b.vendor_id)}
                onPress={() => toggle(b.vendor_id)}
              />
            ))
          )}
        </>
      )}
    </FormSheet>
  );
};

// ---------------------------------------------------------------------------
// Approve a branch request: create a new branch login, or link an existing account
// ---------------------------------------------------------------------------

export const ApproveRequestModal: React.FC<{
  orgId: string;
  orgName: string;
  request: AdminBranchRequest | null;
  onClose: Done;
  onSaved: (branchName: string) => void;
}> = ({ orgId, orgName, request, onClose, onSaved }) => {
  const [mode, setMode] = useState<'create' | 'link'>('create');
  const [form, setForm] = useState<LoginForm>(EMPTY_LOGIN);
  const [picked, setPicked] = useState<AttachableVendor | null>(null);
  const [pin, setPin] = useState<Pin>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!request) return;
    const manager = (request.manager_name || '').trim().split(/\s+/);
    setMode('create');
    setForm({
      business_name: branchBusinessName(orgName, request.branch_name),
      email: request.login_email || '',
      password: '',
      phone_number: request.phone_number || '',
      location: request.address || '',
      first_name: manager[0] || '',
      last_name: manager.slice(1).join(' '),
    });
    setPicked(null); setPin(null); setNote(''); setError(null);
  }, [request, orgName]);

  const submit = async () => {
    if (!request) return;
    let body: Record<string, unknown>;
    if (mode === 'create') {
      const err = loginError(form, form.business_name.trim());
      if (err) { setError(err); return; }
      body = { create: { ...trimmed(form), password: form.password, ...(pin || {}) }, admin_note: note.trim() || undefined };
    } else {
      if (!picked) { setError('Choose the beautician account to link'); return; }
      body = { vendor_id: picked.vendor_id, admin_note: note.trim() || undefined };
    }
    setSaving(true); setError(null);
    const r = await orgAdminApi.approveRequest(orgId, request.request_id, body);
    setSaving(false);
    if (!r.success) { setError(r.message || 'Could not create the branch'); return; }
    onSaved(request.branch_name);
    onClose();
  };

  const where = request ? [request.address, request.city, request.state].filter(Boolean).join(', ') || '—' : '';

  return (
    <FormSheet
      visible={!!request}
      title={request ? `Set up “${request.branch_name}”` : ''}
      onClose={onClose}
      saving={saving}
      error={error}
      submitLabel={mode === 'create' ? 'Create branch & approve' : 'Link branch & approve'}
      onSubmit={submit}
    >
      {request && (
        <FormNote>
          {`Location: ${where}`}
          {request.manager_name ? `\nManager: ${request.manager_name}` : ''}
          {request.opening_date ? `\nOpening: ${fmtDay(request.opening_date)}` : ''}
          {request.notes ? `\nNotes: ${request.notes}` : ''}
          {`\nRequested by ${request.requested_by_name || 'the organization'} on ${fmtDay(request.created_at)}`}
        </FormNote>
      )}
      <ChoiceCard title="Create new branch login" body="A new beautician account for this location" selected={mode === 'create'} onPress={() => setMode('create')} />
      <ChoiceCard title="Link existing beautician" body="The salon already has a Bookanizer account" selected={mode === 'link'} onPress={() => setMode('link')} />
      {mode === 'create' ? (
        <LoginFields form={form} setForm={setForm} onAddressTyped={() => setPin(null)} onAddressPicked={(d) => setPin(pinFrom(d))} />
      ) : <VendorSearch picked={picked} onPick={setPicked} />}
      <FormField
        label="Note to the organization (optional)"
        hint="Included in the email telling them the branch is ready."
        placeholder="e.g. Share the temporary password with your front desk privately."
        multiline
        maxLength={2000}
        value={note}
        onChangeText={setNote}
      />
    </FormSheet>
  );
};

// ---------------------------------------------------------------------------
// Ask for a short written reason (declines). Alert.prompt is iOS-only.
// ---------------------------------------------------------------------------

export const ReasonModal: React.FC<{
  visible: boolean;
  title: string;
  message: string;
  submitLabel: string;
  minLength?: number;
  onClose: Done;
  onSubmit: (reason: string) => Promise<string | null>;
}> = ({ visible, title, message, submitLabel, minLength = 3, onClose, onSubmit }) => {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (visible) { setText(''); setError(null); } }, [visible]);

  const submit = async () => {
    if (text.trim().length < minLength) { setError('Add a short note explaining why'); return; }
    setSaving(true); setError(null);
    const err = await onSubmit(text.trim());
    setSaving(false);
    if (err) { setError(err); return; }
    onClose();
  };

  return (
    <FormSheet visible={visible} title={title} onClose={onClose} saving={saving} error={error} submitLabel={submitLabel} onSubmit={submit}>
      <FormNote>{message}</FormNote>
      <FormField label="Reason *" multiline maxLength={2000} value={text} onChangeText={setText} autoFocus />
    </FormSheet>
  );
};
