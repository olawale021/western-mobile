import axios from 'axios';
import { StorageService } from '../utils/storage';
import {
  Admin,
  AdminLoginResponse,
  AdminTransaction,
  ApiResponse,
  BookingsBreakdown,
  AdminEmailHistoryResponse,
  AdminNotification,
  BookingDetail,
  BookingsListResponse,
  BookingStats,
  CannedResponsesResponse,
  ChatFileUploadResponse,
  ChatImageUploadResponse,
  ChatSessionDetail,
  ChatSessionsListResponse,
  CustomerContextData,
  AnalyticsRange,
  WebsiteAnalytics,
  AdminInboxItem,
  AdminInboxResponse,
  NotificationHistoryResponse,
  NotificationVendorOption,
  NotificationUserOption,
  PromotionsResponse,
  ReferralsResponse,
  SpecialReferralCode,
  ScheduledNotification,
  ScheduledNotificationsResponse,
  SupportInboxStats,
  SupportTicket,
  SupportTicketsListResponse,
  SupportTicketsStats,
  DashboardStats,
  KycDocumentType,
  KycListResponse,
  KycStatus,
  MostBookedService,
  MostBookedVendor,
  ReportsData,
  ReportsTimeframe,
  RevenuePoint,
  Subscription,
  SubscriptionStats,
  UserDetail,
  UserGrowthPoint,
  UserRow,
  UserStats,
  ClientAuditLogEntry,
  ClientDetailsUpdateResponse,
  ClientEditableDetails,
  VendorAuditLogEntry,
  VendorDetail,
  VendorDetailsUpdateResponse,
  VendorEditableDetails,
  VendorRow,
  VendorStats,
  VendorStatus,
  WaitlistResponse,
  LogsListResponse,
  LogStats,
  AuditLogsListResponse,
  AuditLogStats,
  SecurityDashboard,
  SecurityRange,
  SystemHealth,
  SpotlightVendor,
} from '../types/global';

export type AdminServiceMode = 'in_store' | 'home' | 'both';
export interface AdminServiceCategory { id: number; name: string }
export interface AdminVendorService {
  id: number;
  title: string;
  description: string | null;
  price: number;
  discount: number | null;
  duration: number;
  is_available: boolean;
  category_id: number;
  service_mode?: AdminServiceMode;
  aftercare_instructions?: string | null;
  rebook_reminder_days?: number | null;
  allow_quantity?: boolean;
  quantity_unit?: string | null;
  max_quantity?: number;
  service_categories?: AdminServiceCategory | null;
}
export interface AdminVendorServiceInput {
  category_id: number;
  title: string;
  description: string;
  price: number;
  discount: number;
  duration: number;
  service_mode: AdminServiceMode;
  aftercare_instructions: string | null;
  rebook_reminder_days: number | null;
  allow_quantity: boolean;
  quantity_unit: string | null;
  max_quantity: number;
}

// Simple auth event system for logout events (mirror of bookanizer-mobile)
type AuthEventCallback = () => void;
let logoutCallback: AuthEventCallback | null = null;

export const authEvents = {
  onLogout: (callback: AuthEventCallback) => {
    logoutCallback = callback;
  },
  offLogout: () => {
    logoutCallback = null;
  },
  emitLogout: () => {
    if (logoutCallback) {
      logoutCallback();
    }
  },
};

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:3000/api';


export type ShortfallHandling = 'force_negative' | 'cap_at_available' | 'skip_client';

/** GET /admin/bookings/:id/completion-preview */
export interface BookingCompletionPreview {
  isCorrectionCase: boolean;
  vendorCredit: number;
  clientClawback?: number;
  clientBalance?: number;
  shortfall?: number;
  requiresShortfallDecision?: boolean;
  recentClientTransactions?: { transaction_type: string; amount: number; description: string; created_at: string }[];
}

// ----- Bookanizer Points (BP) rewards — /admin/rewards/* -----
export interface RewardsMilestone { bookings: number; points: number }
export interface RewardsSettings {
  enabled: boolean;
  client_earn_percent: number;
  milestones: RewardsMilestone[];
  milestone_repeat: { every: number; points_step: number } | null;
  milestones_count_from: string | null;
  client_spend_bookings: boolean;
  client_spend_shop: boolean;
  vendor_withdraw: boolean;
  vendor_subscription: boolean;
  client_signup_bonus: number;
  vendor_signup_bonus: number;
  referrer_bonus: number;
  referee_bonus: number;
}
export interface RewardsSummary {
  outstanding: { clients: number; beauticians: number; total: number };
  last_30_days_by_type: Record<string, number>;
}
export type RewardsUserType = 'client' | 'vendor';
export interface RewardsTransaction {
  transaction_id: string;
  user_type: RewardsUserType;
  client_id?: string | null;
  vendor_id?: string | null;
  user_name?: string | null;
  user_email?: string | null;
  transaction_type: string;
  points: number;
  balance_after: number | null;
  description?: string | null;
  created_at: string;
  [key: string]: any;
}
export interface RewardsTransactionsPage { items: RewardsTransaction[]; total: number; limit: number; offset: number }
export interface RewardsBeautician {
  vendor_id: string;
  business_name: string;
  email: string;
  points: number;
  history_counted: boolean;
  history_counted_at?: string | null;
  qualifying_bookings_all_time: number;
  qualifying_bookings_counted: number;
}
export interface RewardsBackfillRow {
  vendor_id: string;
  business_name: string;
  already_backfilled: boolean;
  history_bookings: number;
  milestones: number[];
  points: number;
}
export interface RewardsBackfillResult { dry_run: boolean; beauticians: number; total_points: number; rows: RewardsBackfillRow[] }

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

export const publicApiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
  },
  timeout: 30000,
});

// Request interceptor — attach Bearer token + admin user-type header
apiClient.interceptors.request.use(
  async config => {
    try {
      const [token, admin] = await Promise.all([
        StorageService.getAuthToken(),
        StorageService.getUser(),
      ]);

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      if (admin?.userType) {
        config.headers['X-User-Type'] = admin.userType;
      }
    } catch (error) {
      // Continue without token if there's an error reading it
    }

    return config;
  },
  error => Promise.reject(error)
);

// Track refresh attempts to prevent spam (mirrors bookanizer-mobile)
let isRefreshing = false;
let failedQueue: { resolve: (token: string) => void; reject: (err: any) => void }[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else if (token) {
      resolve(token);
    }
  });

  failedQueue = [];
};

// Response interceptor — handle 401s. Admin tokens don't currently rotate; if refresh
// fails (or there is no refresh token), emit logout. Structure kept 1:1 with
// bookanizer-mobile so the same plumbing works the day the server starts rotating
// admin tokens.
apiClient.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config;

    const isAuthEndpoint =
      originalRequest?.url?.includes('/admin/auth/login') ||
      originalRequest?.url?.includes('/admin/auth/verify') ||
      originalRequest?.url?.includes('/refresh-token');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(token => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch(err => Promise.reject(err));
      }

      isRefreshing = true;

      try {
        const refreshToken = await StorageService.getRefreshToken();

        if (refreshToken) {
          const refreshResponse = await fetch(
            `${apiClient.defaults.baseURL}/admin/auth/refresh-token`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refresh_token: refreshToken }),
            }
          );

          const refreshData = await refreshResponse.json();

          if (refreshResponse.ok && refreshData.success) {
            const { access_token, refresh_token: newRefreshToken } = refreshData.data;

            await Promise.all([
              StorageService.storeAuthToken(access_token),
              newRefreshToken ? StorageService.storeRefreshToken(newRefreshToken) : Promise.resolve(),
            ]);

            originalRequest.headers.Authorization = `Bearer ${access_token}`;
            processQueue(null, access_token);
            isRefreshing = false;
            return apiClient(originalRequest);
          }

          throw new Error('Token refresh failed');
        }

        throw new Error('No refresh token available');
      } catch (refreshError) {
        processQueue(refreshError, null);
        isRefreshing = false;
        await StorageService.clearAllData();
        authEvents.emitLogout();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// ========================================
// adminApi — admin-scoped endpoints
// ========================================
export const adminApi = {
  // ----- Auth -----
  async login(email: string, password: string): Promise<ApiResponse<AdminLoginResponse>> {
    const response = await publicApiClient.post<ApiResponse<AdminLoginResponse>>(
      '/admin/auth/login',
      { email, password }
    );
    return response.data;
  },

  // Passwordless login: request emails a link + 6-digit code; the app
  // verifies with { email, code } and receives the same session payload.
  async requestMagicLink(email: string): Promise<ApiResponse> {
    const response = await publicApiClient.post<ApiResponse>(
      '/admin/auth/magic-link/request',
      { email }
    );
    return response.data;
  },

  async verifyMagicLink(email: string, code: string): Promise<ApiResponse<AdminLoginResponse>> {
    const response = await publicApiClient.post<ApiResponse<AdminLoginResponse>>(
      '/admin/auth/magic-link/verify',
      { email, code }
    );
    return response.data;
  },

  async verifyToken(token: string): Promise<ApiResponse<{ admin: Omit<Admin, 'userType'> }>> {
    const response = await axios.get<ApiResponse<{ admin: Omit<Admin, 'userType'> }>>(
      `${API_BASE_URL}/admin/auth/verify`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return response.data;
  },

  async logout(): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>('/admin/auth/logout');
    return response.data;
  },

  async updateProfile(data: { name: string }): Promise<ApiResponse<{ admin: Omit<Admin, 'userType'> }>> {
    const response = await apiClient.patch<ApiResponse<{ admin: Omit<Admin, 'userType'> }>>(
      '/admin/auth/profile',
      data
    );
    return response.data;
  },

  async changePassword(data: { currentPassword: string; newPassword: string }): Promise<ApiResponse> {
    const response = await apiClient.patch<ApiResponse>('/admin/auth/change-password', data);
    return response.data;
  },

  async listAdminUsers(): Promise<ApiResponse<{ admins: Array<{
    admin_id: string;
    name: string;
    email: string;
    role: string;
    is_active: boolean;
    created_at: string;
    last_login: string | null;
  }> }>> {
    const response = await apiClient.get<ApiResponse<any>>('/admin/auth/list');
    return response.data;
  },

  async createAdminUser(data: {
    name: string;
    email: string;
    password: string;
    role: 'support_admin' | 'product_admin' | 'viewer' | 'super_admin';
  }): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>('/admin/auth/create', data);
    return response.data;
  },

  async updateAdminUserStatus(adminId: string, isActive: boolean): Promise<ApiResponse> {
    const response = await apiClient.patch<ApiResponse>(`/admin/auth/${adminId}/status`, {
      is_active: isActive,
    });
    return response.data;
  },

  async resetAdminUserPassword(adminId: string, newPassword: string): Promise<ApiResponse> {
    const response = await apiClient.patch<ApiResponse>(`/admin/auth/${adminId}/reset-password`, {
      newPassword,
    });
    return response.data;
  },

  // ----- Dashboard -----
  async getDashboardStats(
    timeframe: 'week' | 'month' | 'year' | 'all' = 'week'
  ): Promise<ApiResponse<DashboardStats>> {
    const response = await apiClient.get<ApiResponse<DashboardStats>>('/admin/stats', {
      params: { timeframe },
    });
    return response.data;
  },

  async getPlatformFees(timeframe: 'week' | 'month' | 'year' = 'week'): Promise<ApiResponse> {
    const response = await apiClient.get<ApiResponse>('/admin/platform-fees', {
      params: { timeframe },
    });
    return response.data;
  },

  async getUserGrowth(days = 7): Promise<ApiResponse<UserGrowthPoint[]>> {
    const response = await apiClient.get<ApiResponse<UserGrowthPoint[]>>('/admin/user-growth', {
      params: { days },
    });
    return response.data;
  },

  async getRevenue(days = 7): Promise<ApiResponse<RevenuePoint[]>> {
    const response = await apiClient.get<ApiResponse<RevenuePoint[]>>('/admin/revenue', {
      params: { days },
    });
    return response.data;
  },

  async getBookingsBreakdown(): Promise<ApiResponse<BookingsBreakdown>> {
    const response = await apiClient.get<ApiResponse<BookingsBreakdown>>(
      '/admin/bookings-breakdown'
    );
    return response.data;
  },

  // ----- Bookings -----
  async getBookingStats(): Promise<ApiResponse<BookingStats>> {
    const response = await apiClient.get<ApiResponse<BookingStats>>('/admin/bookings/stats');
    return response.data;
  },

  async getAllBookings(params?: {
    page?: number;
    limit?: number;
    search?: string;
    client_id?: string;
  }): Promise<ApiResponse<BookingsListResponse>> {
    const response = await apiClient.get<ApiResponse<BookingsListResponse>>('/admin/bookings', {
      params,
    });
    return response.data;
  },

  async getBookingById(id: string): Promise<ApiResponse<BookingDetail>> {
    const response = await apiClient.get<ApiResponse<BookingDetail>>(`/admin/bookings/${id}`);
    return response.data;
  },

  // What force-complete will do (vendor credit, client clawback, shortfall) — same as web.
  async getCompletionPreview(id: string): Promise<ApiResponse<BookingCompletionPreview>> {
    const response = await apiClient.get<ApiResponse<BookingCompletionPreview>>(`/admin/bookings/${id}/completion-preview`);
    return response.data;
  },

  // Force-complete a booking (super admin only). Transfers funds to the vendor.
  // When the client can't cover the clawback, the server requires a shortfall choice.
  async completeBooking(id: string, shortfallHandling?: ShortfallHandling): Promise<ApiResponse> {
    const response = await apiClient.patch<ApiResponse>(
      `/admin/bookings/${id}/complete`,
      shortfallHandling ? { shortfallHandling } : {}
    );
    return response.data;
  },

  // Guest deposit bookings: (re)send the pay-balance link by email + WhatsApp.
  async sendBalanceLink(id: string): Promise<ApiResponse<{ last_sent_at: string }>> {
    const response = await apiClient.post<ApiResponse<{ last_sent_at: string }>>(`/admin/bookings/${id}/balance-link`);
    return response.data;
  },

  async getBookingTeam(id: string): Promise<ApiResponse<Array<{ worker_id: string; full_name: string; status: string; is_available?: boolean }>>> {
    const response = await apiClient.get<ApiResponse<Array<{ worker_id: string; full_name: string; status: string; is_available?: boolean }>>>(`/admin/bookings/${id}/team`);
    return response.data;
  },

  async modifyBooking(
    id: string,
    patch: {
      appointment_date?: string;
      appointment_time?: string;
      worker_id?: string | null;
      booking_notes?: string | null;
      service_address?: string | null;
      reason?: string;
    },
  ): Promise<ApiResponse<BookingDetail>> {
    const response = await apiClient.patch<ApiResponse<BookingDetail>>(`/admin/bookings/${id}`, patch);
    return response.data;
  },

  async cancelBooking(
    id: string,
    reason: string,
  ): Promise<ApiResponse<{ booking: BookingDetail; refund_processed: boolean; refund_amount: number }>> {
    const response = await apiClient.patch<ApiResponse<{ booking: BookingDetail; refund_processed: boolean; refund_amount: number }>>(
      `/admin/bookings/${id}/cancel`,
      { reason },
    );
    return response.data;
  },

  // ----- Reports -----
  async getReports(timeframe: ReportsTimeframe = 'week'): Promise<ApiResponse<ReportsData>> {
    const response = await apiClient.get<ApiResponse<ReportsData>>('/admin/reports', {
      params: { timeframe },
    });
    return response.data;
  },

  // ----- Referrals -----
  async getReferrals(): Promise<ApiResponse<ReferralsResponse>> {
    const response = await apiClient.get<ApiResponse<ReferralsResponse>>('/admin/referrals');
    return response.data;
  },

  async getSpecialReferralCodes(): Promise<ApiResponse<SpecialReferralCode[]>> {
    const response = await apiClient.get<ApiResponse<SpecialReferralCode[]>>('/admin/referrals/special-codes');
    return response.data;
  },

  async createSpecialReferralCode(payload: {
    code: string;
    description?: string | null;
    bonus_points: number;
    max_uses?: number | null;
    expires_at?: string | null;
  }): Promise<ApiResponse<SpecialReferralCode>> {
    const response = await apiClient.post<ApiResponse<SpecialReferralCode>>(
      '/admin/referrals/special-codes',
      payload
    );
    return response.data;
  },

  // ----- Rewards (Bookanizer Points) -----
  async getRewardsSettings(): Promise<ApiResponse<RewardsSettings>> {
    const response = await apiClient.get<ApiResponse<RewardsSettings>>('/admin/rewards/settings');
    return response.data;
  },

  // Super admin. Any subset of settings; 400 → { message, errors[] } (thrown by axios).
  async updateRewardsSettings(payload: Partial<RewardsSettings>): Promise<ApiResponse<RewardsSettings>> {
    const response = await apiClient.put<ApiResponse<RewardsSettings>>('/admin/rewards/settings', payload);
    return response.data;
  },

  async getRewardsSummary(): Promise<ApiResponse<RewardsSummary>> {
    const response = await apiClient.get<ApiResponse<RewardsSummary>>('/admin/rewards/summary');
    return response.data;
  },

  async getRewardsTransactions(params?: {
    user_type?: RewardsUserType;
    user_id?: string;
    type?: string;
    limit?: number;
    offset?: number;
  }): Promise<ApiResponse<RewardsTransactionsPage>> {
    const response = await apiClient.get<ApiResponse<RewardsTransactionsPage>>('/admin/rewards/transactions', { params });
    return response.data;
  },

  // Super admin. points is a non-zero whole number (negative removes).
  async adjustRewardsPoints(payload: {
    user_type: RewardsUserType;
    user_id: string;
    points: number;
    reason: string;
  }): Promise<ApiResponse<{ balance_after: number; transaction_id?: string }>> {
    const response = await apiClient.post<ApiResponse<{ balance_after: number; transaction_id?: string }>>('/admin/rewards/adjust', payload);
    return response.data;
  },

  async searchRewardsBeauticians(search?: string): Promise<ApiResponse<{ items: RewardsBeautician[] }>> {
    const response = await apiClient.get<ApiResponse<{ items: RewardsBeautician[] }>>('/admin/rewards/beauticians', {
      params: search ? { search } : undefined,
    });
    return response.data;
  },

  // Super admin. dry_run defaults to true on the server (preview only).
  async backfillRewardsMilestones(vendorIds: string[], dryRun = true): Promise<ApiResponse<RewardsBackfillResult>> {
    const response = await apiClient.post<ApiResponse<RewardsBackfillResult>>('/admin/rewards/backfill-milestones', {
      vendor_ids: vendorIds,
      dry_run: dryRun,
    });
    return response.data;
  },

  // ----- Admin Emails -----
  async getAdminEmailHistory(params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<ApiResponse<AdminEmailHistoryResponse>> {
    const response = await apiClient.get<ApiResponse<AdminEmailHistoryResponse>>(
      '/admin/emails/history',
      { params }
    );
    return response.data;
  },

  async sendAdminEmail(payload: {
    subject: string;
    body_html: string;
    /** Same vocabulary as push targets: all | clients | vendors | vendors_<segment> | clients_<segment> | specific_vendors */
    target: string;
    target_vendor_ids?: string[];
  }): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>('/admin/emails/send', payload);
    return response.data;
  },

  // ----- Chat Sessions -----
  async listChatSessions(params?: {
    status?: 'all' | 'active' | 'ai_handling' | 'escalated' | 'admin_handling' | 'resolved';
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<ChatSessionsListResponse>> {
    const response = await apiClient.get<ApiResponse<ChatSessionsListResponse>>(
      '/admin/chat-sessions',
      { params }
    );
    return response.data;
  },

  async getChatSession(id: string): Promise<ApiResponse<ChatSessionDetail>> {
    const response = await apiClient.get<ApiResponse<ChatSessionDetail>>(
      `/admin/chat-sessions/${id}`
    );
    return response.data;
  },

  async assignChatSession(id: string): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>(`/admin/chat-sessions/${id}/assign`);
    return response.data;
  },

  async sendChatMessage(
    id: string,
    content: string,
    extras?: {
      image_url?: string;
      file_url?: string;
      file_name?: string;
      file_size?: number;
      file_type?: string;
    }
  ): Promise<ApiResponse> {
    const body: Record<string, any> = { content };
    if (extras?.image_url) body.image_url = extras.image_url;
    if (extras?.file_url) {
      body.file_url = extras.file_url;
      if (extras.file_name) body.file_name = extras.file_name;
      if (extras.file_size != null) body.file_size = extras.file_size;
      if (extras.file_type) body.file_type = extras.file_type;
    }
    const response = await apiClient.post<ApiResponse>(
      `/admin/chat-sessions/${id}/message`,
      body
    );
    return response.data;
  },

  async uploadChatImage(
    id: string,
    image: { uri: string; mimeType?: string; fileName?: string }
  ): Promise<ApiResponse<ChatImageUploadResponse>> {
    const ext = image.mimeType?.split('/')[1] || 'jpg';
    const formData = new FormData();
    formData.append('image', {
      uri: image.uri,
      type: image.mimeType || 'image/jpeg',
      name: image.fileName || `chat-image-${Date.now()}.${ext}`,
    } as any);
    const response = await apiClient.post<ApiResponse<ChatImageUploadResponse>>(
      `/admin/chat-sessions/${id}/upload-image`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return response.data;
  },

  async uploadChatFile(
    id: string,
    file: { uri: string; name: string; mimeType?: string }
  ): Promise<ApiResponse<ChatFileUploadResponse>> {
    const formData = new FormData();
    formData.append('file', {
      uri: file.uri,
      type: file.mimeType || 'application/octet-stream',
      name: file.name,
    } as any);
    const response = await apiClient.post<ApiResponse<ChatFileUploadResponse>>(
      `/admin/chat-sessions/${id}/upload-file`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return response.data;
  },

  async resolveChatSession(id: string): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>(`/admin/chat-sessions/${id}/resolve`);
    return response.data;
  },

  // Customer context — same endpoint the web sidebar uses. `identifier` is
  // either the user_id (client_id or vendor_id) or email.
  async getCustomerContext(identifier: string): Promise<ApiResponse<CustomerContextData>> {
    const response = await apiClient.get<ApiResponse<CustomerContextData>>(
      `/admin/customers/${encodeURIComponent(identifier)}/context`
    );
    return response.data;
  },

  // Website analytics (PostHog-sourced). Server caches for 5 min per range.
  async getWebsiteAnalytics(range: AnalyticsRange = '7d'): Promise<ApiResponse<WebsiteAnalytics>> {
    const response = await apiClient.get<ApiResponse<WebsiteAnalytics>>(
      `/admin/analytics/website`,
      { params: { range } }
    );
    return response.data;
  },

  async getCannedResponses(
    category?: string,
    search?: string
  ): Promise<ApiResponse<CannedResponsesResponse>> {
    const params: Record<string, string> = {};
    if (category && category !== 'all') params.category = category;
    if (search) params.search = search;
    const response = await apiClient.get<ApiResponse<CannedResponsesResponse>>(
      '/admin/canned-responses',
      { params }
    );
    return response.data;
  },

  useCannedResponse(id: string): void {
    apiClient
      .post<ApiResponse>(`/admin/canned-responses/${id}/use`)
      .catch(() => {});
  },

  // ----- Promotions -----
  async getPromotions(
    status: 'all' | 'active' | 'scheduled' | 'expired' = 'all'
  ): Promise<ApiResponse<PromotionsResponse>> {
    const response = await apiClient.get<ApiResponse<PromotionsResponse>>('/admin/promotions', {
      params: { status },
    });
    return response.data;
  },

  async createPromotion(payload: {
    promo_code: string;
    promo_name: string;
    promo_type: 'flat_discount' | 'percentage_discount';
    discount_value: number;
    applies_to: 'users' | 'vendors' | 'all';
    start_date: string;
    end_date: string;
    max_redemptions?: number | null;
  }): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>('/admin/promotions', payload);
    return response.data;
  },

  // ----- Gifts (non-withdrawable client credits) -----
  async getGiftCatalog(): Promise<ApiResponse<{ catalog: unknown[] }>> {
    const response = await apiClient.get<ApiResponse<{ catalog: unknown[] }>>('/admin/gifts/catalog');
    return response.data;
  },

  async assignGift(data: {
    client_id: string;
    amount_naira: number;
    gift_catalog_id?: string;
    note?: string;
  }): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>('/admin/gifts/assign', data);
    return response.data;
  },

  async getGiftGrants(params?: { client_id?: string; limit?: number }): Promise<ApiResponse> {
    const response = await apiClient.get<ApiResponse>('/admin/gifts/grants', { params });
    return response.data;
  },

  async createGiftCatalog(data: {
    name: string;
    amount_naira: number;
    description?: string | null;
    is_active?: boolean;
  }): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>('/admin/gifts/catalog', data);
    return response.data;
  },

  async updateGiftCatalog(
    id: string,
    data: {
      name?: string;
      amount_naira?: number;
      description?: string | null;
      is_active?: boolean;
    }
  ): Promise<ApiResponse> {
    const response = await apiClient.patch<ApiResponse>(`/admin/gifts/catalog/${id}`, data);
    return response.data;
  },

  // ----- Notifications -----
  async getNotificationHistory(params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<ApiResponse<NotificationHistoryResponse>> {
    const response = await apiClient.get<ApiResponse<NotificationHistoryResponse>>(
      '/admin/notifications/history',
      { params }
    );
    return response.data;
  },

  // Send a push notification. `target` (NOT target_type) is the field the
  // server reads; supports broadcast, segment and specific-recipient targeting.
  // Upload a (square-cropped) push-notification image; returns its public URL.
  async uploadNotificationImage(
    image: { uri: string; mimeType?: string; fileName?: string }
  ): Promise<{ success: boolean; url?: string; error?: string }> {
    const ext = image.mimeType?.split('/')[1] || 'jpg';
    const formData = new FormData();
    formData.append('image', {
      uri: image.uri,
      type: image.mimeType || 'image/jpeg',
      name: image.fileName || `notification-${Date.now()}.${ext}`,
    } as any);
    const response = await apiClient.post<{ success: boolean; url?: string; error?: string }>(
      '/admin/notifications/upload-image',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return response.data;
  },

  async sendNotification(data: {
    title: string;
    body: string;
    target: string;
    platform?: 'all' | 'ios' | 'android';
    screen?: string;
    channel?: string;
    action_route?: string;
    image?: string;
    vendor_id?: string;
    target_user_id?: string;
    target_user_type?: string;
    target_vendor_ids?: string[];
    delivery_channels?: ('push' | 'whatsapp')[];
  }): Promise<ApiResponse<{ delivered?: number; failed?: number; whatsappSent?: number; whatsappFailed?: number; usersNotified?: number }>> {
    const response = await apiClient.post<ApiResponse<{ delivered?: number; failed?: number; whatsappSent?: number; whatsappFailed?: number; usersNotified?: number }>>(
      '/admin/notifications/send',
      data
    );
    return response.data;
  },

  async previewNotificationAudience(data: {
    target: string;
    platform?: 'all' | 'ios' | 'android';
    target_user_id?: string;
    target_user_type?: string;
    target_vendor_ids?: string[];
  }): Promise<ApiResponse<{ pushRecipients: number; whatsappRecipients: number }>> {
    const response = await apiClient.post<ApiResponse<{ pushRecipients: number; whatsappRecipients: number }>>(
      '/admin/notifications/preview',
      data
    );
    return response.data;
  },

  // Scheduled notifications — same payload as sendNotification + schedule fields.
  async listScheduledNotifications(params?: {
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<ScheduledNotificationsResponse>> {
    const response = await apiClient.get<ApiResponse<ScheduledNotificationsResponse>>(
      '/admin/notifications/scheduled',
      { params }
    );
    return response.data;
  },

  async createScheduledNotification(data: {
    title: string;
    body: string;
    target: string;
    platform?: 'all' | 'ios' | 'android';
    screen?: string;
    channel?: string;
    action_route?: string;
    vendor_id?: string;
    target_user_id?: string;
    target_user_type?: string;
    target_vendor_ids?: string[];
    next_run_at: string;
    repeat_cron?: string | null;
    repeat_timezone?: string | null;
  }): Promise<ApiResponse<ScheduledNotification>> {
    const response = await apiClient.post<ApiResponse<ScheduledNotification>>(
      '/admin/notifications/scheduled',
      data
    );
    return response.data;
  },

  async updateScheduledNotification(
    id: string,
    data: Partial<{
      title: string;
      body: string;
      target: string;
      platform: 'all' | 'ios' | 'android';
      screen: string;
      channel: string;
      action_route: string;
      vendor_id: string;
      target_user_id: string;
      target_user_type: string;
      target_vendor_ids: string[];
      next_run_at: string;
      repeat_cron: string | null;
      repeat_timezone: string | null;
    }>
  ): Promise<ApiResponse<ScheduledNotification>> {
    const response = await apiClient.patch<ApiResponse<ScheduledNotification>>(
      `/admin/notifications/scheduled/${id}`,
      data
    );
    return response.data;
  },

  async cancelScheduledNotification(id: string): Promise<ApiResponse> {
    const response = await apiClient.delete<ApiResponse>(
      `/admin/notifications/scheduled/${id}`
    );
    return response.data;
  },

  // Live search for vendors by name/email (notification targeting).
  async searchNotificationVendors(
    q: string
  ): Promise<ApiResponse<NotificationVendorOption[]>> {
    const response = await apiClient.get<ApiResponse<NotificationVendorOption[]>>(
      '/admin/notifications/vendors',
      { params: { q } }
    );
    return response.data;
  },

  // Live search for users (clients + vendors) by name/email.
  async searchNotificationUsers(
    q: string,
    type?: 'all' | 'client' | 'vendor'
  ): Promise<ApiResponse<NotificationUserOption[]>> {
    const response = await apiClient.get<ApiResponse<NotificationUserOption[]>>(
      '/admin/notifications/users',
      { params: type ? { q, type } : { q } }
    );
    return response.data;
  },

  // List vendors matching a verification / activity segment.
  async listNotificationVendorsByStatus(
    status: string
  ): Promise<ApiResponse<NotificationVendorOption[]>> {
    const response = await apiClient.get<ApiResponse<NotificationVendorOption[]>>(
      '/admin/notifications/vendors/list',
      { params: { status } }
    );
    return response.data;
  },

  // ----- Support -----
  async getSupportInboxStats(): Promise<ApiResponse<SupportInboxStats>> {
    const response = await apiClient.get<ApiResponse<SupportInboxStats>>(
      '/admin/support-inbox/stats'
    );
    return response.data;
  },

  async getSupportTicketsStats(): Promise<ApiResponse<SupportTicketsStats>> {
    const response = await apiClient.get<ApiResponse<SupportTicketsStats>>(
      '/admin/support/stats'
    );
    return response.data;
  },

  async getAllSupportTickets(params?: {
    status?: string;
    priority?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<SupportTicketsListResponse & { success: boolean; message?: string }> {
    const response = await apiClient.get<
      SupportTicketsListResponse & { success: boolean; message?: string }
    >('/admin/support/tickets', { params });
    return response.data;
  },

  async getSupportTicketById(id: string): Promise<ApiResponse<SupportTicket>> {
    const response = await apiClient.get<ApiResponse<SupportTicket>>(
      `/admin/support/tickets/${id}`
    );
    return response.data;
  },

  async replyToSupportTicket(id: string, message: string): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>(
      `/admin/support/tickets/${id}/reply`,
      { message }
    );
    return response.data;
  },

  async updateSupportTicketStatus(
    id: string,
    status: 'open' | 'in-progress' | 'resolved' | 'closed'
  ): Promise<ApiResponse> {
    const response = await apiClient.patch<ApiResponse>(
      `/admin/support/tickets/${id}/status`,
      { status }
    );
    return response.data;
  },

  async getRecentTransactions(
    limit = 10,
    page = 1,
    type?: string
  ): Promise<ApiResponse<AdminTransaction[]>> {
    const response = await apiClient.get<ApiResponse<AdminTransaction[]>>('/admin/transactions', {
      params: { limit, page, type },
    });
    return response.data;
  },

  // ----- Payments / Webhooks -----
  async getPaymentWebhookStats(params?: {
    range?: '24h' | '7d' | '30d';
    gateway?: 'all' | 'paystack' | string;
  }): Promise<ApiResponse<any>> {
    const response = await apiClient.get<ApiResponse<any>>('/admin/payments/webhooks/stats', {
      params,
    });
    return response.data;
  },

  async listPaymentWebhooks(params?: {
    range?: '24h' | '7d' | '30d';
    gateway?: 'all' | 'paystack' | string;
    status?: 'all' | 'success' | 'failed' | 'pending';
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<any[]>> {
    const response = await apiClient.get<ApiResponse<any[]>>('/admin/payments/webhooks', {
      params,
    });
    return response.data;
  },

  async getPaymentWebhookById(id: string): Promise<ApiResponse<any>> {
    const response = await apiClient.get<ApiResponse<any>>(`/admin/payments/webhooks/${id}`);
    return response.data;
  },

  async getUserActivity(): Promise<ApiResponse<any>> {
    const response = await apiClient.get<ApiResponse<any>>('/admin/user-activity');
    return response.data;
  },

  // ----- Vendors (Beauticians) -----
  // account_type: beautician (server default) | seller (shop-only accounts) | sellers (shop-only + beauticians with a shop) | all
  async getVendors(params?: {
    search?: string;
    location?: string;
    sort?: string;
    timeframe?: string;
    segment?: string;
    account_type?: 'beautician' | 'seller' | 'sellers' | 'all';
  }): Promise<ApiResponse<VendorRow[]>> {
    const response = await apiClient.get<ApiResponse<VendorRow[]>>('/admin/vendors', { params });
    return response.data;
  },

  async getVendorStats(accountType?: 'beautician' | 'seller' | 'sellers' | 'all'): Promise<ApiResponse<VendorStats>> {
    const response = await apiClient.get<ApiResponse<VendorStats>>('/admin/vendors/stats', {
      params: accountType ? { account_type: accountType } : undefined,
    });
    return response.data;
  },

  async getMostBookedVendors(
    timeframe: string = 'all',
    limit = 5
  ): Promise<ApiResponse<MostBookedVendor[]>> {
    const response = await apiClient.get<ApiResponse<MostBookedVendor[]>>(
      '/admin/vendors/most-booked',
      { params: { timeframe, limit } }
    );
    return response.data;
  },

  async getMostBookedServices(timeframe: string = 'all'): Promise<ApiResponse<MostBookedService[]>> {
    const response = await apiClient.get<ApiResponse<MostBookedService[]>>(
      '/admin/vendors/most-booked-services',
      { params: { timeframe } }
    );
    return response.data;
  },

  // ----- Subscriptions -----
  async getSubscriptionStats(): Promise<ApiResponse<SubscriptionStats>> {
    const response = await apiClient.get<ApiResponse<SubscriptionStats>>(
      '/admin/subscriptions/stats'
    );
    return response.data;
  },

  async getAllSubscriptions(params?: {
    status?: string;
    plan_id?: string;
    sort?: 'newest' | 'oldest' | 'expiring_soon';
    segment?: 'active_trials' | 'expiring_soon' | 'expired' | 'paid';
    search?: string;
  }): Promise<ApiResponse<Subscription[]>> {
    const response = await apiClient.get<ApiResponse<Subscription[]>>('/admin/subscriptions', {
      params,
    });
    return response.data;
  },

  async getVendorById(id: string): Promise<ApiResponse<VendorDetail>> {
    const response = await apiClient.get<ApiResponse<VendorDetail>>(`/admin/vendors/${id}`);
    return response.data;
  },

  // Edit a beautician's identity/profile fields (super admin only).
  // Send ONLY the fields that changed — the server diffs and audits each one.
  async updateVendorDetails(
    id: string,
    data: VendorEditableDetails
  ): Promise<ApiResponse<VendorDetailsUpdateResponse>> {
    const response = await apiClient.patch<ApiResponse<VendorDetailsUpdateResponse>>(
      `/admin/vendors/${id}/details`,
      data
    );
    return response.data;
  },

  // Edit history for one beautician — who changed what, when (super admin only).
  async getVendorAuditLog(
    id: string,
    limit = 50
  ): Promise<ApiResponse<{ entries: VendorAuditLogEntry[] }>> {
    const response = await apiClient.get<ApiResponse<{ entries: VendorAuditLogEntry[] }>>(
      `/admin/vendors/${id}/audit-log`,
      { params: { limit } }
    );
    return response.data;
  },

  async updateVendorStatus(id: string, status: VendorStatus): Promise<ApiResponse> {
    const response = await apiClient.patch<ApiResponse>(`/admin/vendors/${id}/status`, { status });
    return response.data;
  },

  async verifyVendor(id: string, verified: boolean): Promise<ApiResponse> {
    const response = await apiClient.patch<ApiResponse>(`/admin/vendors/${id}/verify`, {
      verified_status: verified,
    });
    return response.data;
  },

  // ── Create beautician / logo (admin) ──
  async createVendorAdmin(data: {
    business_name: string; first_name?: string; last_name?: string; email: string;
    phone_number?: string | null; location?: string; password: string; account_type: 'beautician' | 'seller';
  }): Promise<ApiResponse<{ vendor_id: string; business_name: string }>> {
    const response = await apiClient.post<ApiResponse<{ vendor_id: string; business_name: string }>>('/admin/vendors', data);
    return response.data;
  },

  async uploadVendorLogoAdmin(id: string, uri: string): Promise<ApiResponse<{ profile_picture: string }>> {
    const ext = (uri.split('.').pop() || 'jpg').toLowerCase().split('?')[0];
    const form = new FormData();
    form.append('image', { uri, name: `logo.${ext}`, type: `image/${ext === 'jpg' ? 'jpeg' : ext}` } as any);
    const response = await apiClient.post<ApiResponse<{ profile_picture: string }>>(`/admin/vendors/${id}/logo`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      transformRequest: (d) => d,
    });
    return response.data;
  },

  // ── Beautician services & pricing (super admin) ──
  async getVendorServicesAdmin(id: string): Promise<ApiResponse<AdminVendorService[]>> {
    // Server wraps the list: { services: [...] } — unwrap so callers get an array.
    const response = await apiClient.get<ApiResponse<{ services: AdminVendorService[] }>>(`/admin/vendors/${id}/services`, { params: { include_unavailable: 'true' } });
    const body = response.data;
    return { ...body, data: Array.isArray(body.data?.services) ? body.data.services : [] } as ApiResponse<AdminVendorService[]>;
  },

  // AI copy for the admin service form (same generator the beautician app uses).
  async generateServiceDescriptionAdmin(context: Record<string, unknown>): Promise<ApiResponse<{ text: string }>> {
    const response = await apiClient.post<ApiResponse<{ text: string }>>('/admin/ai/generate-description', { type: 'service', context });
    return response.data;
  },

  async getVendorServiceCategoriesAdmin(id: string): Promise<ApiResponse<{ global_categories: AdminServiceCategory[]; vendor_categories: AdminServiceCategory[] }>> {
    const response = await apiClient.get<ApiResponse<{ global_categories: AdminServiceCategory[]; vendor_categories: AdminServiceCategory[] }>>(`/admin/vendors/${id}/service-categories`);
    return response.data;
  },

  async createVendorServiceCategoryAdmin(id: string, name: string): Promise<ApiResponse<AdminServiceCategory>> {
    const response = await apiClient.post<ApiResponse<AdminServiceCategory>>(`/admin/vendors/${id}/service-categories`, { name });
    return response.data;
  },

  async createVendorServiceAdmin(id: string, data: AdminVendorServiceInput): Promise<ApiResponse<AdminVendorService>> {
    const response = await apiClient.post<ApiResponse<AdminVendorService>>(`/admin/vendors/${id}/services`, data);
    return response.data;
  },

  async updateVendorServiceAdmin(id: string, serviceId: number, data: AdminVendorServiceInput): Promise<ApiResponse<AdminVendorService>> {
    const response = await apiClient.put<ApiResponse<AdminVendorService>>(`/admin/vendors/${id}/services/${serviceId}`, data);
    return response.data;
  },

  async setVendorServiceAvailabilityAdmin(id: string, serviceId: number, isAvailable: boolean): Promise<ApiResponse<AdminVendorService>> {
    const response = await apiClient.patch<ApiResponse<AdminVendorService>>(`/admin/vendors/${id}/services/${serviceId}/availability`, { is_available: isAvailable });
    return response.data;
  },

  async deleteVendorServiceAdmin(id: string, serviceId: number): Promise<ApiResponse<null>> {
    const response = await apiClient.delete<ApiResponse<null>>(`/admin/vendors/${id}/services/${serviceId}`);
    return response.data;
  },

  // ── Beautician spotlight (client home carousel) ──
  async getSpotlights(): Promise<ApiResponse<SpotlightVendor[]>> {
    const response = await apiClient.get<ApiResponse<SpotlightVendor[]>>('/admin/spotlight');
    return response.data;
  },

  async spotlightVendor(id: string, until: string, priority = 1): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>(`/admin/vendors/${id}/spotlight`, { until, priority });
    return response.data;
  },

  async unspotlightVendor(id: string): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>(`/admin/vendors/${id}/unspotlight`, {});
    return response.data;
  },

  async extendVendorTrial(
    id: string,
    days: number = 30,
  ): Promise<ApiResponse<{ days_added: number; previous_trial_end: string | null; trial_end: string }>> {
    const response = await apiClient.post<ApiResponse<{ days_added: number; previous_trial_end: string | null; trial_end: string }>>(
      `/admin/vendors/${id}/extend-trial`,
      { days },
    );
    return response.data;
  },

  // ----- WhatsApp oversight -----
  async getAdminWhatsappStats(): Promise<ApiResponse<any>> {
    const r = await apiClient.get('/admin/whatsapp/stats');
    return r.data;
  },
  async getAdminWhatsappLinks(params?: { status?: string; search?: string }): Promise<ApiResponse<any[]>> {
    const r = await apiClient.get('/admin/whatsapp/links', { params });
    return r.data;
  },
  async getAdminWhatsappNotOptedIn(params?: { reason?: string; search?: string }): Promise<ApiResponse<any[]>> {
    const r = await apiClient.get('/admin/whatsapp/not-opted-in', { params });
    return r.data;
  },
  async getWhatsappBroadcastHistory(): Promise<ApiResponse<any[]>> {
    const r = await apiClient.get('/admin/whatsapp/broadcast/history');
    return r.data;
  },
  async getAdminWhatsappConversations(params?: { failed?: boolean; search?: string; source?: string }): Promise<ApiResponse<any[]>> {
    const r = await apiClient.get('/admin/whatsapp/conversations', { params });
    return r.data;
  },
  async getAdminWhatsappMessages(params?: { failed?: boolean; phone?: string; vendor_id?: string }): Promise<ApiResponse<any[]>> {
    const r = await apiClient.get('/admin/whatsapp/messages', { params });
    return r.data;
  },
  async adminUnlinkWhatsapp(vendorId: string): Promise<ApiResponse> {
    const r = await apiClient.post(`/admin/whatsapp/vendors/${vendorId}/unlink`);
    return r.data;
  },
  async adminResendWhatsappWelcome(vendorId: string): Promise<ApiResponse> {
    const r = await apiClient.post(`/admin/whatsapp/vendors/${vendorId}/resend-welcome`);
    return r.data;
  },
  async getWhatsappBroadcastAudience(audience: 'all' | 'active_only' | 'clients'): Promise<ApiResponse<{ count: number }>> {
    const r = await apiClient.get('/admin/whatsapp/broadcast/audience', { params: { audience } });
    return r.data;
  },
  async sendWhatsappBroadcast(message: string, audience: 'all' | 'active_only' | 'clients'): Promise<ApiResponse<{ total: number; sent: number; failed: number }>> {
    const r = await apiClient.post('/admin/whatsapp/broadcast', { message, audience });
    return r.data;
  },

  // ----- Tools > Leads Scraper -----
  async searchToolsLeads(query: string, maxPages?: number): Promise<ApiResponse<{ query: string; totalFound: number; totalInserted: number; totalSkipped: number; error?: string }>> {
    const r = await apiClient.post('/admin/tools/leads/search', { query, maxPages });
    return r.data;
  },
  async getToolsLeads(params?: { page?: number; limit?: number; search?: string; contacted?: string; city?: string; service_type?: string }): Promise<ApiResponse<{ leads: any[]; total: number; page: number; limit: number }>> {
    const r = await apiClient.get('/admin/tools/leads', { params });
    return r.data;
  },
  async updateToolsLead(id: string, updates: { contacted?: boolean; signed_up?: boolean; notes?: string }): Promise<ApiResponse<any>> {
    const r = await apiClient.patch(`/admin/tools/leads/${id}`, updates);
    return r.data;
  },
  async getToolsPendingRegistrations(): Promise<ApiResponse<{ pending: any[]; escalated: any[]; in_flight: any[]; registered: any[]; warning?: string }>> {
    const r = await apiClient.get('/admin/tools/leads/pending-registrations');
    return r.data;
  },
  async updateToolsPendingRegistration(leadId: string, action: 'mark_registered' | 'reset_to_human'): Promise<ApiResponse> {
    const r = await apiClient.post('/admin/tools/leads/pending-registrations', { leadId, action });
    return r.data;
  },

  // ----- Tools > WhatsApp Outreach -----
  async getToolsOutreachStats(): Promise<ApiResponse<{ totalLeads: number; contacted: number; pendingReply: number; linkSent: number; escalated: number; declined: number }>> {
    const r = await apiClient.get('/admin/tools/whatsapp/stats');
    return r.data;
  },
  async getToolsOutreachTemplates(): Promise<ApiResponse<any[]>> {
    const r = await apiClient.get('/admin/tools/whatsapp/templates');
    return r.data;
  },
  async sendToolsBulkOutreach(leadIds: string[], templateName?: string, languageCode?: string, message?: string): Promise<ApiResponse<{ sent: number; failed: number; skipped: number }>> {
    const r = await apiClient.post('/admin/tools/whatsapp/send', { leadIds, templateName, languageCode, message });
    return r.data;
  },
  async getToolsOutreachConversations(params?: { before?: string }): Promise<ApiResponse<any[]> & { nextCursor?: string | null; hasMore?: boolean }> {
    const r = await apiClient.get('/admin/tools/whatsapp/conversations', { params });
    return r.data;
  },
  async getToolsOutreachMessages(phone: string): Promise<ApiResponse<any[]>> {
    const r = await apiClient.get('/admin/tools/whatsapp/messages', { params: { phone } });
    return r.data;
  },
  async sendToolsOutreachReply(payload: { phone: string; text?: string; templateName?: string; languageCode?: string; message?: string }): Promise<ApiResponse<{ messageId: string | null }>> {
    const r = await apiClient.post('/admin/tools/whatsapp/reply', payload);
    return r.data;
  },

  // ----- Users -----
  async getUsers(params?: {
    search?: string;
    sort?: string;
    segment?: string;
  }): Promise<ApiResponse<UserRow[]>> {
    const response = await apiClient.get<ApiResponse<UserRow[]>>('/admin/users', { params });
    return response.data;
  },

  async getUserStats(): Promise<ApiResponse<UserStats>> {
    const response = await apiClient.get<ApiResponse<UserStats>>('/admin/users/stats');
    return response.data;
  },

  // Full client profile + activity (server returns {user, bookings, bookingStats,
  // totalSpent, favorites, wallet, referralInfo})
  async getUserById(id: string): Promise<ApiResponse<UserDetail>> {
    const response = await apiClient.get<ApiResponse<UserDetail>>(`/admin/users/${id}`);
    return response.data;
  },

  // Edit a client's profile fields (super/support admin). Send ONLY changed
  // fields — the server diffs and audits each one; empty string clears to null.
  async updateClientDetails(
    clientId: string,
    data: ClientEditableDetails
  ): Promise<ApiResponse<ClientDetailsUpdateResponse>> {
    const response = await apiClient.patch<ApiResponse<ClientDetailsUpdateResponse>>(
      `/admin/clients/${clientId}/details`,
      data
    );
    return response.data;
  },

  // Edit history for one client — who changed what, when (super/support admin).
  async getClientAuditLog(
    clientId: string,
    limit = 50
  ): Promise<ApiResponse<{ entries: ClientAuditLogEntry[] }>> {
    const response = await apiClient.get<ApiResponse<{ entries: ClientAuditLogEntry[] }>>(
      `/admin/clients/${clientId}/audit-log`,
      { params: { limit } }
    );
    return response.data;
  },

  // ----- Waitlist -----
  async getWaitlist(params?: {
    search?: string;
    userType?: 'all' | 'client' | 'vendor';
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<WaitlistResponse>> {
    const response = await apiClient.get<ApiResponse<WaitlistResponse>>('/admin/waitlist', {
      params,
    });
    return response.data;
  },

  // ----- KYC -----
  async getKycVerifications(params?: {
    status?: KycStatus | 'all';
    document_type?: KycDocumentType | 'all';
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<KycListResponse>> {
    const response = await apiClient.get<ApiResponse<KycListResponse>>('/admin/kyc', { params });
    return response.data;
  },

  async updateKycStatus(
    vendorId: string,
    documentType: KycDocumentType,
    status: KycStatus
  ): Promise<ApiResponse> {
    const response = await apiClient.patch<ApiResponse>(`/admin/kyc/${vendorId}/status`, {
      document_type: documentType,
      status,
    });
    return response.data;
  },

  async getKycWebhookStats(params?: {
    range?: '24h' | '7d' | '30d';
    provider?: 'all' | 'dojah' | string;
  }): Promise<ApiResponse<any>> {
    const response = await apiClient.get<ApiResponse<any>>('/admin/kyc/webhooks/stats', {
      params,
    });
    return response.data;
  },

  async listKycWebhooks(params?: {
    range?: '24h' | '7d' | '30d';
    provider?: 'all' | 'dojah' | string;
    status?: 'all' | 'success' | 'failed' | 'pending';
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<any[]>> {
    const response = await apiClient.get<ApiResponse<any[]>>('/admin/kyc/webhooks', {
      params,
    });
    return response.data;
  },

  async getKycWebhookById(id: string): Promise<ApiResponse<any>> {
    const response = await apiClient.get<ApiResponse<any>>(`/admin/kyc/webhooks/${id}`);
    return response.data;
  },

  // ----- Sidebar badge counts -----
  async getSidebarCounts(): Promise<
    ApiResponse<{ chatSessions: number; emailTickets: number; unreadAdminNotifications?: number }>
  > {
    const response = await apiClient.get<
      ApiResponse<{ chatSessions: number; emailTickets: number; unreadAdminNotifications?: number }>
    >('/admin/sidebar-counts');
    return response.data;
  },

  // ----- Admin Inbox -----
  async getAdminInbox(
    options: { limit?: number; offset?: number; unread_only?: boolean } = {}
  ): Promise<ApiResponse<AdminInboxResponse>> {
    const response = await apiClient.get<ApiResponse<AdminInboxResponse>>('/admin/inbox', {
      params: options,
    });
    return response.data;
  },

  async markAdminInboxRead(id: number): Promise<ApiResponse<{ unread: number }>> {
    const response = await apiClient.post<ApiResponse<{ unread: number }>>(
      `/admin/inbox/${id}/read`
    );
    return response.data;
  },

  async markAllAdminInboxRead(): Promise<ApiResponse<{ updated: number }>> {
    const response = await apiClient.post<ApiResponse<{ updated: number }>>(
      '/admin/inbox/read-all'
    );
    return response.data;
  },

  // ----- Activity Logs -----
  async getLogs(params?: {
    category?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<LogsListResponse>> {
    const response = await apiClient.get<ApiResponse<LogsListResponse>>('/admin/logs', {
      params,
    });
    return response.data;
  },

  async getLogStats(params?: {
    startDate?: string;
    endDate?: string;
  }): Promise<ApiResponse<LogStats>> {
    const response = await apiClient.get<ApiResponse<LogStats>>('/admin/logs/stats', {
      params,
    });
    return response.data;
  },

  // ----- Audit Logs (client/beautician action trail) -----
  async getAuditLogs(params?: {
    actor_type?: string;
    actor_id?: string;
    status?: 'success' | 'failed';
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<AuditLogsListResponse>> {
    const response = await apiClient.get<ApiResponse<AuditLogsListResponse>>('/admin/audit-logs', {
      params,
    });
    return response.data;
  },

  async getAuditLogStats(params?: {
    startDate?: string;
    endDate?: string;
  }): Promise<ApiResponse<AuditLogStats>> {
    const response = await apiClient.get<ApiResponse<AuditLogStats>>('/admin/audit-logs/stats', {
      params,
    });
    return response.data;
  },

  async getLoginLogs(params?: {
    status?: 'all' | 'success' | 'failed' | 'rate_limited' | 'password_reset' | 'otp';
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<LogsListResponse>> {
    const response = await apiClient.get<ApiResponse<LogsListResponse>>(
      '/admin/security/login-logs',
      { params }
    );
    return response.data;
  },

  // ----- System & Security (super_admin only) -----
  async getSecurityDashboard(
    range: SecurityRange = '24h'
  ): Promise<ApiResponse<SecurityDashboard>> {
    const response = await apiClient.get<ApiResponse<SecurityDashboard>>(
      '/admin/security/dashboard',
      { params: { range } }
    );
    return response.data;
  },

  async getSystemHealth(): Promise<ApiResponse<SystemHealth>> {
    const response = await apiClient.get<ApiResponse<SystemHealth>>('/admin/system/health');
    return response.data;
  },

  // ----- Push notifications -----
  async registerPushToken(data: {
    token: string;
    type?: string;
    platform: string;
  }): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>(
      '/admin/notifications/register-token',
      data
    );
    return response.data;
  },

  async clearPushToken(token?: string): Promise<ApiResponse> {
    const response = await apiClient.post<ApiResponse>(
      '/admin/notifications/clear-token',
      token ? { token } : {}
    );
    return response.data;
  },
};
