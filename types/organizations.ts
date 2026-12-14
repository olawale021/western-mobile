/**
 * Admin → Organizations: shared types and labels.
 * Mirrors bookanizer_landing_page/lib/orgAdmin.ts — keep the two in sync.
 */

export type OrgRole = 'org_owner' | 'org_admin' | 'finance' | 'branch_manager';
export type MemberStatus = 'invited' | 'active' | 'suspended' | 'revoked';

export const ORG_ROLES: OrgRole[] = ['org_owner', 'org_admin', 'finance', 'branch_manager'];

export const ROLE_LABEL: Record<OrgRole, string> = {
  org_owner: 'Owner',
  org_admin: 'Organization admin',
  finance: 'Finance',
  branch_manager: 'Branch manager',
};

export const ROLE_HINT: Record<OrgRole, string> = {
  org_owner: 'Full control of the organization, all branches, money and people.',
  org_admin: 'Same as owner, but cannot add another owner.',
  finance: 'Sees all branches’ money and can withdraw. Cannot change services or bookings.',
  branch_manager: 'Runs only the branches you pick. No access to money, prices or people.',
};

export interface OrgSummary {
  organization_id: string;
  name: string;
  slug: string;
  category: string | null;
  email: string | null;
  phone_number: string | null;
  city: string | null;
  state: string | null;
  status: 'active' | 'suspended';
  is_verified: boolean;
  logo_url: string | null;
  created_at: string;
  branch_count: number;
  member_count: number;
}

export interface OrgBranch {
  vendor_id: string;
  business_name: string;
  branch_name: string | null;
  branch_city: string | null;
  branch_state: string | null;
  email: string | null;
  phone_number: string | null;
  location: string | null;
  status: string;
  profile_slug: string | null;
  profile_picture: string | null;
  current_plan: string | null;
  joined_organization_at: string | null;
}

export interface OrgMember {
  member_id: string;
  email: string;
  full_name: string | null;
  role: OrgRole;
  status: MemberStatus;
  invite_expires_at: string | null;
  accepted_at: string | null;
  last_sign_in_at: string | null;
  created_at: string;
  branch_ids: string[];
}

export interface OrgDetail extends Omit<OrgSummary, 'branch_count' | 'member_count'> {
  website: string | null;
  instagram: string | null;
  address: string | null;
  about: string | null;
  notes: string | null;
  updated_at: string;
  branches: OrgBranch[];
  members: OrgMember[];
}

export interface AttachableVendor {
  vendor_id: string;
  business_name: string;
  email: string | null;
  location: string | null;
  status: string;
  profile_picture: string | null;
}

export type BranchRequestStatus = 'pending' | 'approved' | 'declined' | 'cancelled';

export interface AdminBranchRequest {
  request_id: string;
  organization_id: string;
  organization_name: string | null;
  branch_name: string;
  address: string | null;
  city: string | null;
  state: string | null;
  phone_number: string | null;
  login_email: string | null;
  manager_name: string | null;
  opening_date: string | null;
  notes: string | null;
  status: BranchRequestStatus;
  admin_note: string | null;
  handled_at: string | null;
  created_vendor_id: string | null;
  created_at: string;
  requested_by_name: string | null;
  requested_by_email: string | null;
}

export type VerificationStatus = 'started' | 'pending' | 'verified' | 'failed';

export interface OrgVerificationAttempt {
  verification_id: string;
  document_type: 'NIN' | 'CAC';
  reference_id: string;
  status: VerificationStatus;
  document_number: string | null;
  registered_name: string | null;
  document_file: string | null;
  failure_reason: string | null;
  reviewed_by: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface OrgVerifications {
  attempts: OrgVerificationAttempt[];
  lookup_configured: boolean;
}

export interface RecoverIntentResult {
  booking_id?: string;
  already_existed?: boolean;
  marked_completed?: boolean;
  balance_outstanding?: boolean;
}

export type Tone = 'green' | 'amber' | 'red' | 'gray' | 'blue';

export const MEMBER_STATUS_LABEL: Record<MemberStatus, string> = {
  invited: 'Invite sent',
  active: 'Active',
  suspended: 'Suspended',
  revoked: 'Removed',
};

export const memberTone = (s: MemberStatus): Tone =>
  s === 'active' ? 'green' : s === 'invited' ? 'amber' : s === 'suspended' ? 'red' : 'gray';

export const REQUEST_STATUS_LABEL: Record<BranchRequestStatus, string> = {
  pending: 'Waiting',
  approved: 'Branch created',
  declined: 'Declined',
  cancelled: 'Cancelled by organization',
};

export const requestTone = (s: BranchRequestStatus): Tone =>
  s === 'pending' ? 'amber' : s === 'approved' ? 'green' : s === 'declined' ? 'red' : 'gray';

export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  verified: 'Verified',
  pending: 'Waiting',
  failed: 'Failed',
  started: 'Not finished',
};

export const verificationTone = (s: VerificationStatus): Tone =>
  s === 'verified' ? 'green' : s === 'pending' ? 'amber' : s === 'failed' ? 'red' : 'gray';

export const fmtDay = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const branchLabel = (b: Pick<OrgBranch, 'branch_name' | 'business_name'>) => b.branch_name || b.business_name;

/**
 * Suggested booking-page name for a branch: "<Org> <Branch>", unless the branch
 * name already starts with the organization name.
 */
export function branchBusinessName(orgName: string, branchName: string): string {
  const org = orgName.trim();
  const branch = branchName.trim();
  if (!branch) return '';
  if (!org || branch.toLowerCase().startsWith(org.toLowerCase())) return branch.slice(0, 150);
  return `${org} ${branch}`.slice(0, 150);
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/** Trim every value and drop the empty ones. */
export const trimmed = (o: Record<string, string>) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
