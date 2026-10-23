/**
 * Push Notification Setup Service (Western Admin)
 *
 * Handles permission, Expo push token retrieval, server registration,
 * and deep-link handling for admin notifications.
 */

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { adminApi } from './api';
import { StorageService } from '../utils/storage';

// How notifications behave while the admin app is running in the foreground.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

class PushNotificationSetup {
  private notificationListener: Notifications.EventSubscription | null = null;
  private responseListener: Notifications.EventSubscription | null = null;
  private tokenListener: Notifications.EventSubscription | null = null;
  private lastRegisteredToken: string | null = null;

  /**
   * Set up listeners + (if already signed in) sync the token with the server.
   * Safe to call before login — the server call is skipped if there is no auth token.
   */
  async initialize(): Promise<void> {
    try {
      const token = await this.registerForPushNotifications();

      if (token) {
        const authToken = await StorageService.getAuthToken();
        if (authToken) {
          await this.registerTokenWithServer(token);
        }
      }

      this.setupNotificationListeners();
    } catch (error) {
      console.error('[PushNotifications] initialize error:', error);
    }
  }

  /**
   * Register for an Expo push token. Returns null on simulator or denied permission.
   */
  async registerForPushNotifications(): Promise<string | null> {
    if (!Device.isDevice) {
      return null;
    }

    const { status: existing } = await Notifications.getPermissionsAsync();
    let finalStatus = existing;
    if (existing !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return null;
    }

    // Android channel must be created before requesting the token so it routes correctly.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FDB913',
      });
    }

    try {
      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId ?? (Constants as any).easConfig?.projectId;

      if (!projectId) {
        console.error('[PushNotifications] EAS projectId missing in app.json extra.eas.projectId');
        return null;
      }

      const tokenResult = await Notifications.getExpoPushTokenAsync({ projectId });
      return tokenResult.data;
    } catch (error) {
      console.error('[PushNotifications] Failed to get Expo push token:', error);
      return null;
    }
  }

  /**
   * Send the token to the bookanizer-server admin endpoint. Auth header is
   * attached by the axios interceptor on apiClient.
   */
  async registerTokenWithServer(pushToken: string): Promise<void> {
    try {
      const result = await adminApi.registerPushToken({
        token: pushToken,
        type: 'expo',
        platform: Platform.OS,
      });

      if (result?.success) {
        this.lastRegisteredToken = pushToken;
      } else {
        console.error('[PushNotifications] Server rejected token:', result?.message);
      }
    } catch (error) {
      console.error('[PushNotifications] Error registering token:', error);
    }
  }

  /**
   * Attach app-lifecycle listeners. Idempotent — re-calling tears down previous ones.
   */
  setupNotificationListeners(): void {
    this.cleanup();

    // Foreground delivery (already shown by the handler above).
    this.notificationListener = Notifications.addNotificationReceivedListener(() => {});

    // User tapped the notification.
    this.responseListener = Notifications.addNotificationResponseReceivedListener(response => {
      this.handleNotificationResponse(response);
    });

    // Token refresh — re-register with the server if the admin is still signed in.
    this.tokenListener = Notifications.addPushTokenListener(async token => {
      try {
        const authToken = await StorageService.getAuthToken();
        if (authToken && token.data) {
          await this.registerTokenWithServer(token.data);
        }
      } catch (error) {
        console.error('[PushNotifications] Token refresh handler failed:', error);
      }
    });
  }

  /**
   * Deep-link from a tapped notification into the right admin screen.
   * Notification data shape (from the server side):
   *   { type: 'admin_new_vendor' | 'admin_new_client' | 'admin_kyc_pending' | 'admin_new_ticket' | 'admin_chat_escalation', vendor_id?, client_id?, ticket_id?, session_id? }
   */
  async handleNotificationResponse(response: Notifications.NotificationResponse): Promise<void> {
    const data = response.notification.request.content.data as Record<string, any> | undefined;
    if (!data || !data.type) {
      router.push('/(bookanizer)/notifications');
      return;
    }

    // Small delay so navigation runs after the router is ready (cold-start tap).
    await new Promise(resolve => setTimeout(resolve, 100));

    try {
      switch (data.type) {
        case 'admin_new_vendor':
          if (data.vendor_id) {
            router.push(`/(bookanizer)/beauticians/${data.vendor_id}` as any);
          } else {
            router.push('/(bookanizer)/beauticians');
          }
          break;

        case 'admin_new_client':
          if (data.client_id) {
            router.push(`/(bookanizer)/users/${data.client_id}` as any);
          } else {
            router.push('/(bookanizer)/users');
          }
          break;

        case 'admin_kyc_pending':
        case 'admin_kyc_failed':
          router.push('/(bookanizer)/kyc');
          break;

        case 'admin_new_ticket':
          if (data.ticket_id) {
            router.push(`/(bookanizer)/tickets/${data.ticket_id}` as any);
          } else {
            router.push('/(bookanizer)/tickets');
          }
          break;

        case 'admin_chat_escalation':
          if (data.session_id) {
            router.push(`/(bookanizer)/chats/${data.session_id}` as any);
          } else {
            router.push('/(bookanizer)/chats');
          }
          break;

        case 'admin_payment_failed':
        case 'admin_booking_cancelled':
        case 'admin_new_booking':
        case 'admin_balance_paid':
          if (data.booking_id) {
            router.push(`/(bookanizer)/bookings/${data.booking_id}` as any);
          } else {
            router.push('/(bookanizer)/bookings');
          }
          break;

        case 'admin_refund_processed':
        case 'admin_withdrawal_request':
          router.push('/(bookanizer)/transactions');
          break;

        case 'admin_subscription_new':
        case 'admin_subscription_cancelled':
          router.push('/(bookanizer)/beauticians/subscriptions');
          break;

        case 'admin_low_rating':
        case 'admin_first_booking':
          if (data.vendor_id) {
            router.push(`/(bookanizer)/beauticians/${data.vendor_id}` as any);
          } else {
            router.push('/(bookanizer)/beauticians');
          }
          break;

        case 'admin_login_alert':
          // No dedicated security screen yet — surface in notifications.
          router.push('/(bookanizer)/notifications');
          break;

        default:
          router.push('/(bookanizer)/notifications');
      }
    } catch (error) {
      console.error('[PushNotifications] Failed to handle response:', error);
      router.push('/(bookanizer)/notifications');
    }
  }

  /**
   * Called from AuthContext after a successful login. Re-registers in case the
   * token was retrieved pre-auth (no auth header was available then).
   */
  async registerForUser(_adminId: string): Promise<void> {
    try {
      const token = await this.registerForPushNotifications();
      if (token) {
        await this.registerTokenWithServer(token);
      }
    } catch (error) {
      console.error('[PushNotifications] registerForUser failed:', error);
    }
  }

  /**
   * Best-effort deactivation when the admin logs out. Call BEFORE clearing
   * the auth token — the request needs the Bearer header.
   */
  async clearForUser(): Promise<void> {
    try {
      const token = this.lastRegisteredToken;
      await adminApi.clearPushToken(token ?? undefined);
      this.lastRegisteredToken = null;
    } catch (error) {
      // Logout shouldn't fail because of this — log and move on.
      console.error('[PushNotifications] clearForUser failed:', error);
    }
  }

  cleanup(): void {
    this.notificationListener?.remove();
    this.notificationListener = null;
    this.responseListener?.remove();
    this.responseListener = null;
    this.tokenListener?.remove();
    this.tokenListener = null;
  }
}

export const pushNotificationSetup = new PushNotificationSetup();
