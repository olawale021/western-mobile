/**
 * Admin → Organizations and Recover Booking Intent API calls.
 * Same endpoints the admin web uses (bookanizer_landing_page/lib/orgAdmin.ts).
 * Every call resolves to { success, data?, message? } and never throws.
 */
import { apiClient } from './api';
import type {
  AdminBranchRequest,
  AttachableVendor,
  OrgDetail,
  OrgRole,
  OrgSummary,
  OrgVerifications,
  RecoverIntentResult,
} from '../types/organizations';

export interface OrgResult<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
}

async function call<T>(
  method: 'get' | 'post' | 'patch',
  path: string,
  opts: { body?: unknown; params?: Record<string, string | number | undefined> } = {}
): Promise<OrgResult<T>> {
  try {
    const params = opts.params
      ? Object.fromEntries(Object.entries(opts.params).filter(([, v]) => v !== undefined && v !== ''))
      : undefined;
    const res =
      method === 'get'
        ? await apiClient.get(path, { params })
        : await apiClient[method](path, opts.body ?? {}, { params });
    const json = res.data || {};
    if (json.success === false) return { success: false, message: json.message || 'Request failed' };
    return json;
  } catch (err: any) {
    const data = err?.response?.data;
    return {
      success: false,
      message:
        data?.message ||
        data?.errors?.[0]?.msg ||
        (err?.response ? `Request failed (${err.response.status})` : 'Couldn’t reach the server. Check your connection.'),
    };
  }
}

const org = (path = '') => `/admin/organizations${path ? `/${path}` : ''}`;

export const orgAdminApi = {
  list: (params: { search?: string; status?: string; page?: number; limit?: number }) =>
    call<{ organizations: OrgSummary[]; pagination: { total: number } }>('get', org(), { params }),

  create: (body: Record<string, string>) => call<{ organization_id: string }>('post', org(), { body }),

  get: (id: string) => call<OrgDetail>('get', org(id)),

  update: (id: string, body: Record<string, unknown>) => call('patch', org(id), { body }),

  pendingRequests: () => call<AdminBranchRequest[]>('get', org('branch-requests'), { params: { status: 'pending' } }),

  requests: (id: string) => call<AdminBranchRequest[]>('get', org(`${id}/branch-requests`), { params: { status: 'all' } }),

  approveRequest: (id: string, requestId: string, body: Record<string, unknown>) =>
    call('post', org(`${id}/branch-requests/${requestId}/approve`), { body }),

  declineRequest: (id: string, requestId: string, adminNote: string) =>
    call('post', org(`${id}/branch-requests/${requestId}/decline`), { body: { admin_note: adminNote } }),

  attachableVendors: (search: string) => call<AttachableVendor[]>('get', org('attachable-vendors'), { params: { search } }),

  attachBranch: (id: string, body: Record<string, unknown>) => call('post', org(`${id}/branches/attach`), { body }),

  createBranch: (id: string, body: Record<string, unknown>) => call('post', org(`${id}/branches`), { body }),

  updateBranch: (id: string, vendorId: string, body: Record<string, string | null>) =>
    call('patch', org(`${id}/branches/${vendorId}`), { body }),

  detachBranch: (id: string, vendorId: string) => call('post', org(`${id}/branches/${vendorId}/detach`)),

  inviteMember: (id: string, body: { email: string; full_name?: string; role: OrgRole; branch_ids?: string[] }) =>
    call<{ invite_link_sent: boolean }>('post', org(`${id}/members`), { body }),

  resendInvite: (id: string, memberId: string) =>
    call<{ invite_link_sent: boolean }>('post', org(`${id}/members/${memberId}/resend`)),

  setMemberStatus: (id: string, memberId: string, status: 'active' | 'suspended' | 'revoked') =>
    call('patch', org(`${id}/members/${memberId}/status`), { body: { status } }),

  verifications: (id: string) => call<OrgVerifications>('get', org(`${id}/verifications`)),

  checkVerification: (id: string, verificationId: string) =>
    call<OrgVerifications & { outcome?: string; note?: string }>('post', org(`${id}/verifications/${verificationId}/check`)),

  decideVerification: (id: string, verificationId: string, decision: 'verified' | 'failed', reason?: string) =>
    call<OrgVerifications>('post', org(`${id}/verifications/${verificationId}/decide`), { body: { decision, reason } }),
};

export const bookingIntentApi = {
  recover: (intentId: string, serviceDelivered: boolean) =>
    call<RecoverIntentResult>('post', `/admin/booking-intents/${encodeURIComponent(intentId)}/recover`, {
      body: { service_delivered: serviceDelivered },
    }),
};

/** A Google Places suggestion (server-side, Nigeria only). */
export interface AddressSuggestion {
  place_id: string;
  description: string;
  main_text: string;
  secondary_text: string;
}

/** A picked suggestion split into parts. `state` is one of the app's state names or null. */
export interface AddressDetails {
  address: string;
  city: string | null;
  state: string | null;
  latitude: number | null;
  longitude: number | null;
}

export const addressApi = {
  suggest: (q: string, session: string) =>
    call<{ enabled: boolean; suggestions: AddressSuggestion[] }>('get', '/marketplace/address/suggest', { params: { q, session } }),
  details: (placeId: string, session: string) =>
    call<AddressDetails>('get', '/marketplace/address/details', { params: { place_id: placeId, session } }),
};
