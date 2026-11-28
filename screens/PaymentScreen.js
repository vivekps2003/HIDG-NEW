import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  StatusBar, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { db } from '../firebase';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { C, S, R } from '../theme';
import { sendNotification } from '../notificationHelper';
import { isWalletEnabled } from '../walletHelper';

export default function PaymentScreen({ route, navigation }) {
  const { order } = route.params;
  const [processing, setProcessing] = useState(false);
  const [walletOn, setWalletOn] = useState(false);

  useEffect(() => { isWalletEnabled().then(setWalletOn); }, []);

  const amount = order.estimatedAmount;

  const handleConfirmPayment = () => {
    Alert.alert(
      'Confirm Payment to Seller',
      `Confirm that you will pay ₹${amount?.toLocaleString('en-IN')} directly to ${order.sellerName || 'the seller'} (cash / bank transfer)?\n\nThe seller will then confirm receipt to complete the order.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Confirm',
          onPress: async () => {
            setProcessing(true);
            try {
              await updateDoc(doc(db, 'orders', order.id), {
                status: 'verified',
                agencyPaymentConfirmedAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              if (order.sellerId) {
                await sendNotification(
                  order.sellerId,
                  'payment_received',
                  `${order.agencyName || 'Dealer'} confirmed payment of ₹${amount} for Order #${order.id.slice(-6).toUpperCase()}. Please confirm receipt.`,
                  order.id
                );
              }
              Alert.alert(
                'Payment Confirmed!',
                'Seller has been notified. Order will complete once they confirm receipt.',
                [{ text: 'OK', onPress: () => navigation.goBack() }]
              );
            } catch (e) {
              Alert.alert('Error', e.message || 'Could not confirm payment. Try again.');
            } finally {
              setProcessing(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={C.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Confirm Payment</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>

        {/* Info banner */}
        <View style={styles.infoBanner}>
          <Ionicons name="information-circle" size={22} color="#1d4ed8" />
          <Text style={styles.infoText}>
            Payments are made directly between dealer and seller (cash / bank transfer) outside the app.
            Tap below to confirm you will pay the seller.
          </Text>
        </View>

        {/* Amount card */}
        <View style={styles.amountCard}>
          <Text style={styles.amountLabel}>Amount to Pay Seller</Text>
          <Text style={styles.amountValue}>₹{amount?.toLocaleString('en-IN')}</Text>
          <Text style={styles.amountSub}>Order #{order.id.slice(-6).toUpperCase()}</Text>
        </View>

        {/* Order summary */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Order Summary</Text>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Seller</Text>
            <Text style={styles.rowValue}>{order.sellerName || '—'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Total Weight</Text>
            <Text style={styles.rowValue}>{order.totalKg} kg</Text>
          </View>
          {(order.materials || []).map((mat, i) => (
            <View key={i} style={styles.row}>
              <Text style={styles.rowLabel}>{mat.materialName}</Text>
              <Text style={styles.rowValue}>{mat.quantityKg} kg × ₹{mat.pricePerKg} = ₹{mat.subtotal?.toFixed(0)}</Text>
            </View>
          ))}
          <View style={[styles.row, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total Payout</Text>
            <Text style={styles.totalValue}>₹{amount?.toLocaleString('en-IN')}</Text>
          </View>
        </View>

        {/* Steps */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>How it works</Text>
          {[
            ...(walletOn ? [{ icon: 'checkmark-circle', color: '#10b981', text: 'Platform fee already deducted when you accepted this order' }] : []),
            { icon: 'wallet-outline', color: '#2563eb', text: 'Pay seller directly — cash or bank transfer' },
            { icon: 'phone-portrait-outline', color: '#7c3aed', text: 'Tap "Confirm Payment" below to notify the seller' },
            { icon: 'ribbon-outline', color: '#f59e0b', text: 'Seller taps "Mark Payment Received" → order completes' },
          ].map((step, i) => (
            <View key={i} style={styles.stepRow}>
              <Ionicons name={step.icon} size={18} color={step.color} />
              <Text style={styles.stepText}>{step.text}</Text>
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.confirmBtn, processing && { opacity: 0.6 }]}
          onPress={handleConfirmPayment}
          disabled={processing}
        >
          {processing
            ? <ActivityIndicator color="#fff" />
            : <>
                <Ionicons name="checkmark-circle" size={20} color="#fff" />
                <Text style={styles.confirmBtnText}>Confirm Payment to Seller</Text>
              </>
          }
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: C.textPrimary },
  content: { padding: 16, gap: 16, paddingBottom: 40 },

  infoBanner: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: '#eff6ff', borderRadius: R.lg, padding: 14,
    borderWidth: 1, borderColor: '#bfdbfe',
  },
  infoText: { flex: 1, fontSize: 13, color: '#1e3a8a', lineHeight: 20 },

  amountCard: {
    backgroundColor: C.primaryLight, borderRadius: R.xl, padding: 24,
    alignItems: 'center', borderWidth: 1, borderColor: C.border, ...S.card,
  },
  amountLabel: { fontSize: 13, color: C.primary, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  amountValue: { fontSize: 42, fontWeight: '900', color: C.primary, marginVertical: 8 },
  amountSub: { fontSize: 12, color: C.textMuted },

  card: { backgroundColor: C.surface, borderRadius: R.xl, padding: 16, borderWidth: 1, borderColor: C.border, ...S.card },
  cardTitle: { fontSize: 15, fontWeight: '700', color: C.textPrimary, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  rowLabel: { fontSize: 13, color: C.textSecondary },
  rowValue: { fontSize: 13, fontWeight: '600', color: C.textPrimary, flex: 1, textAlign: 'right' },
  totalRow: { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 10, marginTop: 4 },
  totalLabel: { fontSize: 15, fontWeight: '700', color: C.textPrimary },
  totalValue: { fontSize: 17, fontWeight: '800', color: C.success },

  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  stepText: { flex: 1, fontSize: 13, color: C.textSecondary, lineHeight: 20 },

  confirmBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: '#2563eb', borderRadius: R.lg, paddingVertical: 16, ...S.btn,
  },
  confirmBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
