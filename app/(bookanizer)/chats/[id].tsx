import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { adminApi } from '../../../services/api';
import { ChatSessionDetail, ChatTurn } from '../../../types/global';
import { isDocumentPickerAvailable, pickDocument } from '../../../utils/pickDocument';
import {
  isImagePickerAvailable,
  pickImageFromCamera,
  pickImageFromLibrary,
  type PickedImage,
} from '../../../utils/pickImage';

const formatBytes = (bytes?: number | null): string => {
  if (bytes == null) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
import { useAuth } from '../../../contexts/AuthContext';
import { StatusBadge } from '../../../components/admin/StatusBadge';
import ChatAttachmentMenu from '../../../components/admin/ChatAttachmentMenu';
import {
  QuickReplyPicker,
  type QuickReplyPickerRef,
} from '../../../components/admin/QuickReplyPicker';
import CustomerContextSheet from '../../../components/admin/CustomerContextSheet';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

export default function ChatSessionDetailScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const { id } = useLocalSearchParams<{ id: string }>();
  const { admin } = useAuth();

  const [detail, setDetail] = useState<ChatSessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [composer, setComposer] = useState('');
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [contextSheetOpen, setContextSheetOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<{
    uri: string;
    name: string;
    size?: number;
    mimeType?: string;
  } | null>(null);
  const [pendingImage, setPendingImage] = useState<{
    uri: string;
    mimeType?: string;
    fileName?: string;
  } | null>(null);

  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const quickReplyRef = useRef<QuickReplyPickerRef>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const res = await adminApi.getChatSession(id);
      if (res.success && res.data) {
        setDetail(res.data);
      } else {
        setError(res.message || 'Session not found');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const session = detail?.session;
  const turns = detail?.turns ?? [];

  const handlePickup = async () => {
    if (!id) return;
    setBusy(true);
    try {
      const res = await adminApi.assignChatSession(id);
      if (res.success) {
        await load();
      } else {
        Alert.alert('Error', res.message || 'Failed to pick up chat');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = () => {
    if (!id) return;
    Alert.alert('Resolve session?', 'This will mark the chat as resolved.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Resolve',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            const res = await adminApi.resolveChatSession(id);
            if (res.success) {
              await load();
            } else {
              Alert.alert('Error', res.message || 'Failed to resolve');
            }
          } catch (err: any) {
            Alert.alert(
              'Error',
              err?.response?.data?.message || err?.message || 'Network error'
            );
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const handlePickFile = async () => {
    const file = await pickDocument();
    if (file) {
      setPendingImage(null);
      setPendingFile({
        uri: file.uri,
        name: file.name,
        size: file.size,
        mimeType: file.mimeType,
      });
    }
  };

  const applyPickedImage = (image: PickedImage) => {
    setPendingFile(null);
    setPendingImage({
      uri: image.uri,
      mimeType: image.mimeType,
      fileName: image.fileName,
    });
  };

  const handlePickFromCamera = async () => {
    const image = await pickImageFromCamera();
    if (image) applyPickedImage(image);
  };

  const handlePickFromLibrary = async () => {
    const image = await pickImageFromLibrary();
    if (image) applyPickedImage(image);
  };

  const canAttachFiles = isDocumentPickerAvailable();
  const canAttachImages = isImagePickerAvailable();
  const canSendMessage = !!composer.trim() || !!pendingFile || !!pendingImage;

  const handleSend = async () => {
    if (!id) return;
    if (!composer.trim() && !pendingFile && !pendingImage) return;
    setSending(true);
    const text = composer.trim();
    try {
      let extras:
        | {
            image_url?: string;
            file_url?: string;
            file_name?: string;
            file_size?: number;
            file_type?: string;
          }
        | undefined;

      if (pendingImage) {
        const uploadRes = await adminApi.uploadChatImage(id, {
          uri: pendingImage.uri,
          mimeType: pendingImage.mimeType,
          fileName: pendingImage.fileName,
        });
        if (!uploadRes.success || !uploadRes.data?.url) {
          Alert.alert('Error', uploadRes.message || 'Failed to upload image');
          setSending(false);
          return;
        }
        extras = { image_url: uploadRes.data.url };
      } else if (pendingFile) {
        const uploadRes = await adminApi.uploadChatFile(id, {
          uri: pendingFile.uri,
          name: pendingFile.name,
          mimeType: pendingFile.mimeType,
        });
        if (!uploadRes.success || !uploadRes.data?.url) {
          Alert.alert('Error', uploadRes.message || 'Failed to upload file');
          setSending(false);
          return;
        }
        extras = {
          file_url: uploadRes.data.url,
          file_name: uploadRes.data.name || pendingFile.name,
          file_size: uploadRes.data.size ?? pendingFile.size,
          file_type: uploadRes.data.type || pendingFile.mimeType,
        };
      }

      const res = await adminApi.sendChatMessage(id, text, extras);
      if (res.success) {
        setComposer('');
        setPendingFile(null);
        setPendingImage(null);
        await load();
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
      } else {
        Alert.alert('Error', res.message || 'Failed to send');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Network error');
    } finally {
      setSending(false);
    }
  };

  const isAssignedToMe = session?.assigned_admin_id === admin?.admin_id;
  const isResolvable =
    session?.status === 'admin_handling' || session?.status === 'escalated';
  const canSend = isAssignedToMe && session?.status === 'admin_handling';
  const canPickup =
    session?.status === 'escalated' ||
    (session?.status === 'admin_handling' && !isAssignedToMe);

  const title =
    session?.business_name ||
    session?.user_name ||
    (session?.user_id ? `User #${session.user_id.slice(0, 6)}` : 'Chat session');

  return (
    <View style={styles.container}>
      <View style={[styles.headerRow, { paddingTop: insets.top + spacing.sm }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.headerCenter}
          onPress={() => session && (session.user_id || session.user_email) && setContextSheetOpen(true)}
          disabled={!session || (!session.user_id && !session.user_email)}
          activeOpacity={0.6}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {title}
            </Text>
            {session && (session.user_id || session.user_email) && (
              <Ionicons name="information-circle-outline" size={16} color={colors.textTertiary} />
            )}
          </View>
          {session && <StatusBadge status={session.status} />}
        </TouchableOpacity>
        {canPickup ? (
          <TouchableOpacity
            style={[styles.headerAction, busy && styles.btnDisabled]}
            onPress={handlePickup}
            disabled={busy}
            activeOpacity={0.7}
          >
            {busy ? (
              <ActivityIndicator color={colors.textInverse} size="small" />
            ) : (
              <Text style={styles.headerActionText}>Pick Up</Text>
            )}
          </TouchableOpacity>
        ) : isResolvable ? (
          <TouchableOpacity
            style={[styles.headerAction, styles.headerActionResolve, busy && styles.btnDisabled]}
            onPress={handleResolve}
            disabled={busy}
            activeOpacity={0.7}
          >
            {busy ? (
              <ActivityIndicator color={colors.textInverse} size="small" />
            ) : (
              <Text style={styles.headerActionText}>Resolve</Text>
            )}
          </TouchableOpacity>
        ) : (
          <View style={{ width: 80 }} />
        )}
      </View>

      {loading && !detail ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.bookanizerOrange} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
        >
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.thread}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() =>
              scrollRef.current?.scrollToEnd({ animated: false })
            }
          >
            {turns.map((turn) => (
              <Bubble key={turn.id} turn={turn} onImagePress={setPreviewUrl} />
            ))}

            {!turns.length && (
              <View style={styles.emptyThread}>
                <Text style={styles.emptyThreadText}>No messages yet</Text>
              </View>
            )}
          </ScrollView>

          {/* Composer */}
          {canSend ? (
            <View style={[styles.composerWrap, { paddingBottom: insets.bottom }]}>
              {pendingImage && (
                <View style={styles.imagePreviewWrap}>
                  <Image source={{ uri: pendingImage.uri }} style={styles.imagePreview} />
                  <TouchableOpacity
                    onPress={() => setPendingImage(null)}
                    hitSlop={6}
                    style={styles.imagePreviewRemove}
                  >
                    <Ionicons name="close" size={14} color="#fff" />
                  </TouchableOpacity>
                </View>
              )}
              {pendingFile && (
                <View style={styles.filePreview}>
                  <Ionicons
                    name="document-text-outline"
                    size={18}
                    color={colors.textSecondary}
                  />
                  <View style={styles.filePreviewInfo}>
                    <Text style={styles.filePreviewName} numberOfLines={1}>
                      {pendingFile.name}
                    </Text>
                    {pendingFile.size != null && (
                      <Text style={styles.filePreviewMeta}>
                        {formatBytes(pendingFile.size)}
                      </Text>
                    )}
                  </View>
                  <TouchableOpacity
                    onPress={() => setPendingFile(null)}
                    hitSlop={6}
                    style={styles.filePreviewRemove}
                  >
                    <Ionicons name="close" size={16} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              )}
              <View style={styles.composer}>
                <ChatAttachmentMenu
                  open={attachMenuOpen}
                  onToggle={() => setAttachMenuOpen((v) => !v)}
                  onClose={() => setAttachMenuOpen(false)}
                  disabled={sending}
                  canAttachImages={canAttachImages}
                  canAttachFiles={canAttachFiles}
                  onCamera={handlePickFromCamera}
                  onPhotos={handlePickFromLibrary}
                  onFile={handlePickFile}
                  onQuickReply={() => quickReplyRef.current?.open()}
                />
                <View style={styles.inputPill}>
                  <TextInput
                    style={styles.inputPillField}
                    value={composer}
                    onChangeText={setComposer}
                    placeholder="Text Message"
                    placeholderTextColor={colors.textTertiary}
                    multiline
                    editable={!sending}
                  />
                  <TouchableOpacity
                    style={[
                      styles.sendBtnInline,
                      (!canSendMessage || sending) && styles.sendBtnInlineDisabled,
                    ]}
                    onPress={handleSend}
                    disabled={sending || !canSendMessage}
                    activeOpacity={0.8}
                    accessibilityLabel="Send message"
                  >
                    {sending ? (
                      <ActivityIndicator color={colors.bookanizerOrange} size="small" />
                    ) : (
                      <Ionicons
                        name="arrow-up-circle"
                        size={30}
                        color={canSendMessage ? colors.bookanizerOrange : colors.textTertiary}
                      />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
              <QuickReplyPicker
                ref={quickReplyRef}
                hideTrigger
                onSelect={(content) =>
                  setComposer((prev) => (prev ? prev + '\n' + content : content))
                }
                customerName={session?.user_name || undefined}
                disabled={sending}
              />
            </View>
          ) : (
            <View style={[styles.composerNote, { paddingBottom: spacing.md + insets.bottom }]}>
              <Text style={styles.composerNoteText}>
                {canPickup
                  ? "Tap 'Pick Up' to take over this conversation"
                  : session?.status === 'resolved'
                  ? 'This conversation is resolved'
                  : isAssignedToMe
                  ? "This session can't accept replies right now"
                  : 'This session is being handled by another admin'}
              </Text>
            </View>
          )}
        </KeyboardAvoidingView>
      )}

      {/* Full-screen image preview */}
      <Modal
        visible={!!previewUrl}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUrl(null)}
      >
        <Pressable
          style={previewStyles.overlay}
          onPress={() => setPreviewUrl(null)}
        >
          <View style={previewStyles.topBar}>
            <TouchableOpacity
              onPress={() => setPreviewUrl(null)}
              hitSlop={8}
              style={previewStyles.iconBtn}
            >
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => previewUrl && Linking.openURL(previewUrl)}
              hitSlop={8}
              style={previewStyles.iconBtn}
            >
              <Ionicons name="open-outline" size={22} color="#fff" />
            </TouchableOpacity>
          </View>
          {previewUrl && (
            <Image
              source={{ uri: previewUrl }}
              style={previewStyles.image}
              resizeMode="contain"
            />
          )}
        </Pressable>
      </Modal>

      {/* Customer info sheet (parity with the web sidebar) */}
      <CustomerContextSheet
        visible={contextSheetOpen}
        onClose={() => setContextSheetOpen(false)}
        identifier={session?.user_id || session?.user_email || null}
        returnTo={id ? `/(bookanizer)/chats/${id}` : undefined}
      />
    </View>
  );
}

const Bubble: React.FC<{
  turn: ChatTurn;
  onImagePress: (url: string) => void;
}> = ({ turn, onImagePress }) => {
  const { colors } = useTheme();
  const bubbleStyles = useThemedStyles(createBubbleStyles);
  const role = turn.role;
  const isSystem = role === 'system';

  // System messages render without a bubble, centered, italic.
  if (isSystem) {
    return (
      <View style={bubbleStyles.systemRow}>
        <Text style={bubbleStyles.systemText}>{turn.content}</Text>
        <Text style={bubbleStyles.systemTime}>
          {new Date(turn.created_at).toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
      </View>
    );
  }

  const label =
    role === 'user' ? 'User' : role === 'ai' ? 'AI' : role === 'admin' ? 'Admin' : role;

  const hasImage = !!turn.image_url;
  const hasFile = !!turn.file_url;
  // Hide content text when it's just the placeholder
  const showText =
    !!turn.content &&
    turn.content.trim() !== '[Image]' &&
    turn.content.trim() !== '[File]';

  const isAdmin = role === 'admin';

  const openFile = async (url: string) => {
    try {
      const can = await Linking.canOpenURL(url);
      if (can) {
        Linking.openURL(url);
      } else {
        Alert.alert('Cannot open file', 'No app is available to open this file type.');
      }
    } catch {
      Alert.alert('Cannot open file', 'Something went wrong opening this file.');
    }
  };

  return (
    <View style={bubbleStyles.row}>
      <Text style={[bubbleStyles.roleLabel, isAdmin && bubbleStyles.roleLabelAdmin]}>
        {label}
      </Text>
      <View
        style={[
          bubbleStyles.bubble,
          isAdmin && bubbleStyles.bubbleAdmin,
          hasImage && bubbleStyles.bubbleWithImage,
        ]}
      >
        {hasImage && (
          <Pressable onPress={() => onImagePress(turn.image_url!)}>
            <Image
              source={{ uri: turn.image_url! }}
              style={bubbleStyles.image}
              resizeMode="cover"
            />
          </Pressable>
        )}

        {hasFile && (
          <TouchableOpacity
            style={bubbleStyles.fileCard}
            activeOpacity={0.7}
            onPress={() => openFile(turn.file_url!)}
          >
            <Ionicons
              name="document-text-outline"
              size={22}
              color={colors.textPrimary}
            />
            <View style={bubbleStyles.fileInfo}>
              <Text style={bubbleStyles.fileName} numberOfLines={1}>
                {turn.file_name || 'Attachment'}
              </Text>
              {turn.file_size != null && (
                <Text style={bubbleStyles.fileMeta}>
                  {formatBytes(turn.file_size)}
                </Text>
              )}
            </View>
            <Ionicons
              name="download-outline"
              size={18}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        )}

        {showText && (
          <Text style={[bubbleStyles.text, (hasImage || hasFile) && { marginTop: 6 }]}>
            {turn.content}
          </Text>
        )}
        <Text style={bubbleStyles.time}>
          {new Date(turn.created_at).toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
      </View>
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, gap: 4 },
  headerTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  headerAction: {
    backgroundColor: colors.bookanizerOrange,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    minWidth: 80,
    alignItems: 'center',
  },
  headerActionResolve: { backgroundColor: colors.success },
  headerActionText: {
    color: colors.textInverse,
    fontWeight: '700',
    fontSize: fontSize.sm,
  },
  btnDisabled: { opacity: 0.6 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  errorText: { color: colors.danger, fontSize: fontSize.sm },
  thread: {
    padding: spacing.md,
    gap: spacing.md,
  },
  emptyThread: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyThreadText: { color: colors.textSecondary, fontSize: fontSize.sm },
  composerWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  inputPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    minHeight: 40,
    borderRadius: 22,
    paddingLeft: spacing.md,
    paddingRight: 6,
    paddingVertical: 6,
    backgroundColor: colors.divider,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  inputPillField: {
    flex: 1,
    minHeight: 28,
    maxHeight: 120,
    fontSize: fontSize.md,
    color: colors.textPrimary,
    paddingTop: Platform.OS === 'ios' ? 6 : 4,
    paddingBottom: Platform.OS === 'ios' ? 6 : 4,
    lineHeight: 20,
  },
  sendBtnInline: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  sendBtnInlineDisabled: {
    opacity: 0.45,
  },
  imagePreviewWrap: {
    alignSelf: 'flex-start',
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  imagePreview: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
    backgroundColor: colors.divider,
  },
  imagePreviewRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filePreviewInfo: {
    flex: 1,
    minWidth: 0,
  },
  filePreviewName: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  filePreviewMeta: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  filePreviewRemove: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.divider,
  },
  composerNote: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  composerNoteText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

const createBubbleStyles = (colors: AppColors) =>
  StyleSheet.create({
    row: {
      alignItems: 'flex-start',
      gap: 4,
    },
    roleLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
      letterSpacing: 0.3,
      paddingLeft: 4,
    },
    roleLabelAdmin: {
      color: colors.bookanizerOrange,
    },
    bubble: {
      maxWidth: '90%',
      backgroundColor: colors.brandLight,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
      borderRadius: radius.lg,
      borderTopLeftRadius: 4,
    },
    bubbleAdmin: {
      backgroundColor: colors.productBookanizer,
    },
    bubbleWithImage: {
      paddingHorizontal: 6,
      paddingVertical: 6,
    },
    image: {
      width: 220,
      height: 220,
      borderRadius: radius.md,
      backgroundColor: colors.divider,
    },
    fileCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 10,
      paddingVertical: 10,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      minWidth: 200,
      maxWidth: 260,
    },
    fileInfo: {
      flex: 1,
      minWidth: 0,
    },
    fileName: {
      fontSize: fontSize.sm,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    fileMeta: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 1,
    },
    text: {
      fontSize: fontSize.sm,
      color: colors.textPrimary,
      lineHeight: 20,
    },
    time: {
      fontSize: 10,
      color: colors.textSecondary,
      marginTop: 4,
    },
    systemRow: {
      alignItems: 'center',
      paddingVertical: 4,
    },
    systemText: {
      fontSize: fontSize.xs,
      color: colors.textSecondary,
      fontStyle: 'italic',
      textAlign: 'center',
      paddingHorizontal: spacing.md,
    },
    systemTime: {
      fontSize: 10,
      color: colors.textTertiary,
      marginTop: 2,
    },
  });

const previewStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBar: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
