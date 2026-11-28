import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function KYCBanner({ kycStatus, onPress }) {
  if (!kycStatus || kycStatus === 'approved') return null;

  const config = {
    not_submitted: {
      icon: 'shield-outline',
      iconColor: '#f59e0b',
      bgColor: '#fef3c7',
      borderColor: '#fbbf24',
      title: 'Complete KYC Verification',
      message: 'Verify your identity to unlock all features',
      buttonText: 'Complete Now',
      buttonBg: '#f59e0b',
    },
    pending: {
      icon: 'time-outline',
      iconColor: '#3b82f6',
      bgColor: '#dbeafe',
      borderColor: '#60a5fa',
      title: 'KYC Under Review',
      message: 'Your documents are being verified by admin',
      buttonText: 'View Status',
      buttonBg: '#3b82f6',
    },
    rejected: {
      icon: 'alert-circle-outline',
      iconColor: '#ef4444',
      bgColor: '#fee2e2',
      borderColor: '#f87171',
      title: 'KYC Rejected',
      message: 'Please resubmit with correct documents',
      buttonText: 'Resubmit',
      buttonBg: '#ef4444',
    },
  };

  const c = config[kycStatus] || config.not_submitted;

  return (
    <View style={[styles.banner, { backgroundColor: c.bgColor, borderColor: c.borderColor }]}>
      <View style={styles.iconContainer}>
        <Ionicons name={c.icon} size={28} color={c.iconColor} />
      </View>
      <View style={styles.content}>
        <Text style={styles.title}>{c.title}</Text>
        <Text style={styles.message}>{c.message}</Text>
      </View>
      <TouchableOpacity
        style={[styles.button, { backgroundColor: c.buttonBg }]}
        onPress={onPress}
        activeOpacity={0.8}
      >
        <Text style={styles.buttonText}>{c.buttonText}</Text>
        <Ionicons name="arrow-forward" size={16} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    marginHorizontal: 16,
    marginVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  iconContainer: {
    marginRight: 14,
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 4,
  },
  message: {
    fontSize: 13,
    color: '#4b5563',
    lineHeight: 18,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    marginLeft: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
});
