import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, StyleSheet,
  StatusBar, TouchableOpacity, ActivityIndicator, Alert, Linking, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { auth, db } from '../firebase';
import { collection, query, where, onSnapshot, orderBy, doc, updateDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { C, S, R } from '../theme';
import { sendNotification, NotificationTemplates } from '../notificationHelper';
import { canCancelOrder } from '../config/appConfig';
import { cancelOrder } from '../utils/orderHelper';
import NotificationBell from '../components/NotificationBell';

const STATUS = {
  pending:          { label: 'Pending',           bg: '#FEF3C7', text: '#92400E', icon: 'time-outline' },
  accepted:         { label: 'Accepted',          bg: '#DBEAFE', text: '#1E40AF', icon: 'checkmark-circle-outline' },
  picked_up:        { label: 'Picked Up',         bg: '#D1FAE5', text: '#065F46', icon: 'cube-outline' },
  weight_verified:  { label: 'Verify Weight',     bg: '#FEF3C7', text: '#92400E', icon: 'scale-outline' },
  verified:         { label: 'Awaiting Payment',  bg: '#FEF9C3', text: '#854D0E', icon: 'hourglass-outline' },
  payment_received: { label: 'Payment Received',  bg: '#D1FAE5', text: '#065F46', icon: 'wallet-outline' },
  completed:        { label: 'Completed',         bg: '#D1FAE5', text: '#065F46', icon: 'ribbon-outline' },
  rejected:         { label: 'Rejected',          bg: '#FEE2E2', text: '#991B1B', icon: 'close-circle-outline' },
};

const openMaps = (lat, lng, label) => {
  if (lat && lng) {
    const url = Platform.OS === 'ios'
      ? `maps://?daddr=${lat},${lng}&dirflg=d`
      : `google.navigation:q=${lat},${lng}`;
    Linking.openURL(url).catch(() =>
      Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`)
    );
  } else if (label) {
    const encoded = encodeURIComponent(label);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encoded}`);
  } else {
    Alert.alert('No Location', 'Location details not available for this order.');
  }
};

const fmt = (ts) => {
  if (!ts?.toDate) return '—';
  return ts.toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const formatShortDate = (date) => {
  if (!date) return 'Select date';
  return new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const toStartOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const toEndOfDay = (date) => {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
};

const getInitialDateRange = () => {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - 30);
  return { from, to };
};

export default function SellerOrders({ navigation }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [partyProfiles, setPartyProfiles] = useState({});
  const [fromDate, setFromDate] = useState(getInitialDateRange().from);
  const [toDate, setToDate] = useState(getInitialDateRange().to);
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) { setLoading(false); return; }
    const q = query(collection(db, 'orders'), where('sellerId', '==', uid), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, async snap => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setOrders(data);
      setLoading(false);
      // Fetch agency profiles not yet cached
      const ids = [...new Set(data.map(o => o.agencyId).filter(Boolean))];
      const missing = ids.filter(id => !partyProfiles[id]);
      if (missing.length > 0) {
        const fetched = {};
        await Promise.all(missing.map(async id => {
          const snap = await getDoc(doc(db, 'users', id));
          if (snap.exists()) fetched[id] = snap.data();
        }));
        setPartyProfiles(prev => ({ ...prev, ...fetched }));
      }
    }, err => {
      Alert.alert('Error', err.message);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const handleMarkPaymentReceived = async (order) => {
    Alert.alert(
      'Confirm Payment Received',
      `Have you received the payment of ₹${order.estimatedAmount?.toLocaleString('en-IN')} from the dealer outside the app?`,
      [
        { text: 'Not Yet', style: 'cancel' },
        {
          text: 'Yes, Received',
          onPress: async () => {
            try {
              await updateDoc(doc(db, 'orders', order.id), {
                status: 'completed',
                paymentReceivedAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              if (order.agencyId) {
                await sendNotification(
                  order.agencyId,
                  'payment_received',
                  `${order.sellerName || 'Seller'} confirmed payment received for Order #${order.id.slice(-6).toUpperCase()}`,
                  order.id
                );
              }
              Alert.alert('Order Completed!', 'Payment confirmed. Order is now complete.');
            } catch (err) {
              Alert.alert('Error', err.message);
            }
          },
        },
      ]
    );
  };

  const handleAcceptWeight = async (order) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'verified',
        sellerVerifiedAt: new Date(),
      });
      if (order.agencyId) {
        const notif = NotificationTemplates.weightAccepted(order.sellerName || 'Seller');
        await sendNotification(order.agencyId, notif.type, notif.message, order.id);
      }
      Alert.alert('Success', 'Weight accepted! Dealer can now process payment.');
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const handleCancelOrder = async (order) => {
    if (!canCancelOrder(order)) {
      Alert.alert('Cannot Cancel', 'This order cannot be cancelled at this stage.');
      return;
    }

    Alert.alert(
      'Cancel Order',
      'Are you sure you want to cancel this order?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              await cancelOrder(order, auth.currentUser?.uid, 'Cancelled by seller');
              Alert.alert('Success', 'Order cancelled successfully');
            } catch (err) {
              Alert.alert('Error', err.message || 'Failed to cancel order');
            }
          },
        },
      ]
    );
  };

  const filteredOrders = orders.filter((order) => {
    const createdAt = order.createdAt?.toDate ? order.createdAt.toDate() : new Date(order.createdAt || Date.now());
    const start = toStartOfDay(fromDate);
    const end = toEndOfDay(toDate);
    return createdAt >= start && createdAt <= end;
  });

  const exportFilteredOrders = async () => {
    if (!filteredOrders.length) {
      Alert.alert('No data', 'There are no sales in the selected date range.');
      return;
    }

    const header = ['Date', 'Agency', 'Material', 'Qty (kg)', 'Rate / kg', 'Amount'];
    const rows = filteredOrders.flatMap((order) => {
      const dateStr = order.createdAt?.toDate 
        ? order.createdAt.toDate().toISOString().split('T')[0]
        : new Date(order.createdAt || Date.now()).toISOString().split('T')[0];
      const materials = order.materials || [];
      if (!materials.length) {
        return [[dateStr, order.agencyName || '', '', '', '', order.estimatedAmount || 0]];
      }
      return materials.map((mat) => [
        dateStr,
        order.agencyName || '',
        mat.materialName || '',
        Number(mat.quantityKg || 0),
        Number(mat.pricePerKg || 0),
        Number(mat.subtotal || 0),
      ]);
    });

    const csv = [header, ...rows]
      .map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const fileName = `seller-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    const fileUri = `${FileSystem.documentDirectory}${fileName}`;

    try {
      await FileSystem.writeAsStringAsync(fileUri, csv);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, { mimeType: 'text/csv', dialogTitle: 'Download sales report', UTI: 'public.comma-separated-values-text' });
      } else {
        Alert.alert('Export ready', `File saved to: ${fileUri}`);
      }
    } catch (error) {
      Alert.alert('Export failed', 'Unable to generate the sales report.');
      console.error(error);
    }
  };

  const renderOrder = ({ item }) => {
    const st = STATUS[item.status] || STATUS.pending;
    const needsVerification = item.status === 'weight_verified';
    const canCancel = canCancelOrder(item);
    const agency = partyProfiles[item.agencyId];

    return (
      <View style={styles.card}>
        {/* Header */}
        <View style={styles.cardHeader}>
          <View style={styles.agencyRow}>
            <View style={styles.agencyIcon}>
              <Text style={styles.agencyInitial}>{(item.agencyName || 'D')[0].toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.agencyName}>{item.agencyName || 'Dealer'}</Text>
              {agency?.location && (
                <View style={styles.infoLine}>
                  <Ionicons name="location-outline" size={11} color={C.textMuted} />
                  <Text style={styles.infoLineText}>{agency.location}</Text>
                </View>
              )}
              {agency?.phone && (
                <View style={styles.infoLine}>
                  <Ionicons name="call-outline" size={11} color={C.textMuted} />
                  <Text style={styles.infoLineText}>{agency.phone}</Text>
                </View>
              )}
              {agency?.gstNumber && (
                <View style={styles.infoLine}>
                  <Ionicons name="document-text-outline" size={11} color={C.textMuted} />
                  <Text style={styles.infoLineText}>GST: {agency.gstNumber}</Text>
                </View>
              )}
              <Text style={styles.orderDate}>{fmt(item.createdAt)}</Text>
            </View>
          </View>
          <View style={styles.headerRight}>
            <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
              <Ionicons name={st.icon} size={11} color={st.text} />
              <Text style={[styles.statusText, { color: st.text }]}>{st.label}</Text>
            </View>
            {canCancel && (
              <TouchableOpacity onPress={() => handleCancelOrder(item)} style={styles.cancelIconBtn}>
                <Ionicons name="close-circle" size={20} color={C.danger} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Directions to agency */}
        <TouchableOpacity
          style={styles.directionsBtn}
          onPress={() => openMaps(
            agency?.latitude, agency?.longitude,
            agency?.address || agency?.location || item.agencyName
          )}
        >
          <Ionicons name="navigate" size={15} color="#fff" />
          <Text style={styles.directionsBtnText}>Get Directions to Dealer</Text>
        </TouchableOpacity>

        <View style={styles.divider} />

        {/* Materials */}
        {(item.materials || []).map((mat, i) => (
          <View key={i} style={styles.matRow}>
            <View style={styles.matDot} />
            <Text style={styles.matName}>{mat.materialName}</Text>
            <Text style={styles.matDetail}>{mat.quantityKg?.toFixed(1)} kg × ₹{mat.pricePerKg?.toFixed(1)}</Text>
          </View>
        ))}

        <View style={styles.divider} />

        {/* Summary */}
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Total Weight</Text>
          <Text style={styles.summaryValue}>{item.totalKg?.toFixed(1)} kg</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Estimated Payout</Text>
          <Text style={[styles.summaryValue, { color: C.primary, fontWeight: '700' }]}>
            ₹{item.estimatedAmount?.toLocaleString('en-IN')}
          </Text>
        </View>

        {/* Track Order button for active orders */}
        {['accepted', 'picked_up', 'weight_verified', 'verified'].includes(item.status) && (
          <TouchableOpacity
            style={styles.trackBtn}
            onPress={() => navigation.navigate('OrderTracking', { order: item })}
          >
            <Ionicons name="navigate-outline" size={16} color="#fff" />
            <Text style={styles.trackBtnText}>Track Order</Text>
          </TouchableOpacity>
        )}

        {/* Weight Verification */}
        {needsVerification && (
          <TouchableOpacity style={styles.acceptWeightBtn} onPress={() => handleAcceptWeight(item)}>
            <Ionicons name="checkmark-circle" size={18} color="#fff" />
            <Text style={styles.acceptWeightText}>Accept Weight & Confirm</Text>
          </TouchableOpacity>
        )}

        {/* Awaiting Payment — seller confirms they received cash/bank payment */}
        {item.status === 'verified' && (
          <>
            <View style={styles.waitingBox}>
              <Ionicons name="information-circle-outline" size={14} color="#1d4ed8" />
              <Text style={[styles.waitingText, { color: '#1e3a8a' }]}>
                Dealer will pay you directly (cash / bank). Tap below once received.
              </Text>
            </View>
            <TouchableOpacity style={styles.paymentReceivedBtn} onPress={() => handleMarkPaymentReceived(item)}>
              <Ionicons name="wallet" size={18} color="#fff" />
              <Text style={styles.acceptWeightText}>Mark Payment Received</Text>
            </TouchableOpacity>
          </>
        )}

        {item.status === 'payment_received' && (
          <View style={styles.waitingBox}>
            <Ionicons name="hourglass-outline" size={14} color="#f59e0b" />
            <Text style={styles.waitingText}>Payment processing...</Text>
          </View>
        )}

        {/* Completed */}
        {item.status === 'completed' && (
          <>
            <View style={styles.completedBox}>
              <Ionicons name="checkmark-circle" size={16} color={C.success} />
              <Text style={styles.completedText}>Order completed · Payment received</Text>
            </View>
            <TouchableOpacity
              style={styles.billBtn}
              onPress={() => navigation.navigate('OrderBill', { order: item })}
            >
              <Ionicons name="receipt-outline" size={16} color={C.primary} />
              <Text style={styles.billBtnText}>View / Share Invoice</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={C.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Orders</Text>
        <NotificationBell navigation={navigation} iconColor={C.textPrimary} iconSize={24} />
      </View>

      <View style={styles.filterRow}>
        <View style={styles.dateBox}>
          <Text style={styles.dateLabel}>From</Text>
          <TouchableOpacity style={styles.dateInput} onPress={() => setShowFromPicker(true)}>
            <Text style={styles.dateText}>{formatShortDate(fromDate)}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.dateBox}>
          <Text style={styles.dateLabel}>To</Text>
          <TouchableOpacity style={styles.dateInput} onPress={() => setShowToPicker(true)}>
            <Text style={styles.dateText}>{formatShortDate(toDate)}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.exportBtn} onPress={exportFilteredOrders}>
          <Ionicons name="download-outline" size={16} color="#fff" />
          <Text style={styles.exportBtnText}>Excel</Text>
        </TouchableOpacity>
      </View>

      {showFromPicker && (
        <DateTimePicker
          value={fromDate}
          mode="date"
          display="default"
          onChange={(event, selectedDate) => {
            setShowFromPicker(false);
            if (selectedDate) setFromDate(selectedDate);
          }}
        />
      )}

      {showToPicker && (
        <DateTimePicker
          value={toDate}
          mode="date"
          display="default"
          onChange={(event, selectedDate) => {
            setShowToPicker(false);
            if (selectedDate) setToDate(selectedDate);
          }}
        />
      )}

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={styles.loadingText}>Loading orders...</Text>
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.centered}>
          <View style={styles.emptyIcon}><Ionicons name="receipt-outline" size={40} color={C.textMuted} /></View>
          <Text style={styles.emptyTitle}>No orders yet</Text>
          <Text style={styles.emptySub}>Your orders will appear here once you start selling.</Text>
          <TouchableOpacity style={styles.startBtn} onPress={() => navigation.navigate('SellScrap')}>
            <Text style={styles.startBtnText}>Start Selling</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          renderItem={renderOrder}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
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
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  dateBox: { flex: 1 },
  dateLabel: { fontSize: 11, color: C.textMuted, marginBottom: 4 },
  dateInput: {
    backgroundColor: C.surfaceAlt,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  dateText: { fontSize: 12, color: C.textPrimary, fontWeight: '600' },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: C.primary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: R.md,
  },
  exportBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  list: { padding: 16, gap: 14, paddingBottom: 40 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 40 },
  loadingText: { color: C.textMuted, fontSize: 15 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.surfaceAlt, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: C.textPrimary },
  emptySub: { fontSize: 14, color: C.textMuted, textAlign: 'center' },
  startBtn: { backgroundColor: C.primary, borderRadius: R.lg, paddingHorizontal: 28, paddingVertical: 12, marginTop: 8 },
  startBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  card: { backgroundColor: C.surface, borderRadius: R.xl, padding: 16, borderWidth: 1, borderColor: C.border, ...S.card },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  agencyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  agencyIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.primaryLight, alignItems: 'center', justifyContent: 'center' },
  agencyInitial: { fontSize: 18, fontWeight: '800', color: C.primary },
  agencyName: { fontSize: 15, fontWeight: '700', color: C.textPrimary },
  infoLine: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  infoLineText: { fontSize: 11, color: C.textMuted, flex: 1 },
  orderDate: { fontSize: 11, color: C.textMuted, marginTop: 3 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: '700' },
  cancelIconBtn: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },

  divider: { height: 1, backgroundColor: C.border, marginVertical: 10 },

  matRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  matDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.primary },
  matName: { flex: 1, fontSize: 13, color: C.textSecondary },
  matDetail: { fontSize: 13, color: C.textMuted },

  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 4 },
  summaryLabel: { fontSize: 14, color: C.textSecondary },
  summaryValue: { fontSize: 14, fontWeight: '600', color: C.textPrimary },

  commissionBox: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.dangerLight, borderRadius: R.sm, padding: 10,
    marginVertical: 4, borderWidth: 1, borderColor: C.dangerBorder,
  },
  commissionText: { flex: 1, fontSize: 12, color: C.danger },
  commissionAmt: { fontSize: 13, fontWeight: '700', color: C.danger },

  netRow: { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 8, marginTop: 4 },
  netLabel: { fontSize: 15, fontWeight: '700', color: C.textPrimary },
  netValue: { fontSize: 16, fontWeight: '800', color: C.success },

  agentBox: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.successLight, borderRadius: R.sm, padding: 8,
    marginTop: 8, borderWidth: 1, borderColor: C.successBorder,
  },
  agentText: { fontSize: 12, color: C.success, fontWeight: '600' },

  completedBox: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: C.successLight, borderRadius: R.md, padding: 10,
    marginTop: 10, borderWidth: 1, borderColor: C.successBorder,
  },
  completedText: { fontSize: 13, color: C.success, fontWeight: '600' },

  trackBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: C.primary, borderRadius: R.md, padding: 12,
    marginTop: 10,
  },
  trackBtnText: { fontSize: 13, color: '#fff', fontWeight: '700' },

  acceptWeightBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: C.success, borderRadius: R.md, padding: 14,
    marginTop: 12,
  },
  paymentReceivedBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#2563eb', borderRadius: R.md, padding: 14,
    marginTop: 8,
  },
  acceptWeightText: { fontSize: 15, color: '#fff', fontWeight: '700' },

  waitingBox: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#fef3c7', borderRadius: R.md, padding: 10,
    marginTop: 10, borderWidth: 1, borderColor: '#fde68a',
  },
  waitingText: { fontSize: 12, color: '#92400e', fontWeight: '600', textAlign: 'center' },

  billBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: C.primaryLight, borderRadius: R.md, padding: 11,
    marginTop: 8, borderWidth: 1, borderColor: C.border,
  },
  billBtnText: { fontSize: 13, color: C.primary, fontWeight: '700' },

  directionsBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#0f766e', borderRadius: R.md, padding: 10, marginTop: 8,
  },
  directionsBtnText: { fontSize: 13, color: '#fff', fontWeight: '700' },
});
