import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { adminApi } from '../../services/api';
import { pickSquareImage } from '../../utils/pickImage';
import { NotificationUserOption, NotificationVendorOption } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

export type Opt = { value: string; label: string };

type TargetKind = 'all' | 'clients' | 'vendors' | 'specific_user';

const TARGETS: { value: TargetKind; label: string }[] = [
  { value: 'all', label: 'All Users' },
  { value: 'clients', label: 'Clients' },
  { value: 'vendors', label: 'Beauticians' },
  { value: 'specific_user', label: 'Specific User' },
];

export const VENDOR_SUBTARGETS: Opt[] = [
  { value: 'all_vendors', label: 'All Beauticians' },
  { value: 'verified', label: 'Verified Only' },
  { value: 'unverified', label: 'Unverified Only' },
  { value: 'pending', label: 'Pending Approval' },
  { value: 'nin_verified', label: 'NIN Verified' },
  { value: 'nin_not_verified', label: 'NIN Not Verified' },
  { value: 'cac_verified', label: 'CAC Verified' },
  { value: 'cac_not_verified', label: 'CAC Not Verified' },
  { value: 'both_verified', label: 'Both NIN & CAC Verified' },
  { value: 'no_profile_picture', label: 'No Profile Picture' },
  { value: 'profile_incomplete', label: 'Profile Incomplete' },
  { value: 'no_phone_number', label: 'No Phone Number' },
  { value: 'no_location', label: 'No Address' },
  { value: 'no_services', label: 'No Services Added' },
  { value: 'no_bookings', label: 'No Bookings Yet' },
  { value: 'dormant', label: 'Dormant (>30d, 0 bookings)' },
  { value: 'select', label: 'Select Specific Beauticians' },
];

export const CLIENT_SUBTARGETS: Opt[] = [
  { value: 'all_clients', label: 'All Users' },
  { value: 'no_profile_picture', label: 'No Profile Picture' },
  { value: 'profile_incomplete', label: 'Profile Incomplete' },
  { value: 'no_phone_number', label: 'No Phone Number' },
  { value: 'no_location', label: 'No Address' },
  { value: 'no_bookings', label: 'No Bookings Yet' },
  { value: 'dormant', label: 'Dormant (>30d, 0 bookings)' },
];

const CHANNELS: Opt[] = [
  { value: 'general', label: 'General' },
  { value: 'booking', label: 'Booking' },
  { value: 'funds', label: 'Funds' },
  { value: 'review', label: 'Review' },
  { value: 'promotion', label: 'Promotion' },
  { value: 'action', label: 'Action (Vendor Actions Tab)' },
];

const PLATFORMS: Opt[] = [
  { value: 'all', label: 'All Platforms' },
  { value: 'ios', label: 'iOS Only' },
  { value: 'android', label: 'Android Only' },
];

const CLIENT_SCREENS: Opt[] = [
  { value: 'notifications', label: 'Notifications' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'appointments', label: 'My Appointments' },
  { value: 'referrals', label: 'Referrals' },
  { value: 'search', label: 'Search' },
  { value: 'profile', label: 'My Profile' },
  { value: 'edit_profile', label: 'Edit Profile' },
  { value: 'settings', label: 'Settings' },
  { value: 'help', label: 'Help & Support' },
  { value: 'vendor_profile', label: 'Vendor Profile' },
];

const VENDOR_SCREENS: Opt[] = [
  { value: 'notifications', label: 'Notifications' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'appointments', label: 'Appointments' },
  { value: 'bookings', label: 'Bookings' },
  { value: 'services', label: 'Services' },
  { value: 'team', label: 'Team Members' },
  { value: 'hours', label: 'Business Hours' },
  { value: 'kyc', label: 'Verify Identity (KYC)' },
  { value: 'messages', label: 'Messages' },
  { value: 'referrals', label: 'Referrals' },
  { value: 'reports', label: 'Reports' },
  { value: 'settings', label: 'Settings' },
  { value: 'help', label: 'Help & Support' },
  { value: 'profile', label: 'My Profile' },
  { value: 'edit_profile', label: 'Edit Profile' },
];

const CLIENT_ROUTES: Opt[] = [
  { value: '/client/dashboard/appointments', label: 'My Appointments' },
  { value: '/client/dashboard/wallet', label: 'Wallet' },
  { value: '/client/dashboard/referrals', label: 'Referrals' },
  { value: '/client/dashboard/notifications', label: 'Notifications' },
  { value: '/client/dashboard/profile', label: 'Profile' },
  { value: '/client/dashboard/profile?edit=1', label: 'Edit Profile' },
  { value: '/client/dashboard/settings', label: 'Settings' },
  { value: '/client/dashboard/help', label: 'Help & Support' },
  { value: '/search', label: 'Search' },
];

const VENDOR_ROUTES: Opt[] = [
  { value: '/beautician/dashboard/appointments', label: 'Appointments' },
  { value: '/beautician/dashboard/wallet', label: 'Wallet' },
  { value: '/beautician/dashboard/services', label: 'Services' },
  { value: '/beautician/dashboard/business/team', label: 'Team Members' },
  { value: '/beautician/dashboard/business/hours', label: 'Business Hours' },
  { value: '/beautician/dashboard/verify-identity', label: 'Verify Identity (KYC)' },
  { value: '/beautician/dashboard/verify-business', label: 'Verify Business' },
  { value: '/beautician/dashboard/messages', label: 'Messages' },
  { value: '/beautician/dashboard/referrals', label: 'Referrals' },
  { value: '/beautician/dashboard/reports', label: 'Reports' },
  { value: '/beautician/dashboard/settings', label: 'Settings' },
  { value: '/beautician/dashboard/support', label: 'Help & Support' },
  { value: '/beautician/dashboard/business/info', label: 'Business Info / Profile' },
  { value: '/beautician/dashboard/business/info?edit=1', label: 'Edit Profile' },
  { value: '/beautician/dashboard/business/images', label: 'Business Images' },
  { value: '/beautician/dashboard/business/subscriptions', label: 'Subscription' },
];

const labelOf = (opts: Opt[], value: string) =>
  opts.find((o) => o.value === value)?.label ?? value;

export interface NotificationPrefill {
  title?: string;
  body?: string;
  target?: string;
  platform?: 'all' | 'ios' | 'android';
  screen?: string;
  vendor_id?: string;
  vendor_name?: string;
  // When editing an existing scheduled notification
  scheduled_id?: string;
  next_run_at?: string;
  repeat_cron?: string | null;
  repeat_timezone?: string | null;
}

export type NotificationSentAlert = {
  title: string;
  message: string;
};

interface SendNotificationModalProps {
  visible: boolean;
  onClose: () => void;
  onSent: (alert?: NotificationSentAlert) => void;
  initial?: NotificationPrefill | null;
}

/* ----------------------------- Reusable bits ----------------------------- */

export const Dropdown: React.FC<{
  value: string;
  options: Opt[];
  onChange: (v: string) => void;
  placeholder?: string;
}> = ({ value, options, onChange, placeholder }) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <>
      <TouchableOpacity
        style={styles.select}
        onPress={() => setOpen(true)}
        activeOpacity={0.7}
      >
        <Text
          style={[styles.selectText, !selected && styles.selectPlaceholder]}
          numberOfLines={1}
        >
          {selected ? selected.label : placeholder || 'Select'}
        </Text>
        <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
      </TouchableOpacity>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.ddOverlay} onPress={() => setOpen(false)}>
          <View style={styles.ddSheet}>
            <ScrollView>
              {options.map((o) => {
                const active = o.value === value;
                return (
                  <TouchableOpacity
                    key={o.value || 'none'}
                    style={styles.ddItem}
                    onPress={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.ddItemText, active && styles.ddItemActive]}>
                      {o.label}
                    </Text>
                    {active && (
                      <Ionicons name="checkmark" size={18} color={colors.bookanizerOrange} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
};

export function AsyncSearch<T>(props: {
  placeholder: string;
  fetchFn: (q: string) => Promise<T[]>;
  keyOf: (item: T) => string;
  primary: (item: T) => string;
  secondary?: (item: T) => string | undefined;
  onPick: (item: T) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { placeholder, fetchFn, keyOf, primary, secondary, onPick } = props;
  const [q, setQ] = useState('');
  const [results, setResults] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onChange = (val: string) => {
    setQ(val);
    setOpen(true);
    if (timer.current) clearTimeout(timer.current);
    if (!val.trim()) {
      setResults([]);
      return;
    }
    timer.current = setTimeout(async () => {
      setLoading(true);
      try {
        setResults(await fetchFn(val));
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
  };

  return (
    <View>
      <View style={styles.searchRow}>
        <Ionicons name="search" size={16} color={colors.textSecondary} />
        <TextInput
          value={q}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="none"
        />
        {q.length > 0 && (
          <TouchableOpacity onPress={() => onChange('')} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={colors.textTertiary} />
          </TouchableOpacity>
        )}
      </View>
      {open && (loading || results.length > 0) && (
        <View style={styles.resultsBox}>
          {loading ? (
            <Text style={styles.resultsHint}>Searching…</Text>
          ) : (
            results.map((item) => (
              <TouchableOpacity
                key={keyOf(item)}
                style={styles.resultItem}
                onPress={() => {
                  onPick(item);
                  setQ('');
                  setResults([]);
                  setOpen(false);
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.resultPrimary}>{primary(item)}</Text>
                {secondary && secondary(item) ? (
                  <Text style={styles.resultSecondary}>{secondary(item)}</Text>
                ) : null}
              </TouchableOpacity>
            ))
          )}
        </View>
      )}
    </View>
  );
}

/* -------------------------------- Modal ---------------------------------- */

export const SendNotificationModal: React.FC<SendNotificationModalProps> = ({
  visible,
  onClose,
  onSent,
  initial,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [target, setTarget] = useState<TargetKind>('all');
  const [platform, setPlatform] = useState<'all' | 'ios' | 'android'>('all');
  const [screen, setScreen] = useState('notifications');
  const [channel, setChannel] = useState('general');
  const [actionRoute, setActionRoute] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const [vendorSubTarget, setVendorSubTarget] = useState('all_vendors');
  const [clientSubTarget, setClientSubTarget] = useState('all_clients');

  const [filteredVendors, setFilteredVendors] = useState<NotificationVendorOption[]>([]);
  const [filteredVendorsLoading, setFilteredVendorsLoading] = useState(false);
  const [selectedVendors, setSelectedVendors] = useState<NotificationVendorOption[]>([]);

  const [selectedUser, setSelectedUser] = useState<NotificationUserOption | null>(null);
  const [selectedVendor, setSelectedVendor] = useState<NotificationVendorOption | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [sending, setSending] = useState(false);

  // Delivery method — push and/or WhatsApp. WhatsApp costs money per message
  // (Meta billing), unlike push, so the confirm dialog shows a recipient
  // count for it before the admin can send.
  const [deliveryChannels, setDeliveryChannels] = useState<('push' | 'whatsapp')[]>(['push']);
  const [audiencePreview, setAudiencePreview] = useState<{ pushRecipients: number; whatsappRecipients: number } | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  // Scheduling state
  const [scheduleMode, setScheduleMode] = useState<'now' | 'schedule'>('now');
  const [scheduleType, setScheduleType] = useState<'one_time' | 'recurring'>('one_time');
  const [scheduleDate, setScheduleDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState<'date' | 'time' | null>(null);
  const [scheduleCron, setScheduleCron] = useState('');
  const scheduleTimezone = useMemo(() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
  }, []);
  const editingScheduledId = initial?.scheduled_id || null;
  const insets = useSafeAreaInsets();

  // WhatsApp template *variables* reject newlines/tabs and 4+ consecutive
  // spaces (Meta error 132018) — only relevant when WhatsApp is selected.
  const whatsappMessageError = /[\n\t]/.test(body)
    ? "WhatsApp messages can't contain line breaks — write it as one paragraph."
    : / {5,}/.test(body)
    ? "WhatsApp messages can't contain more than 4 consecutive spaces."
    : null;

  const toggleDeliveryChannel = (c: 'push' | 'whatsapp') => {
    setDeliveryChannels((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );
  };

  // Initialise (or reset) whenever the modal is opened.
  useEffect(() => {
    if (!visible) return;
    const t = initial?.target;
    setTitle(initial?.title ?? '');
    setBody(initial?.body ?? '');
    setImageUrl('');
    setTarget(
      t === 'clients' || t === 'vendors'
        ? t
        : t === 'specific_user' || t === 'specific_client' || t === 'specific_vendor'
          ? 'specific_user'
          : 'all'
    );
    setPlatform(
      initial?.platform === 'ios' || initial?.platform === 'android'
        ? initial.platform
        : 'all'
    );
    setScreen(initial?.screen || 'notifications');
    setChannel('general');
    setActionRoute('');
    setVendorSubTarget('all_vendors');
    setClientSubTarget('all_clients');
    setFilteredVendors([]);
    setSelectedVendors([]);
    setSelectedUser(null);
    setSelectedVendor(
      initial?.screen === 'vendor_profile' && initial?.vendor_id
        ? {
            vendor_id: initial.vendor_id,
            business_name: initial.vendor_name || 'Selected vendor',
          }
        : null
    );
    setFormError(null);
    setShowConfirm(false);
    setSending(false);
    setDeliveryChannels(['push']);
    setAudiencePreview(null);

    // Hydrate scheduling state — when editing a scheduled notification,
    // initial.next_run_at / repeat_cron will be set.
    if (initial?.scheduled_id) {
      setScheduleMode('schedule');
      if (initial.repeat_cron) {
        setScheduleType('recurring');
        setScheduleCron(initial.repeat_cron);
        setScheduleDate(null);
      } else {
        setScheduleType('one_time');
        setScheduleCron('');
        setScheduleDate(initial.next_run_at ? new Date(initial.next_run_at) : null);
      }
    } else {
      setScheduleMode('now');
      setScheduleType('one_time');
      setScheduleDate(null);
      setScheduleCron('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // "Search" screen only exists for clients.
  useEffect(() => {
    if (screen === 'search' && target !== 'clients') setScreen('notifications');
  }, [target, screen]);

  const screenOptions = useMemo(() => {
    if (target === 'clients') return CLIENT_SCREENS;
    if (target === 'vendors' || target === 'specific_user') {
      return [
        ...VENDOR_SCREENS,
        ...CLIENT_SCREENS.filter((o) => !VENDOR_SCREENS.some((v) => v.value === o.value)),
      ];
    }
    return [
      ...CLIENT_SCREENS,
      ...VENDOR_SCREENS.filter((o) => !CLIENT_SCREENS.some((c) => c.value === o.value)),
    ];
  }, [target]);

  const actionRouteOptions = useMemo<Opt[]>(() => {
    const none: Opt[] = [{ value: '', label: 'None (no navigation)' }];
    if (target === 'clients') return [...none, ...CLIENT_ROUTES];
    if (target === 'vendors') return [...none, ...VENDOR_ROUTES];
    return [
      ...none,
      ...CLIENT_ROUTES.map((o) => ({ value: o.value, label: `Client · ${o.label}` })),
      ...VENDOR_ROUTES.map((o) => ({ value: o.value, label: `Vendor · ${o.label}` })),
    ];
  }, [target]);

  const changeTarget = (t: TargetKind) => {
    setTarget(t);
    if (t !== 'specific_user') setSelectedUser(null);
    if (t !== 'vendors') {
      setVendorSubTarget('all_vendors');
      setSelectedVendors([]);
      setFilteredVendors([]);
    }
    if (t !== 'clients') setClientSubTarget('all_clients');
  };

  const changeVendorSubTarget = (val: string) => {
    setVendorSubTarget(val);
    setSelectedVendors([]);
    if (val !== 'all_vendors' && val !== 'select') {
      setFilteredVendorsLoading(true);
      adminApi
        .listNotificationVendorsByStatus(val)
        .then((res) => setFilteredVendors(res.success && res.data ? res.data : []))
        .catch(() => setFilteredVendors([]))
        .finally(() => setFilteredVendorsLoading(false));
    } else {
      setFilteredVendors([]);
    }
  };

  const toggleVendor = (v: NotificationVendorOption) => {
    setSelectedVendors((prev) =>
      prev.some((x) => x.vendor_id === v.vendor_id)
        ? prev.filter((x) => x.vendor_id !== v.vendor_id)
        : [...prev, v]
    );
  };

  const allFilteredSelected =
    filteredVendors.length > 0 && selectedVendors.length === filteredVendors.length;

  // Mirrors the web admin's target-string resolution.
  const resolvedTarget = (): string => {
    if (target === 'vendors') {
      if (vendorSubTarget === 'all_vendors') return 'vendors';
      if (vendorSubTarget === 'select') return 'specific_vendors';
      if (
        selectedVendors.length > 0 &&
        selectedVendors.length < filteredVendors.length
      ) {
        return 'specific_vendors';
      }
      switch (vendorSubTarget) {
        case 'verified':
          return 'vendors_verified';
        case 'unverified':
          return 'vendors_unverified';
        case 'nin_verified':
          return 'vendors_nin_verified';
        case 'nin_not_verified':
          return 'vendors_nin_not_verified';
        case 'cac_verified':
          return 'vendors_cac_verified';
        case 'cac_not_verified':
          return 'vendors_cac_not_verified';
        case 'both_verified':
          return 'vendors_both_verified';
        case 'no_profile_picture':
          return 'vendors_no_profile_picture';
        case 'profile_incomplete':
          return 'vendors_profile_incomplete';
        case 'no_phone_number':
          return 'vendors_no_phone_number';
        case 'no_location':
          return 'vendors_no_location';
        case 'no_services':
          return 'vendors_no_services';
        case 'no_bookings':
          return 'vendors_no_bookings';
        case 'dormant':
          return 'vendors_dormant';
        case 'pending':
          return 'vendors_pending';
        default:
          return 'specific_vendors';
      }
    }
    if (target === 'clients') {
      switch (clientSubTarget) {
        case 'no_profile_picture':
          return 'clients_no_profile_picture';
        case 'profile_incomplete':
          return 'clients_profile_incomplete';
        case 'no_phone_number':
          return 'clients_no_phone_number';
        case 'no_location':
          return 'clients_no_location';
        case 'no_bookings':
          return 'clients_no_bookings';
        case 'dormant':
          return 'clients_dormant';
        default:
          return 'clients';
      }
    }
    return target;
  };

  const handlePickImage = async () => {
    const picked = await pickSquareImage();
    if (!picked) return;
    setUploadingImage(true);
    setFormError(null);
    try {
      const res = await adminApi.uploadNotificationImage({
        uri: picked.uri,
        mimeType: picked.mimeType,
        fileName: picked.fileName,
      });
      if (res.success && res.url) {
        setImageUrl(res.url);
      } else {
        setFormError(res.error || 'Could not upload image. Please try again.');
      }
    } catch {
      setFormError('Could not upload image. Please try again.');
    } finally {
      setUploadingImage(false);
    }
  };

  const buildPayload = () => {
    const payload: Parameters<typeof adminApi.sendNotification>[0] = {
      title: title.trim(),
      body: body.trim(),
      target: resolvedTarget(),
      platform,
      screen,
      channel,
    };
    if (actionRoute) payload.action_route = actionRoute;
    if (imageUrl) payload.image = imageUrl;
    if (screen === 'vendor_profile' && selectedVendor) {
      payload.vendor_id = selectedVendor.vendor_id;
    }
    if (target === 'specific_user' && selectedUser) {
      payload.target_user_id = selectedUser.user_id;
      payload.target_user_type = selectedUser.user_type;
    }
    if (
      target === 'vendors' &&
      vendorSubTarget !== 'all_vendors' &&
      selectedVendors.length > 0
    ) {
      payload.target_vendor_ids = selectedVendors.map((v) => v.vendor_id);
    }
    if (scheduleMode === 'now') {
      payload.delivery_channels = deliveryChannels;
    }
    return payload;
  };

  // Same target-resolution fields as buildPayload, without title/body/etc —
  // used to preview recipient counts before the send actually happens.
  const previewPayload = () => {
    const payload: Parameters<typeof adminApi.previewNotificationAudience>[0] = {
      target: resolvedTarget(),
      platform,
    };
    if (target === 'specific_user' && selectedUser) {
      payload.target_user_id = selectedUser.user_id;
      payload.target_user_type = selectedUser.user_type;
    }
    if (
      target === 'vendors' &&
      vendorSubTarget !== 'all_vendors' &&
      selectedVendors.length > 0
    ) {
      payload.target_vendor_ids = selectedVendors.map((v) => v.vendor_id);
    }
    return payload;
  };

  const fetchAudiencePreview = async () => {
    setIsLoadingPreview(true);
    setAudiencePreview(null);
    try {
      const res = await adminApi.previewNotificationAudience(previewPayload());
      if (res.success && res.data) {
        setAudiencePreview(res.data);
      }
    } catch {
      // Best-effort — if the preview fails, the confirm dialog just shows no counts.
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleReview = async () => {
    if (!title.trim() || !body.trim()) {
      setFormError('Title and message are both required.');
      return;
    }
    if (screen === 'vendor_profile' && !selectedVendor) {
      setFormError('Select a vendor for the Vendor Profile screen.');
      return;
    }
    if (target === 'specific_user' && !selectedUser) {
      setFormError('Select a user to send the notification to.');
      return;
    }
    if (target === 'vendors' && vendorSubTarget === 'select' && selectedVendors.length === 0) {
      setFormError('Select at least one beautician.');
      return;
    }
    if (
      target === 'vendors' &&
      vendorSubTarget !== 'all_vendors' &&
      vendorSubTarget !== 'select' &&
      filteredVendors.length > 0 &&
      selectedVendors.length === 0
    ) {
      setFormError('Select at least one beautician from the list.');
      return;
    }
    if (scheduleMode === 'schedule') {
      if (scheduleType === 'one_time') {
        if (!scheduleDate) {
          setFormError('Pick a date and time to schedule.');
          return;
        }
        if (scheduleDate.getTime() <= Date.now()) {
          setFormError('Schedule must be a future time.');
          return;
        }
      } else if (!scheduleCron.trim()) {
        setFormError('Enter a cron expression for the recurring schedule.');
        return;
      }
    }
    if (scheduleMode === 'now') {
      if (deliveryChannels.length === 0) {
        setFormError('Select at least one delivery method.');
        return;
      }
      if (deliveryChannels.includes('whatsapp') && whatsappMessageError) {
        setFormError(whatsappMessageError);
        return;
      }
    }
    setFormError(null);
    if (scheduleMode === 'now') {
      await fetchAudiencePreview();
    }
    setShowConfirm(true);
  };

  const handleSend = async () => {
    setSending(true);
    try {
      // Schedule branch
      if (scheduleMode === 'schedule') {
        const base = buildPayload();
        const scheduleBody = {
          ...base,
          next_run_at: scheduleType === 'one_time'
            ? (scheduleDate as Date).toISOString()
            : new Date().toISOString(),
          repeat_cron: scheduleType === 'recurring' ? scheduleCron.trim() : null,
          repeat_timezone: scheduleTimezone,
        };
        const res = editingScheduledId
          ? await adminApi.updateScheduledNotification(editingScheduledId, scheduleBody)
          : await adminApi.createScheduledNotification(scheduleBody as any);
        setShowConfirm(false);
        if (res.success) {
          onSent({
            title: editingScheduledId ? 'Schedule updated' : 'Notification scheduled',
            message: editingScheduledId
              ? 'The scheduled notification has been updated.'
              : 'The notification will fire at the scheduled time.',
          });
        } else {
          Alert.alert('Failed', res.message || (res as any).error || 'Failed to schedule notification.');
        }
        setSending(false);
        return;
      }

      // Immediate-send branch (existing behaviour)
      const res = await adminApi.sendNotification(buildPayload());
      setShowConfirm(false);
      if (res.success) {
        const delivered = res.data?.delivered;
        const successMessage =
          delivered !== undefined
            ? `Notification sent to ${delivered} device${delivered === 1 ? '' : 's'}.`
            : res.message || 'Notification sent successfully.';
        onSent({ title: 'Notification sent', message: successMessage });
      } else {
        Alert.alert(
          'Failed',
          res.message || (res as any).error || 'Failed to send notification.'
        );
      }
    } catch (err: any) {
      setShowConfirm(false);
      Alert.alert(
        'Failed',
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          err?.message ||
          'Network error'
      );
    } finally {
      setSending(false);
    }
  };

  const audienceSummary = () => {
    if (target === 'specific_user' && selectedUser) {
      return `${selectedUser.name} (${selectedUser.user_type})`;
    }
    if (target === 'vendors' && vendorSubTarget === 'select') {
      return `${selectedVendors.length} selected beautician${
        selectedVendors.length === 1 ? '' : 's'
      }`;
    }
    if (target === 'vendors' && vendorSubTarget !== 'all_vendors') {
      const base = labelOf(VENDOR_SUBTARGETS, vendorSubTarget);
      return selectedVendors.length > 0
        ? `${selectedVendors.length} of "${base}"`
        : base;
    }
    if (target === 'clients' && clientSubTarget !== 'all_clients') {
      return `Users · ${labelOf(CLIENT_SUBTARGETS, clientSubTarget)}`;
    }
    const audience = labelOf(TARGETS as Opt[], target);
    if (platform === 'all') return audience;
    return `${audience} · ${labelOf(PLATFORMS, platform)}`;
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={[styles.header, { paddingTop: Math.max(insets.top, spacing.sm) }]}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Send Notification</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Title */}
          <Field label="Title">
            <TextInput
              value={title}
              onChangeText={(t) => setTitle(t.slice(0, 100))}
              placeholder="Notification title"
              placeholderTextColor={colors.textTertiary}
              style={styles.input}
              maxLength={100}
            />
            <Text style={styles.counter}>{title.length}/100</Text>
          </Field>

          {/* Body */}
          <Field label="Message">
            <TextInput
              value={body}
              onChangeText={(t) => setBody(t.slice(0, 500))}
              placeholder="Notification message"
              placeholderTextColor={colors.textTertiary}
              style={[styles.input, styles.textarea]}
              maxLength={500}
              multiline
            />
            <Text style={styles.counter}>{body.length}/500</Text>
          </Field>

          {/* Image (optional big picture) */}
          <Field label="Image (optional)">
            {imageUrl ? (
              <View style={styles.imageRow}>
                <Image source={{ uri: imageUrl }} style={styles.imagePreview} />
                <View style={styles.imageActions}>
                  <TouchableOpacity onPress={handlePickImage} disabled={uploadingImage}>
                    <Text style={styles.imageActionText}>Replace</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setImageUrl('')} disabled={uploadingImage}>
                    <Text style={styles.imageRemoveText}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.imagePicker}
                onPress={handlePickImage}
                disabled={uploadingImage}
                activeOpacity={0.7}
              >
                {uploadingImage ? (
                  <ActivityIndicator color={colors.brand} />
                ) : (
                  <>
                    <Ionicons name="image-outline" size={22} color={colors.textSecondary} />
                    <Text style={styles.imagePickerText}>Upload &amp; crop image</Text>
                    <Text style={styles.imagePickerHint}>Cropped to a square (1:1)</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </Field>

          {/* Target audience */}
          <Field label="Target Audience">
            <View style={styles.segment}>
              {TARGETS.map((t) => {
                const active = target === t.value;
                return (
                  <TouchableOpacity
                    key={t.value}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    onPress={() => changeTarget(t.value)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        active && styles.segmentTextActive,
                      ]}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Field>

          {/* Vendor sub-targeting */}
          {target === 'vendors' && (
            <>
              <Field label="Beautician Filter">
                <Dropdown
                  value={vendorSubTarget}
                  options={VENDOR_SUBTARGETS}
                  onChange={changeVendorSubTarget}
                />
              </Field>

              {vendorSubTarget !== 'all_vendors' && vendorSubTarget !== 'select' && (
                <View style={styles.listBox}>
                  {filteredVendorsLoading ? (
                    <Text style={styles.listHint}>Loading beauticians…</Text>
                  ) : filteredVendors.length === 0 ? (
                    <Text style={styles.listHint}>
                      No beauticians match this filter.
                    </Text>
                  ) : (
                    <>
                      <View style={styles.listHeader}>
                        <Text style={styles.listCount}>
                          {selectedVendors.length} of {filteredVendors.length} selected
                        </Text>
                        <TouchableOpacity
                          onPress={() =>
                            setSelectedVendors(
                              allFilteredSelected ? [] : [...filteredVendors]
                            )
                          }
                        >
                          <Text style={styles.listAction}>
                            {allFilteredSelected ? 'Deselect all' : 'Select all'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      {filteredVendors.map((v) => {
                        const checked = selectedVendors.some(
                          (x) => x.vendor_id === v.vendor_id
                        );
                        return (
                          <TouchableOpacity
                            key={v.vendor_id}
                            style={styles.checkRow}
                            onPress={() => toggleVendor(v)}
                            activeOpacity={0.7}
                          >
                            <Ionicons
                              name={checked ? 'checkbox' : 'square-outline'}
                              size={20}
                              color={
                                checked ? colors.bookanizerOrange : colors.textTertiary
                              }
                            />
                            <View style={styles.checkText}>
                              <Text style={styles.checkPrimary}>{v.business_name}</Text>
                              {v.owner_name && v.owner_name !== v.business_name ? (
                                <Text style={styles.checkSecondary}>{v.owner_name}</Text>
                              ) : null}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </>
                  )}
                </View>
              )}

              {vendorSubTarget === 'select' && (
                <Field label="Search & Add Beauticians">
                  <AsyncSearch<NotificationVendorOption>
                    placeholder="Search beautician by name…"
                    fetchFn={(q) =>
                      adminApi
                        .searchNotificationVendors(q)
                        .then((r) => (r.success && r.data ? r.data : []))
                    }
                    keyOf={(v) => v.vendor_id}
                    primary={(v) => v.business_name}
                    secondary={(v) => v.email}
                    onPick={(v) =>
                      setSelectedVendors((prev) =>
                        prev.some((x) => x.vendor_id === v.vendor_id)
                          ? prev
                          : [...prev, v]
                      )
                    }
                  />
                  {selectedVendors.length > 0 && (
                    <View style={styles.chips}>
                      {selectedVendors.map((v) => (
                        <View key={v.vendor_id} style={styles.chip}>
                          <Text style={styles.chipText}>{v.business_name}</Text>
                          <TouchableOpacity
                            onPress={() => toggleVendor(v)}
                            hitSlop={6}
                          >
                            <Ionicons name="close" size={14} color={colors.textSecondary} />
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  )}
                </Field>
              )}
            </>
          )}

          {/* Client sub-targeting */}
          {target === 'clients' && (
            <Field label="User Filter">
              <Dropdown
                value={clientSubTarget}
                options={CLIENT_SUBTARGETS}
                onChange={setClientSubTarget}
              />
            </Field>
          )}

          {/* Specific user */}
          {target === 'specific_user' && (
            <Field label="Select User">
              {selectedUser ? (
                <View style={styles.selectedRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectedPrimary}>{selectedUser.name}</Text>
                    <Text style={styles.selectedSecondary}>
                      {selectedUser.email} · {selectedUser.user_type}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedUser(null)} hitSlop={8}>
                    <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
                  </TouchableOpacity>
                </View>
              ) : (
                <AsyncSearch<NotificationUserOption>
                  placeholder="Search by name or email…"
                  fetchFn={(q) =>
                    adminApi
                      .searchNotificationUsers(q)
                      .then((r) => (r.success && r.data ? r.data : []))
                  }
                  keyOf={(u) => `${u.user_type}-${u.user_id}`}
                  primary={(u) => u.name}
                  secondary={(u) => `${u.email} · ${u.user_type}`}
                  onPick={setSelectedUser}
                />
              )}
            </Field>
          )}

          <Field
            label="Device Platform"
            hint="Send only to iOS or Android devices, or both"
          >
            <Dropdown value={platform} options={PLATFORMS} onChange={(v) => setPlatform(v as typeof platform)} />
          </Field>

          {/* Delivery method */}
          <Field
            label="Delivery Method"
            hint="WhatsApp costs money per message (Meta billing) — you'll see how many people it will actually reach before sending."
          >
            <View style={styles.deliveryRow}>
              <TouchableOpacity
                style={styles.deliveryOption}
                onPress={() => toggleDeliveryChannel('push')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={deliveryChannels.includes('push') ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={deliveryChannels.includes('push') ? colors.bookanizerOrange : colors.textTertiary}
                />
                <Text style={styles.deliveryOptionText}>Push Notification</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deliveryOption}
                onPress={() => toggleDeliveryChannel('whatsapp')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={deliveryChannels.includes('whatsapp') ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={deliveryChannels.includes('whatsapp') ? colors.bookanizerOrange : colors.textTertiary}
                />
                <Text style={styles.deliveryOptionText}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
            {deliveryChannels.includes('whatsapp') && whatsappMessageError && (
              <Text style={[styles.fieldHint, { color: colors.danger }]}>⚠ {whatsappMessageError}</Text>
            )}
            {deliveryChannels.includes('whatsapp') && imageUrl ? (
              <Text style={styles.fieldHint}>Note: the image only applies to the push notification, not WhatsApp.</Text>
            ) : null}
          </Field>

          {/* Channel */}
          <Field label="Notification Channel" hint="Which tab the notification appears in">
            <Dropdown value={channel} options={CHANNELS} onChange={setChannel} />
          </Field>

          {/* Open screen */}
          <Field label="Open Screen" hint="Which screen opens when the user taps it">
            <Dropdown
              value={screen}
              options={screenOptions}
              onChange={(v) => {
                setScreen(v);
                if (v !== 'vendor_profile') setSelectedVendor(null);
              }}
            />
          </Field>

          {/* Vendor profile target */}
          {screen === 'vendor_profile' && (
            <Field label="Select Vendor">
              {selectedVendor ? (
                <View style={styles.selectedRow}>
                  <Text style={[styles.selectedPrimary, { flex: 1 }]}>
                    {selectedVendor.business_name}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setSelectedVendor(null)}
                    hitSlop={8}
                  >
                    <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
                  </TouchableOpacity>
                </View>
              ) : (
                <AsyncSearch<NotificationVendorOption>
                  placeholder="Search vendor by name…"
                  fetchFn={(q) =>
                    adminApi
                      .searchNotificationVendors(q)
                      .then((r) => (r.success && r.data ? r.data : []))
                  }
                  keyOf={(v) => v.vendor_id}
                  primary={(v) => v.business_name}
                  secondary={(v) => v.email}
                  onPick={setSelectedVendor}
                />
              )}
            </Field>
          )}

          {/* Action route */}
          <Field
            label="Action Route"
            hint="Where the user navigates when they tap the notification"
          >
            <Dropdown
              value={actionRoute}
              options={actionRouteOptions}
              onChange={setActionRoute}
              placeholder="None (no navigation)"
            />
          </Field>

          {/* Schedule */}
          <View style={styles.scheduleBlock}>
            <Text style={styles.scheduleSectionTitle}>Delivery</Text>
            <View style={styles.modeRow}>
              <TouchableOpacity
                onPress={() => setScheduleMode('now')}
                style={[styles.modeBtn, scheduleMode === 'now' && styles.modeBtnActive]}
                activeOpacity={0.7}
              >
                <Text style={[styles.modeBtnText, scheduleMode === 'now' && styles.modeBtnTextActive]}>
                  Send now
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setScheduleMode('schedule')}
                style={[styles.modeBtn, scheduleMode === 'schedule' && styles.modeBtnActive]}
                activeOpacity={0.7}
              >
                <Text style={[styles.modeBtnText, scheduleMode === 'schedule' && styles.modeBtnTextActive]}>
                  Schedule for later
                </Text>
              </TouchableOpacity>
            </View>

            {scheduleMode === 'schedule' && (
              <View style={styles.scheduleDetails}>
                <View style={styles.modeRow}>
                  <TouchableOpacity
                    onPress={() => setScheduleType('one_time')}
                    style={[styles.typeBtn, scheduleType === 'one_time' && styles.typeBtnActive]}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.typeBtnText, scheduleType === 'one_time' && styles.typeBtnTextActive]}>
                      One time
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setScheduleType('recurring')}
                    style={[styles.typeBtn, scheduleType === 'recurring' && styles.typeBtnActive]}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.typeBtnText, scheduleType === 'recurring' && styles.typeBtnTextActive]}>
                      Recurring (cron)
                    </Text>
                  </TouchableOpacity>
                </View>

                {scheduleType === 'one_time' ? (
                  <View style={styles.scheduleField}>
                    <Text style={styles.scheduleFieldLabel}>
                      Send at ({scheduleTimezone})
                    </Text>
                    <View style={styles.dateRow}>
                      <TouchableOpacity
                        onPress={() => setShowDatePicker('date')}
                        style={styles.dateBtn}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
                        <Text style={styles.dateBtnText}>
                          {scheduleDate ? scheduleDate.toLocaleDateString() : 'Pick date'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setShowDatePicker('time')}
                        style={styles.dateBtn}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
                        <Text style={styles.dateBtnText}>
                          {scheduleDate
                            ? scheduleDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : 'Pick time'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    {showDatePicker && (
                      <DateTimePicker
                        value={scheduleDate || new Date(Date.now() + 10 * 60 * 1000)}
                        mode={showDatePicker}
                        is24Hour={false}
                        minimumDate={new Date()}
                        onChange={(_e, picked) => {
                          setShowDatePicker(null);
                          if (picked) setScheduleDate(picked);
                        }}
                      />
                    )}
                  </View>
                ) : (
                  <View style={styles.scheduleField}>
                    <Text style={styles.scheduleFieldLabel}>Cron expression</Text>
                    <TextInput
                      style={styles.cronInput}
                      value={scheduleCron}
                      onChangeText={setScheduleCron}
                      placeholder="0 9 * * 1-5"
                      placeholderTextColor={colors.textTertiary}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <Text style={styles.cronHint}>
                      Examples: 0 9 * * * (daily 9am) · 0 9 * * 1-5 (weekdays 9am) · 0 0 1 * * (1st of month). Timezone: {scheduleTimezone}.
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {formError && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={colors.danger} />
              <Text style={styles.errorText}>{formError}</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.sendBtn}
            onPress={handleReview}
            activeOpacity={0.85}
          >
            <Ionicons
              name={scheduleMode === 'schedule' ? 'time-outline' : 'send'}
              size={16}
              color={colors.textInverse}
            />
            <Text style={styles.sendBtnText}>
              {scheduleMode === 'schedule'
                ? (editingScheduledId ? 'Review & Update' : 'Review & Schedule')
                : 'Review & Send'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Confirmation */}
      <Modal
        visible={showConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => { if (!sending) setShowConfirm(false); }}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>
              {scheduleMode === 'schedule'
                ? (editingScheduledId ? 'Confirm Schedule Update' : 'Confirm Schedule')
                : 'Confirm Send'}
            </Text>
            <Text style={styles.confirmText}>
              {scheduleMode === 'schedule' ? 'This will be sent to ' : 'You are about to send a push notification to '}
              <Text style={styles.confirmStrong}>{audienceSummary()}</Text>
              {scheduleMode === 'schedule' && scheduleType === 'one_time' && scheduleDate
                ? ` on ${scheduleDate.toLocaleString()}.`
                : scheduleMode === 'schedule' && scheduleType === 'recurring'
                  ? ` on cron schedule: ${scheduleCron}.`
                  : '.'}
            </Text>
            <View style={styles.confirmPreview}>
              <Text style={styles.confirmPreviewTitle}>{title}</Text>
              <Text style={styles.confirmPreviewBody}>{body}</Text>
              <Text style={styles.confirmMeta}>
                Opens: {labelOf([...CLIENT_SCREENS, ...VENDOR_SCREENS], screen)}
                {screen === 'vendor_profile' && selectedVendor
                  ? ` — ${selectedVendor.business_name}`
                  : ''}
              </Text>
              {actionRoute ? (
                <Text style={styles.confirmMeta}>In-app route: {actionRoute}</Text>
              ) : null}
            </View>
            {scheduleMode === 'now' && (
              <View style={styles.confirmPreviewBox}>
                {isLoadingPreview ? (
                  <Text style={styles.confirmMeta}>Checking recipients…</Text>
                ) : audiencePreview ? (
                  <>
                    {deliveryChannels.includes('push') && (
                      <Text style={styles.confirmMeta}>
                        Push: <Text style={styles.confirmStrong}>{audiencePreview.pushRecipients}</Text>{' '}
                        device{audiencePreview.pushRecipients === 1 ? '' : 's'}
                      </Text>
                    )}
                    {deliveryChannels.includes('whatsapp') && (
                      <Text style={styles.confirmMeta}>
                        WhatsApp: <Text style={styles.confirmStrong}>{audiencePreview.whatsappRecipients}</Text>{' '}
                        recipient{audiencePreview.whatsappRecipients === 1 ? '' : 's'} (linked & opted-in)
                      </Text>
                    )}
                    {deliveryChannels.includes('whatsapp') && audiencePreview.whatsappRecipients === 0 && (
                      <Text style={[styles.confirmMeta, { color: colors.danger }]}>
                        {deliveryChannels.includes('push')
                          ? '⚠ No one in this audience is WhatsApp-reachable — only push will send.'
                          : '⚠ No one in this audience is WhatsApp-reachable. Nothing will send.'}
                      </Text>
                    )}
                  </>
                ) : (
                  <Text style={styles.confirmMeta}>Recipient count unavailable — send will still work.</Text>
                )}
              </View>
            )}
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={[styles.confirmBtn, styles.confirmCancel]}
                onPress={() => setShowConfirm(false)}
                disabled={sending}
              >
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, styles.confirmSend, sending && { opacity: 0.6 }]}
                onPress={handleSend}
                disabled={
                  sending ||
                  (scheduleMode === 'now' &&
                    !deliveryChannels.includes('push') &&
                    !!audiencePreview &&
                    audiencePreview.whatsappRecipients === 0)
                }
              >
                {sending ? (
                  <ActivityIndicator size="small" color={colors.textInverse} />
                ) : (
                  <Text style={styles.confirmSendText}>
                    {scheduleMode === 'schedule'
                      ? (editingScheduledId ? 'Confirm Update' : 'Confirm Schedule')
                      : 'Confirm & Send'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Modal>
  );
};

export const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({
  label,
  hint,
  children,
}) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: fontSize.lg, fontWeight: '800', color: colors.textPrimary },
  backBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  headerSpacer: { width: 32, height: 32 },
  body: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg },
  field: { gap: spacing.xs },
  fieldLabel: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  fieldHint: { fontSize: fontSize.xs, color: colors.textTertiary },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
  },
  textarea: { minHeight: 96, textAlignVertical: 'top' },
  counter: { fontSize: fontSize.xs, color: colors.textTertiary, alignSelf: 'flex-end' },
  imagePicker: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  imagePickerText: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '600' },
  imagePickerHint: { fontSize: fontSize.xs, color: colors.textTertiary },
  imageRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  imagePreview: { width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.border },
  imageActions: { gap: spacing.xs },
  imageActionText: { fontSize: fontSize.sm, color: colors.brand, fontWeight: '600' },
  imageRemoveText: { fontSize: fontSize.sm, color: colors.danger },
  segment: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  segmentBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.bookanizerOrange,
    backgroundColor: colors.surface,
  },
  segmentBtnActive: { backgroundColor: colors.bookanizerOrange },
  segmentText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.bookanizerOrange },
  segmentTextActive: { color: colors.textInverse },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  selectText: { flex: 1, fontSize: fontSize.sm, color: colors.textPrimary },
  selectPlaceholder: { color: colors.textTertiary },
  ddOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  ddSheet: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    maxHeight: '70%',
    paddingVertical: spacing.xs,
  },
  ddItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
  },
  ddItemText: { fontSize: fontSize.sm, color: colors.textPrimary, flex: 1 },
  ddItemActive: { color: colors.bookanizerOrange, fontWeight: '700' },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, fontSize: fontSize.sm, color: colors.textPrimary, padding: 0 },
  resultsBox: {
    marginTop: spacing.xs,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  resultsHint: {
    padding: spacing.md,
    fontSize: fontSize.sm,
    color: colors.textTertiary,
  },
  resultItem: {
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  resultPrimary: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '600' },
  resultSecondary: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  listBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  listHint: { padding: spacing.md, fontSize: fontSize.sm, color: colors.textTertiary },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  listCount: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  listAction: { fontSize: fontSize.xs, fontWeight: '700', color: colors.bookanizerOrange },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  checkText: { flex: 1 },
  checkPrimary: { fontSize: fontSize.sm, color: colors.textPrimary },
  checkSecondary: { fontSize: fontSize.xs, color: colors.textSecondary },
  deliveryRow: { flexDirection: 'row', gap: spacing.lg },
  deliveryOption: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  deliveryOptionText: { fontSize: fontSize.sm, color: colors.textPrimary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.brandLight,
    borderWidth: 1,
    borderColor: colors.bookanizerOrange,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  chipText: { fontSize: fontSize.xs, color: colors.bookanizerOrange, fontWeight: '600' },
  selectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.successBg,
    borderWidth: 1,
    borderColor: colors.success,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  selectedPrimary: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '600' },
  selectedSecondary: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },

  // Schedule UI
  scheduleBlock: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  scheduleSectionTitle: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  modeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: colors.bookanizerOrange,
    borderColor: colors.bookanizerOrange,
  },
  modeBtnText: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  modeBtnTextActive: {
    color: colors.textInverse,
  },
  scheduleDetails: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  typeBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  typeBtnActive: {
    backgroundColor: colors.bookanizerOrange,
    borderColor: colors.bookanizerOrange,
  },
  typeBtnText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  typeBtnTextActive: {
    color: colors.textInverse,
  },
  scheduleField: {
    gap: 6,
  },
  scheduleFieldLabel: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  dateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dateBtnText: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
  },
  cronInput: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontFamily: 'monospace',
    fontSize: fontSize.sm,
    color: colors.textPrimary,
  },
  cronHint: {
    fontSize: 10,
    color: colors.textTertiary,
  },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: { flex: 1, fontSize: fontSize.sm, color: colors.danger },
  footer: {
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bookanizerOrange,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
  },
  sendBtnText: { color: colors.textInverse, fontSize: fontSize.md, fontWeight: '700' },
  confirmOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  confirmCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  confirmTitle: { fontSize: fontSize.lg, fontWeight: '800', color: colors.textPrimary },
  confirmText: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 20 },
  confirmStrong: { color: colors.textPrimary, fontWeight: '700' },
  confirmPreview: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 4,
    marginTop: spacing.xs,
  },
  confirmPreviewTitle: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  confirmPreviewBody: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 20 },
  confirmMeta: { fontSize: fontSize.xs, color: colors.textTertiary, marginTop: 2 },
  confirmPreviewBox: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
    gap: 2,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  confirmBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  confirmCancel: { borderWidth: 1, borderColor: colors.border },
  confirmCancelText: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textSecondary },
  confirmSend: { backgroundColor: colors.bookanizerOrange },
  confirmSendText: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textInverse },
});
