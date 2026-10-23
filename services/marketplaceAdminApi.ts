/**
 * Admin marketplace API (bookanizer-server /api/admin/marketplace/*).
 */
import { apiClient } from './api';
import type { ApiResponse } from '../types/global';

type Query = Record<string, string | number | undefined>;
const clean = (q?: Query) => Object.fromEntries(Object.entries(q || {}).filter(([, v]) => v !== undefined && v !== ''));

async function call<T>(method: 'get' | 'post' | 'patch' | 'put' | 'delete', path: string, body?: unknown, params?: Query): Promise<ApiResponse<T>> {
  try {
    const res = await apiClient.request<any>({ method, url: `/admin/marketplace${path}`, data: body, params: clean(params) });
    return { success: !!res.data?.success, data: res.data?.data, message: res.data?.message };
  } catch (err: any) {
    const server = err?.response?.data;
    return { success: false, message: server?.error?.message || server?.message || err?.message || 'Request failed', error_code: server?.error?.details?.code };
  }
}

export interface Paged<T> { items: T[]; total: number }
export interface FeaturedBanner { eyebrow: string; title: string; subtitle: string; cta_label: string; product_id?: string | null }

/** "Featured until 12 Oct" for a boosted product. */
export const boostLabel = (p: { boosted_until?: string | null; boost_priority?: number }) => `Featured until ${p.boosted_until ? new Date(p.boosted_until).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) : '—'}`;

export const marketplaceAdminApi = {
  overview: () => call<any>('get', '/overview'),
  categories: () => call<any[]>('get', '/categories'),
  createCategory: (name: string) => call<any>('post', '/categories', { name }),
  updateCategory: (id: string, patch: { name?: string; is_active?: boolean }) => call<any>('patch', `/categories/${id}`, patch),
  reorderCategories: (ids: string[]) => call<null>('put', '/categories/order', { category_ids: ids }),
  products: (q: Query) => call<Paged<any>>('get', '/products', undefined, q),
  hideProduct: (id: string, reason?: string) => call<any>('post', `/products/${id}/hide`, { reason: reason || null }),
  restoreProduct: (id: string) => call<any>('post', `/products/${id}/restore`),
  boostProduct: (id: string, until: string, priority?: number) => call<any>('post', `/products/${id}/boost`, { until, priority }),
  unboostProduct: (id: string) => call<any>('post', `/products/${id}/unboost`),
  featuredBanner: () => call<FeaturedBanner & { defaults: FeaturedBanner; hero_product_id: string | null }>('get', '/featured-banner'),
  setFeaturedBanner: (banner: Partial<FeaturedBanner>) => call<FeaturedBanner>('put', '/featured-banner', banner),
  suggestFeaturedBanner: (input: { theme?: string; notes?: string }) => call<FeaturedBanner>('post', '/featured-banner/suggest', input),
  orders: (q: Query) => call<Paged<any>>('get', '/orders', undefined, q),
  order: (id: string) => call<any>('get', `/orders/${id}`),
  forceCancel: (id: string, reason: string) => call<any>('post', `/orders/${id}/force-cancel`, { reason }),
  disputes: (q: Query) => call<Paged<any>>('get', '/disputes', undefined, q),
  resolveDispute: (id: string, body: { resolution: 'release' | 'refund' | 'partial'; note?: string | null; refund_amount?: number }) => call<any>('post', `/disputes/${id}/resolve`, body),
  shops: (q: Query) => call<Paged<any>>('get', '/shops', undefined, q),
  setShopStatus: (vendorId: string, status: 'active' | 'suspended', note?: string | null) => call<any>('post', `/shops/${vendorId}/status`, { status, note: note || null }),
  /** Verify / unverify the shop owner (incl. shop-only sellers). Super admin only. */
  setShopVerified: (vendorId: string, verified: boolean, note?: string | null) => call<any>('post', `/shops/${vendorId}/verify`, { verified, note: note || null }),
};

export const naira = (n: number | string | null | undefined) => `₦${Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 0 })}`;
export const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
export const STATUS_LABEL: Record<string, string> = {
  pending_payment: 'Awaiting payment', paid: 'Paid', accepted: 'Accepted', preparing: 'Preparing', ready: 'Ready', shipped: 'Shipped', delivered: 'Delivered',
  completed: 'Completed', cancelled: 'Cancelled', declined: 'Declined', refunded: 'Refunded', expired: 'Expired', disputed: 'Disputed',
};
export type Tone = 'success' | 'danger' | 'warning' | 'orange' | 'neutral';
export const statusTone = (s: string): Tone => (['completed', 'delivered'].includes(s) ? 'success' : ['cancelled', 'declined', 'refunded', 'expired', 'disputed'].includes(s) ? 'danger' : s === 'paid' ? 'orange' : ['accepted', 'preparing', 'ready', 'shipped'].includes(s) ? 'warning' : 'neutral');
