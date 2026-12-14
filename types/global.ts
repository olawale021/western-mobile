export type AdminRole = 'super_admin' | 'product_admin' | 'viewer' | 'support_admin';

export interface Admin {
  admin_id: string;
  name: string;
  email: string;
  role: AdminRole;
  products?: string[];
  userType: 'admin';
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: any[];
  /** Some endpoints put the failure reason here instead of in `message`. */
  error?: string;
  error_code?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  statusSummary?: {
    successful: number;
    pending: number;
    failed: number;
  };
}

export interface AdminLoginResponse {
  admin: Omit<Admin, 'userType'>;
  token: string;
}

export interface DashboardStats {
  totalVendors?: number;
  activeVendors?: number;
  totalUsers?: number;
  activeUsers?: number;
  bookingsThisWeek?: number;
  revenueGenerated?: number;
  totalServiceFee?: number;
  [key: string]: any;
}

export interface VendorRow {
  vendor_id: string;
  name: string;
  business_name: string;
  category?: string;
  status: 'active' | 'pending' | 'suspended' | 'inactive' | 'deactivated' | string;
  location?: string | null;
  date_joined?: string;
  rating?: number;
  profile_picture?: string | null;
  current_plan?: string;
  trial_days_remaining?: number;
  trial_end?: string | null;
  verified_status: boolean;
  nin_status?: string;
  cac_status?: string;
  [key: string]: any;
}

export type VendorStatus = 'active' | 'pending' | 'suspended' | 'inactive';

/** Fields a super admin may edit via PATCH /admin/vendors/:id/details */
export interface VendorEditableDetails {
  first_name?: string | null;
  last_name?: string | null;
  business_name?: string | null;
  email?: string | null;
  phone_number?: string | null;
  location?: string | null;
  bio?: string | null;
  website?: string | null;
  instagram_username?: string | null;
}

export interface VendorDetailsUpdateResponse {
  vendor: VendorEditableDetails & { vendor_id: string };
  changes: Record<string, { from: string | null; to: string | null }>;
}

export interface VendorAuditLogEntry {
  id: string | number;
  admin_id: string | null;
  admin_name?: string | null;
  admin_email?: string | null;
  action: string;
  details: {
    vendor_id?: string;
    business_name?: string | null;
    admin_email?: string | null;
    changes?: Record<string, { from: string | null; to: string | null }>;
    [key: string]: any;
  } | null;
  ip_address?: string | null;
  created_at: string;
}

/** Row from GET /admin/spotlight (bookanizer-server services/vendors/spotlight.ts). */
export interface SpotlightVendor {
  vendor_id: string;
  business_name: string;
  profile_slug: string | null;
  profile_picture: string | null;
  cover_image: string | null;
  location: string | null;
  is_verified: boolean;
  spotlight_until: string;
  spotlight_priority: number;
}

export interface VendorDetail {
  vendor: {
    vendor_id: string;
    business_name?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
    phone_number?: string | null;
    bio?: string | null;
    location?: string | null;
    website?: string | null;
    instagram_username?: string | null;
    status?: string;
    verified_status?: boolean;
    profile_picture?: string | null;
    average_rating?: number;
    current_plan?: string;
    created_at?: string;
    [key: string]: any;
  };
  categories?: Array<{ name?: string }>;
  services?: any[];
  workers?: any[];
  images?: any[];
  bookingStats?: {
    total?: number;
    completed?: number;
    cancelled?: number;
    pending?: number;
    [key: string]: any;
  };
  wallet?: { balance?: number; pending_balance?: number };
  subscription?: any;
  subscriptionTransactions?: any[];
  verification?: any[];
  /** 'seller' for shop-only "Join Marketplace" accounts. */
  account_type?: 'beautician' | 'seller';
  /** Marketplace shop summary; null when the vendor has no shop. */
  shop?: {
    shop: {
      store_name: string;
      status: string;
      paused_reason?: string | null;
      admin_note?: string | null;
      pickup_enabled?: boolean;
      delivery_enabled?: boolean;
      auto_decline_count?: number | null;
      created_at?: string;
    };
    products: { active: number; total: number };
    orders: { count: number; gmv: number };
    recent_orders: { order_id: string; order_number: string; status: string; total: number; created_at: string }[];
  } | null;
  trialStatus?: {
    inTrial: boolean;
    daysRemaining: number;
    expiresAt: string | null;
  };
  [key: string]: any;
}

/** Fields an admin may edit via PATCH /admin/clients/:id/details */
export interface ClientEditableDetails {
  full_name?: string | null;
  email?: string | null;
  phone_number?: string | null;
  location?: string | null;
}

export interface ClientDetailsUpdateResponse {
  client: ClientEditableDetails & { client_id: string; is_guest?: boolean };
  changes: Record<string, { from: string | null; to: string | null }>;
}

/** Same shape as the vendor audit log — entries for 'update_client_details' etc. */
export type ClientAuditLogEntry = VendorAuditLogEntry;

/** GET /admin/users/:user_id — full client profile + activity */
export interface UserDetail {
  user: {
    client_id: string;
    full_name?: string | null;
    email?: string | null;
    phone_number?: string | null;
    location?: string | null;
    is_guest?: boolean;
    status?: string;
    profile_picture?: string | null;
    created_at?: string;
    [key: string]: any;
  };
  bookings?: Array<{
    booking_id: string;
    status?: string;
    total_amount?: number | string;
    appointment_date?: string;
    created_at?: string;
    vendors?: { business_name?: string | null } | null;
    services?: { title?: string | null } | null;
    [key: string]: any;
  }>;
  bookingStats?: {
    total?: number;
    completed?: number;
    pending?: number;
    confirmed?: number;
    cancelled?: number;
  };
  totalSpent?: number;
  favorites?: Array<{
    vendor_id?: string;
    business_name?: string | null;
    profile_picture?: string | null;
    average_rating?: number;
  } | null>;
  wallet?: { balance?: number; pending_balance?: number };
  referralInfo?: {
    referral_code?: string;
    total_referrals?: number;
    total_points_earned?: number;
  } | null;
  [key: string]: any;
}

export interface UserRow {
  client_id: string;
  name: string;
  email: string;
  phone_number?: string;
  status: 'active' | 'suspended' | 'deactivated' | string;
  date_joined: string;
  total_bookings?: number;
  bookings_last_30d?: number;
  profile_picture?: string | null;
  [key: string]: any;
}

export interface UserStats {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;

  newUsers24h: number;
  newUsers7d: number;
  newUsers30d: number;
  newUsers7dDelta: number;
  newUsers30dDelta: number;
  dailySignups: { date: string; day: string; users: number }[];

  activeLast30d: number;
  withBookings: number;
  noBookings: number;
  repeatClients: number;
  dormant: number;
  avgBookingsPerUser: number;

  oauthUsers: number;
  emailUsers: number;
  referredUsers: number;

  twoFactorEnabled: number;
  twoFactorAdoptionPct: number;
  withProfilePicture: number;
  withoutProfilePicture: number;
  profileComplete: number;
  profileCompletionPct: number;
  [key: string]: any;
}

export interface WaitlistEntry {
  id?: string;
  email: string;
  first_name?: string;
  last_name?: string;
  user_type?: string;
  created_at?: string;
  [key: string]: any;
}

export interface WaitlistResponse {
  entries: WaitlistEntry[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
  stats: {
    total: number;
    clients: number;
    vendors: number;
  };
}

export type KycStatus = 'pending' | 'verified' | 'failed';
export type KycDocumentType = 'NIN' | 'CAC' | string;

export interface KycSubmission {
  verification_id: string;
  vendor_id: string;
  vendor_name: string;
  vendor_email: string;
  vendor_profile_picture: string | null;
  document_type: KycDocumentType;
  document_number?: string;
  document_file?: string;
  status: KycStatus;
  failure_reason?: string | null;
  attempt_count?: number;
  verified_by?: string | null;
  submitted_at?: string;
  reviewed_at?: string | null;
  [key: string]: any;
}

export interface KycStats {
  total: number;
  pending: number;
  verified: number;
  failed: number;
  nin_verified?: number;
  cac_verified?: number;
}

export interface KycPagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface KycListResponse {
  verifications: KycSubmission[];
  pagination: KycPagination;
  stats: KycStats;
}

export interface RevenuePoint {
  day: string;
  amount: number;
  date: string;
}

export interface UserGrowthPoint {
  day: string;
  users: number;
  clients: number;
  vendors: number;
  date: string;
}

export interface VendorStats {
  totalVendors: number;
  activeVendors: number;
  pendingApproval: number;
  inactiveVendors: number;
  verifiedVendors: number;
  unverifiedVendors: number;

  newVendors24h: number;
  newVendors7d: number;
  newVendors30d: number;
  newVendors7dDelta: number;
  newVendors30dDelta: number;
  dailySignups: { date: string; day: string; users: number }[];

  activeLast30d: number;
  withBookings: number;
  noBookings: number;
  repeatVendors: number;
  dormant: number;
  avgBookingsPerVendor: number;

  oauthVendors: number;
  emailVendors: number;
  referredVendors: number;

  twoFactorEnabled: number;
  twoFactorAdoptionPct: number;
  withProfilePicture: number;
  withoutProfilePicture: number;
  profileComplete: number;
  profileCompletionPct: number;

  planFree: number;
  planBasic: number;
  planPremium: number;
  planTrial: number;
  [key: string]: any;
}

export interface MostBookedVendor {
  vendor_id: string;
  name: string;
  business_name: string;
  profile_picture?: string | null;
  bookings_count: number;
}

export interface MostBookedService {
  name: string;
  bookings: number;
  color: string;
}

export interface SubscriptionStats {
  totalSubscriptions: number;
  activeSubscriptions: number;
  freePlan: number;
  basicPlan: number;
  premiumPlan: number;
  trialPlan: number;
  /** in kobo — divide by 100 for Naira */
  totalRevenue: number;
  activeTrials?: number;
  expiringSoon?: number;
  expired?: number;
  paidSubs?: number;
}

export type SubscriptionPlan = 'free' | 'basic' | 'premium' | 'trial' | string;

export interface Subscription {
  subscription_id: string;
  vendor_id: string;
  vendor_name: string;
  vendor_email?: string;
  vendor_profile_picture?: string | null;
  plan_id: SubscriptionPlan;
  billing_cycle?: string | null;
  status: string;
  start_date?: string;
  end_date?: string;
  next_billing_date?: string;
  auto_renew?: boolean;
  trial_start?: string | null;
  trial_end?: string | null;
  created_at: string;
  payment_count: number;
  amount?: number;
  [key: string]: any;
}

export interface BookingStats {
  today: number;
  completed: number;
  pending: number;
  expired: number;
}

export interface BookingRow {
  booking_id: string;
  client_name: string;
  vendor: string;
  service_booked: string;
  booking_status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'expired' | string;
  payment_status: 'unpaid' | 'deposit_paid' | 'fully_paid' | string;
  amount: number;
  date: string;
  time: string;
  is_guest_booking?: boolean;
  paid_with_gift?: boolean;
  gift_amount_paid?: number;
  [key: string]: any;
}

export interface BookingsListResponse {
  bookings: BookingRow[];
  total: number;
  page: number;
  limit: number;
}

export interface BookingDetail {
  booking_id: string;
  client_name: string;
  client_email?: string;
  client_phone?: string;
  vendor: string;
  vendor_location?: string;
  service_booked: string;
  booking_status: string;
  payment_status: string;
  amount: number;
  deposit_amount?: number;
  remaining_amount?: number;
  service_price?: number;
  commission_fee?: number;
  vat_fee?: number;
  promo_code?: string;
  discount_amount?: number;
  date: string;
  appointment_date?: string;
  time: string;
  start_time?: string;
  end_time?: string;
  duration_minutes?: number;
  vendor_id?: string;
  worker_id?: string | null;
  worker_name?: string;
  confirmation_code?: string;
  booking_notes?: string;
  cancellation_reason?: string;
  is_guest_booking?: boolean;
  paid_with_gift?: boolean;
  gift_amount_paid?: number;
  is_home_service?: boolean;
  service_address?: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: any;
}

export interface ReportsData {
  stats: {
    totalBookings: number;
    totalRevenue: number;
    totalVendors: number;
    totalUsers: number;
  };
  bookingTrend: { day: string; count: number }[];
  topCategories: { name: string; count: number }[];
}

export type ReportsTimeframe = 'week' | 'month' | 'year' | 'all';

export interface Promotion {
  promo_id: string;
  promo_code: string;
  promo_name: string;
  promo_type: string;
  discount_value: number;
  applies_to?: string;
  start_date: string;
  end_date: string;
  status: 'active' | 'scheduled' | 'expired' | string;
  redemptions: number;
  max_redemptions?: number | null;
  max_per_user?: number | null;
  min_purchase_amount?: number | null;
  created_at: string;
  [key: string]: any;
}

export interface PromotionStats {
  activePromotions: number;
  expiredPromotions: number;
  totalRedemptions: number;
}

export interface PromotionsResponse {
  promotions: Promotion[];
  stats: PromotionStats;
}

export interface AdminNotification {
  id?: string;
  notification_id?: string;
  title: string;
  body?: string;
  message?: string;
  target_type?: string;
  recipient_type?: string;
  vendor_id?: string | null;
  vendor_name?: string | null;
  client_id?: string | null;
  status?: string;
  delivered_count?: number;
  failed_count?: number;
  created_at?: string;
  [key: string]: any;
}

export interface NotificationStats {
  totalSent: number;
  sentToday: number;
  totalTokens: number;
  iosTokens?: number;
  androidTokens?: number;
  webTokens?: number;
}

export interface NotificationHistoryResponse {
  notifications: AdminNotification[];
  stats: NotificationStats;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ScheduledNotification {
  id: string;
  title: string;
  body: string;
  target: string;
  platform?: 'all' | 'ios' | 'android' | null;
  screen?: string | null;
  channel?: string | null;
  vendor_id?: string | null;
  target_user_id?: string | null;
  target_user_type?: 'client' | 'vendor' | 'team_member' | null;
  target_vendor_ids?: string[] | null;
  action_route?: string | null;
  next_run_at: string;
  repeat_cron?: string | null;
  repeat_timezone?: string | null;
  status: 'pending' | 'active' | 'sent' | 'cancelled' | 'failed';
  sent_count: number;
  last_run_at?: string | null;
  last_error?: string | null;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScheduledNotificationsResponse {
  notifications: ScheduledNotification[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface NotificationVendorOption {
  vendor_id: string;
  business_name: string;
  owner_name?: string | null;
  email?: string;
}

export interface NotificationUserOption {
  user_id: string;
  name: string;
  email: string;
  user_type: string;
}

export interface SupportInboxStats {
  open_chats: number;
  escalated_chats: number;
  open_tickets: number;
  my_assigned: number;
  resolved_today: number;
}

export interface SupportTicket {
  ticket_id: string;
  raised_by?: string;
  issue_type?: string;
  status: 'open' | 'in-progress' | 'resolved' | 'closed' | string;
  handled_by?: string | null;
  user_type: 'client' | 'vendor' | string;
  user_name: string;
  user_email: string;
  user_phone?: string;
  subject: string;
  message: string;
  priority: 'low' | 'medium' | 'high' | 'urgent' | string;
  admin_reply?: string | null;
  created_at: string;
  updated_at?: string;
  resolved_at?: string | null;
  related_booking_id?: string | null;
  [key: string]: any;
}

export interface SupportTicketsStats {
  total: number;
  open: number;
  resolved: number;
  /** 0-5 scale */
  satisfactionScore: number;
}

export interface SupportTicketsListResponse {
  data: SupportTicket[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface AdminEmailSend {
  id: number;
  subject: string;
  body_html?: string;
  template_key?: string | null;
  target?: string;
  target_filter?: any;
  recipients_count: number;
  sent_count: number;
  failed_count: number;
  status: 'queued' | 'sending' | 'sent' | 'failed' | string;
  sent_by?: string | null;
  created_at: string;
  completed_at?: string | null;
  [key: string]: any;
}

export interface AdminEmailHistoryResponse {
  sends: AdminEmailSend[];
  stats: { totalSent: number; sentToday: number };
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export type ChatSessionStatus =
  | 'ai_handling'
  | 'escalated'
  | 'admin_handling'
  | 'resolved'
  | string;

export interface ChatTurn {
  id: string;
  session_id: string;
  role: 'user' | 'ai' | 'admin' | string;
  content: string;
  image_url?: string | null;
  file_url?: string | null;
  file_name?: string | null;
  file_size?: number | null;
  file_type?: string | null;
  created_at: string;
  [key: string]: any;
}

export interface ChatFileUploadResponse {
  url: string;
  path: string;
  name: string;
  size: number;
  type: string;
}

export interface ChatImageUploadResponse {
  url: string;
  path: string;
}

export interface ChatSession {
  id: string;
  status: ChatSessionStatus;
  user_id?: string | null;
  user_type?: string | null;
  user_name?: string | null;
  business_name?: string | null;
  vendor_id?: string | null;
  assigned_admin_id?: string | null;
  last_message_at?: string;
  created_at?: string;
  escalated_at?: string | null;
  resolved_at?: string | null;
  last_message?: { role: string; content: string; created_at: string } | null;
  [key: string]: any;
}

export interface ChatSessionsListResponse {
  sessions: ChatSession[];
  total: number;
  page: number;
  limit: number;
}

export interface ChatSessionDetail {
  session: ChatSession;
  turns: ChatTurn[];
}

export interface CannedResponse {
  id: string;
  title: string;
  content: string;
  category: string | null;
  shortcut: string | null;
  is_global: boolean;
  usage_count: number;
}

export interface CannedResponsesResponse {
  responses: CannedResponse[];
  categories: string[];
}

export interface AdminTransaction {
  id: string;
  user: {
    name: string;
    type: string;
    avatar?: string;
  };
  type: string;
  amount: number;
  status: 'Successful' | 'Pending' | 'Failed' | string;
  date?: string;
  description?: string;
  explanation?: string;
  referenceType?: string;
  referenceId?: string;
  balanceBefore?: number | null;
  balanceAfter?: number | null;
  metadata?: Record<string, any>;
  servicePrice?: number | null;
  serviceFee?: number | null;
  vatFee?: number | null;
  booking?: {
    booking_id?: string;
    appointment_date?: string;
    service_name?: string;
    vendor_name?: string;
    client_name?: string;
    start_time?: string;
    end_time?: string;
    status?: string;
    paid_amount?: number;
    service_price?: number;
    promo_code?: string;
    discount_amount?: number;
    [key: string]: any;
  } | null;
  [key: string]: any;
}

export interface ReferralStats {
  totalReferrals: number;
  successfulSignUps: number;
  totalRewardsPaid: number;
  pendingRewards: number;
  userReferrals: number;
  vendorReferrals: number;
  clientAvailablePoints: number;
  vendorAvailablePoints: number;
}

export interface TopReferrer {
  id: string;
  name: string;
  type: 'user' | 'vendor';
  referralCount: number;
  profileImage?: string | null;
}

export interface Referral {
  referral_code: string;
  referrer_id: string;
  referrer_name: string;
  referrer_type: 'user' | 'vendor';
  referrer_profile_pic?: string | null;
  referred_name: string;
  referred_type: 'user' | 'vendor';
  referred_profile_pic?: string | null;
  status: 'pending' | 'completed' | string;
  reward: number;
  created_at: string;
  [key: string]: any;
}

export interface ReferralsResponse {
  stats: ReferralStats;
  topReferrers: TopReferrer[];
  referrals: Referral[];
}

export interface SpecialReferralCode {
  id: string;
  code: string;
  description: string | null;
  bonus_points: number;
  max_uses: number | null;
  current_uses: number;
  is_active: boolean;
  expires_at: string | null;
  created_by: string | null;
  created_at: string;
}

export interface BookingCategory {
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface BookingsBreakdown {
  total: number;
  percentageChange: number;
  categories: BookingCategory[];
}

// ----- Activity Logs -----
export interface LogEntry {
  log_id: string;
  event_type: string;
  entity_id: string | null;
  entity_type: string | null;
  details: Record<string, any> | null;
  created_at: string;
}

export interface LogsListResponse {
  logs: LogEntry[];
  total: number;
}

export interface LogStats {
  total: number;
  auth: number;
  booking: number;
  payment: number;
  kyc: number;
  webhook: number;
  admin: number;
  system: number;
}

// ----- Audit Logs (client/beautician action trail) -----
export interface AuditLogEntry extends LogEntry {
  actor_id: string | null;
  actor_type: string | null;
  ip_address: string | null;
}

export interface AuditLogsListResponse {
  logs: AuditLogEntry[];
  total: number;
}

export interface AuditLogStats {
  total: number;
  client: number;
  vendor: number;
  team_member: number;
  guest: number;
}

// ----- Security Dashboard -----
export type SecurityRange = '24h' | '7d' | '30d';

export interface SecurityMetrics {
  failedLogins: number;
  successfulLogins: number;
  passwordResets: number;
  otpActivity: number;
  rateLimited: number;
  blockedIPs: number;
  suspiciousIPs: number;
  adminLogins: number;
  lockedAccounts: number;
}

export interface SuspiciousIP {
  ip: string;
  attempts: number;
  lastSeen: string | null;
  blocked: boolean;
}

export interface SecurityRecentEvent {
  log_id: string;
  event_type: string;
  email: string | null;
  status: string | null;
  reason: string | null;
  ip: string | null;
  created_at: string;
}

export interface SecurityDashboard {
  range: SecurityRange;
  metrics: SecurityMetrics;
  loginAttemptsChart: Array<{ date: string; successful: number; failed: number }>;
  eventVolumeByCategory: Array<{ category: string; count: number }>;
  topSuspiciousIPs: SuspiciousIP[];
  recentEvents: SecurityRecentEvent[];
}

// ----- System Health -----
export type ServiceStatus = 'healthy' | 'degraded' | 'down' | 'unknown';

export interface ServiceCheck {
  name: string;
  status: ServiceStatus;
  responseMs?: number | null;
  configured: boolean;
  details: Record<string, any>;
  error?: string;
}

export interface CronJob {
  name: string;
  schedule: string;
  running: boolean;
  description: string;
}

export interface SystemHealth {
  status: ServiceStatus;
  checked_at: string;
  environment: string;
  uptime_seconds: number;
  uptime_human: string;
  memory: {
    heap_used_mb: number;
    heap_total_mb: number;
    rss_mb: number;
  };
  services: ServiceCheck[];
  cron_jobs: CronJob[];
}

// ─── Customer context (chat session sidebar parity with web) ─────────────
export interface CustomerProfile {
  client_id?: string;
  vendor_id?: string;
  full_name: string;
  business_name?: string;
  email: string;
  phone_number: string | null;
  created_at: string;
  profile_picture: string | null;
  user_type: 'client' | 'vendor';
  verified_status?: boolean;
  current_plan?: string;
  status?: string;
  average_rating?: number;
  loyalty_points?: number;
}

export interface CustomerBookingEntry {
  booking_id: string;
  status: string;
  payment_status: string;
  total_amount: string;
  appointment_date: string;
  appointment_time: string;
  created_at: string;
  vendor_name: string;
  client_name: string;
  service_name: string;
}

export interface CustomerTicketEntry {
  ticket_id: string;
  subject: string;
  status: string;
  priority: string;
  created_at: string;
  resolved_at: string | null;
}

export interface CustomerChatSessionEntry {
  id: string;
  status: string;
  subject: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface CustomerContextData {
  profile: CustomerProfile;
  bookings: CustomerBookingEntry[];
  bookingStats: {
    total: number;
    completed: number;
    pending: number;
    confirmed: number;
    cancelled: number;
  };
  totalSpent: number;
  wallet: {
    client: { balance: number; pending_balance: number } | null;
    vendor: { balance: number; pending_balance: number } | null;
  };
  profiles: CustomerProfile[];
  tickets: CustomerTicketEntry[];
  chatSessions: CustomerChatSessionEntry[];
}

// ─── Admin Inbox (receive-side notifications for admins) ────────────────
export interface AdminInboxItem {
  id: number;
  type: string;
  title: string;
  body: string;
  data: any;
  link: string | null;
  read: boolean;
  created_at: string;
}

export interface AdminInboxResponse {
  items: AdminInboxItem[];
  total: number;
  unread: number;
}

// ─── Website Analytics (PostHog-sourced) ─────────────────────────────────
export type AnalyticsRange = '24h' | '7d' | '30d' | '90d';

export interface AnalyticsNamedCount {
  name: string;
  views: number;
}

export interface WebsiteAnalytics {
  range: AnalyticsRange;
  totals: { pageviews: number; unique_visitors: number };
  top_pages: AnalyticsNamedCount[];
  top_referrers: AnalyticsNamedCount[];
  geo: AnalyticsNamedCount[];
  devices: AnalyticsNamedCount[];
}

export const STORAGE_KEYS = {
  ADMIN_DATA: 'admin_data',
  AUTH_TOKEN: 'admin_auth_token',
  REFRESH_TOKEN: 'admin_refresh_token',
  UPDATE_ID: 'update_id',
} as const;
