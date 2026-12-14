import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import type { HostInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { AdminHeader } from '../../../components/admin/AdminHeader';
import { ToolsTabBar } from '../../../components/admin/ToolsTabBar';
import { fontSize, radius, spacing } from '../../../constants/theme';
import type { AppColors } from '../../../constants/themes';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { useTheme } from '../../../contexts/ThemeContext';

interface Preset {
  label: string;
  value: string;
}

const PRESETS: Preset[] = [
  { label: 'Bookanizer signup', value: 'https://www.bookanizer.com/user-select' },
  { label: 'WhatsApp click-to-chat', value: 'https://wa.me/2340000000000?text=Hi%20Bookanizer' },
];

export default function QrToolScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [text, setText] = useState('https://www.bookanizer.com/user-select');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const qrRef = useRef<HostInstance>(null);

  const applyWhatsAppBuilder = () => {
    const digits = phone.replace(/[^\d]/g, '');
    if (!digits) return;
    const base = `https://wa.me/${digits}`;
    setText(message.trim() ? `${base}?text=${encodeURIComponent(message.trim())}` : base);
  };

  const handleShare = async () => {
    try {
      const uri = await captureRef(qrRef, { format: 'png', quality: 1 });
      const available = await Sharing.isAvailableAsync();
      if (available) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png' });
      }
    } catch (err) {
      console.error('QR share failed:', err);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <AdminHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Tools</Text>
        <ToolsTabBar />

        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Ionicons name="qr-code-outline" size={20} color={colors.textSecondary} />
            <Text style={styles.cardTitle}>QR Code Generator</Text>
          </View>
          <Text style={styles.subtitle}>Paste any URL or text. Updates live — share as PNG when ready.</Text>

          <Text style={styles.label}>Text or URL</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="https://example.com"
            placeholderTextColor={colors.textTertiary}
            multiline
            style={styles.input}
          />

          <Text style={styles.label}>Quick presets</Text>
          <View style={styles.chipRow}>
            {PRESETS.map((p) => (
              <TouchableOpacity key={p.label} onPress={() => setText(p.value)} style={styles.chip}>
                <Text style={styles.chipText}>{p.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.builderCard}>
            <Text style={styles.builderTitle}>WhatsApp click-to-chat builder</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Phone (e.g. 2348031234567)"
              placeholderTextColor={colors.textTertiary}
              keyboardType="phone-pad"
              style={styles.builderInput}
            />
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Prefilled message (optional)"
              placeholderTextColor={colors.textTertiary}
              style={styles.builderInput}
            />
            <TouchableOpacity onPress={applyWhatsAppBuilder} disabled={!phone.replace(/[^\d]/g, '')} style={styles.smallBtn}>
              <Text style={styles.smallBtnText}>Use this URL</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.qrWrap}>
            <View ref={qrRef} collapsable={false} style={styles.qrCanvas}>
              {text.trim() ? (
                <QRCode value={text.trim()} size={220} backgroundColor="#fff" color="#000" />
              ) : (
                <Text style={styles.noContent}>No content</Text>
              )}
            </View>
            <TouchableOpacity onPress={handleShare} disabled={!text.trim()} style={styles.shareBtn}>
              <Ionicons name="share-outline" size={16} color="#fff" />
              <Text style={styles.shareBtnText}>Share / Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.md },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: 4 },
  cardTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.textPrimary },
  subtitle: { fontSize: fontSize.xs, color: colors.textSecondary, marginBottom: spacing.md },
  label: { fontSize: fontSize.xs, fontWeight: '600', color: colors.textSecondary, marginTop: spacing.sm, marginBottom: 4 },
  input: {
    backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, color: colors.textPrimary, fontSize: fontSize.sm, minHeight: 60,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border },
  chipText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
  builderCard: { marginTop: spacing.md, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  builderTitle: { fontSize: fontSize.xs, fontWeight: '700', color: colors.textPrimary },
  builderInput: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 8, color: colors.textPrimary, fontSize: fontSize.xs },
  smallBtn: { alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 10 },
  smallBtnText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
  qrWrap: { alignItems: 'center', marginTop: spacing.lg, gap: spacing.md },
  qrCanvas: { backgroundColor: '#fff', padding: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', minHeight: 260, minWidth: 260 },
  noContent: { color: '#9ca3af', fontSize: fontSize.xs },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#25D366', borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: spacing.lg },
  shareBtnText: { color: '#fff', fontWeight: '700', fontSize: fontSize.sm },
});
