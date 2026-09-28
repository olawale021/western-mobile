import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { MostBookedVendor } from '../../types/global';
import { fontSize, radius, spacing } from '../../constants/theme';
import type { AppColors } from '../../constants/themes';
import { useThemedStyles } from '../../hooks/useThemedStyles';
import { useTheme } from '../../contexts/ThemeContext';

interface MostBookedVendorsListProps {
  data: MostBookedVendor[] | null;
  loading?: boolean;
  title?: string;
}

export const MostBookedVendorsList: React.FC<MostBookedVendorsListProps> = ({
  data,
  loading,
  title = 'Most booked beauticians all time',
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>

      {loading && !data?.length ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={colors.bookanizerOrange} />
        </View>
      ) : !data?.length ? (
        <View style={styles.loadingBox}>
          <Text style={styles.emptyText}>No bookings yet</Text>
        </View>
      ) : (
        <View>
          {data.map((vendor, i) => (
            <TouchableOpacity
              key={vendor.vendor_id}
              activeOpacity={0.7}
              style={[styles.row, i < data.length - 1 && styles.rowBorder]}
              onPress={() =>
                router.push({
                  pathname: '/(bookanizer)/beauticians/[id]',
                  params: { id: vendor.vendor_id },
                })
              }
            >
              <View style={styles.avatar}>
                {vendor.profile_picture ? (
                  <Image source={{ uri: vendor.profile_picture }} style={styles.avatarImg} />
                ) : (
                  <Ionicons name="person" size={18} color={colors.textTertiary} />
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {vendor.business_name || vendor.name || 'Unnamed'}
                </Text>
                {vendor.name && vendor.name !== vendor.business_name ? (
                  <Text style={styles.business} numberOfLines={1}>
                    {vendor.name}
                  </Text>
                ) : null}
              </View>

              <Text style={styles.bookings}>
                {vendor.bookings_count.toLocaleString()} Bookings
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

const createStyles = (colors: AppColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  name: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  business: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 1 },
  bookings: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '600' },
  loadingBox: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.sm },
});
