import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  StatusBar, ActivityIndicator, Alert, RefreshControl, Animated, Linking, Platform,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { auth, db } from '../firebase';
import {
  collection, query, where, orderBy, onSnapshot,
  doc, updateDoc, serverTimestamp, getDoc,
} from 'firebase/firestore';
import { A, AS, AR } from '../agencyTheme';
import { sendNotification, NotificationTemplates } from '../notificationHelper';
import { chargePlatformFee, isWalletEnabled } from '../walletHelper';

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

const STATUS_CONFIG = {
  pending:          { label: 'Awaiting Review',   color: A.primary,   bg: A.primaryLight, border: A.border,        icon: 'time-outline' },
  accepted:         { label: 'Accepted',          color: A.success,   bg: A.successLight, border: A.successBorder, icon: 'checkmark-circle-outline' },
  picked_up:        { label: 'Picked Up',         color: A.info,      bg: A.infoLight,    border: A.infoBorder,    icon: 'cube-outline' },
  weight_verified:  { label: 'Weight Verified',   color: '#8b5cf6',   bg: '#f3e8ff',      border: '#e9d5ff',       icon: 'scale-outline' },
  verified:         { label: 'Seller Verified',   color: '#10b981',   bg: '#d1fae5',      border: '#6ee7b7',       icon: 'checkmark-done-outline' },
  payment_received: { label: 'Payment Received',  color: '#06b6d4',   bg: '#cffafe',      border: '#a5f3fc',       icon: 'wallet-outline' },
  completed:        { label: 'Completed',         color: '#10b981',   bg: '#d1fae5',      border: '#6ee7b7',       icon: 'ribbon-outline' },
  rejected:         { label: 'Rejected',          color: A.danger,    bg: A.dangerLight,  border: A.dangerBorder,  icon: 'close-circle-outline' },
};

const FILTER_TABS = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Active', value: 'active' },
  { label: 'Awaiting Payment', value: 'awaiting_payment' },
  { label: 'Completed', value: 'completed' },
  { label: 'Rejected', value: 'rejected' },
];

function OrderCard({ order, onAccept, onReject, onMarkPickedUp, onVerifyWeight, onProcessPayment, actionLoading, navigation, sellerProfile }) {
  const st = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending;
  const isPending = order.status === 'pending';
  const isAccepted = order.status === 'accepted';
  const isPickedUp = order.status === 'picked_up';
  const isWeightVerified = order.status === 'weight_verified';
  const isVerified = order.status === 'verified';
  const isPaymentReceived = order.status === 'payment_received';
  const isCompleted = order.status === 'completed';
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, []);

  const timeStr = order.createdAt?.toDate?.()?.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  }) ?? 'Just now';

  return (
    <Animated.View style={[styles.card, { opacity: fadeAnim }]}>
      {/* Header */}
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.orderLabel}>Order Request</Text>
          <Text style={styles.orderId}>#{order.id.slice(-6).toUpperCase()}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: st.bg, borderColor: st.border }]}>
          <Ionicons name={st.icon} size={12} color={st.color} />
          <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
        </View>
      </View>

      {/* Seller info */}
      <View style={styles.sellerCard}>
        <View style={styles.sellerAvatar}>
          <Text style={styles.sellerAvatarText}>{(order.sellerName || 'B')[0].toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.sellerName}>{order.sellerName || 'Business'}</Text>
          {sellerProfile?.businessName && sellerProfile.businessName !== order.sellerName && (
            <View style={styles.infoLine}>
              <Ionicons name="business-outline" size={11} color={A.textMuted} />
              <Text style={styles.infoLineText}>{sellerProfile.businessName}</Text>
            </View>
          )}
          {sellerProfile?.location && (
            <View style={styles.infoLine}>
              <Ionicons name="location-outline" size={11} color={A.textMuted} />
              <Text style={styles.infoLineText}>{sellerProfile.location}</Text>
            </View>
          )}
          {sellerProfile?.address && (
            <View style={styles.infoLine}>
              <Ionicons name="map-outline" size={11} color={A.textMuted} />
              <Text style={styles.infoLineText}>{sellerProfile.address}</Text>
            </View>
          )}
          {sellerProfile?.phone && (
            <View style={styles.infoLine}>
              <Ionicons name="call-outline" size={11} color={A.textMuted} />
              <Text style={styles.infoLineText}>{sellerProfile.phone}</Text>
            </View>
          )}
          {sellerProfile?.gstNumber && (
            <View style={styles.infoLine}>
              <Ionicons name="document-text-outline" size={11} color={A.textMuted} />
              <Text style={styles.infoLineText}>GST: {sellerProfile.gstNumber}</Text>
            </View>
          )}
          <View style={styles.infoLine}>
            <Ionicons name="calendar-outline" size={11} color={A.textMuted} />
            <Text style={styles.infoLineText}>{timeStr}</Text>
          </View>
        </View>
      </View>

      {/* Directions to seller */}
      <TouchableOpacity
        style={styles.directionsBtn}
        onPress={() => openMaps(
          order.sellerLatitude, order.sellerLongitude,
          sellerProfile?.address || sellerProfile?.location || order.sellerName
        )}
      >
        <Ionicons name="navigate" size={15} color="#fff" />
        <Text style={styles.directionsBtnText}>Get Directions to Seller</Text>
      </TouchableOpacity>

      <View style={styles.divider} />

      {/* Materials */}
      {(order.materials || []).map((mat, i) => (
        <View key={i} style={styles.matRow}>
          <View style={styles.matDot} />
          <Text style={styles.matName}>{mat.materialName}</Text>
          <Text style={styles.matQty}>{mat.quantityKg} kg</Text>
          <Text style={styles.matAmt}>₹{mat.subtotal?.toFixed(0)}</Text>
        </View>
      ))}

      <View style={styles.divider} />

      {/* Totals */}
      <View style={styles.totalsRow}>
        <View style={styles.totalItem}>
          <Text style={styles.totalLabel}>Total Weight</Text>
          <Text style={styles.totalValue}>{order.totalKg} kg</Text>
        </View>
        <View style={styles.totalDivider} />
        <View style={styles.totalItem}>
          <Text style={styles.totalLabel}>Est. Payout</Text>
          <Text style={[styles.totalValue, { color: A.primaryDark }]}>₹{order.estimatedAmount}</Text>
        </View>
      </View>

      {/* Seller Location */}
      {order.sellerLatitude && (
        <View style={styles.locationChip}>
          <Ionicons name="location-outline" size={13} color={A.success} />
          <Text style={styles.locationText}>
            {order.sellerLatitude.toFixed(4)}, {order.sellerLongitude.toFixed(4)}
          </Text>
        </View>
      )}

      {/* ACTIONS based on status */}
      {isPending && (
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.rejectBtn} onPress={() => onReject(order.id)} disabled={actionLoading === order.id}>
            {actionLoading === order.id
              ? <ActivityIndicator size="small" color={A.danger} />
              : <><Ionicons name="close" size={16} color={A.danger} /><Text style={styles.rejectBtnText}>Reject</Text></>
            }
          </TouchableOpacity>
          <TouchableOpacity style={styles.acceptBtn} onPress={() => onAccept(order.id)} disabled={actionLoading === order.id}>
            {actionLoading === order.id
              ? <ActivityIndicator size="small" color="#fff" />
              : <><Ionicons name="checkmark" size={16} color="#fff" /><Text style={styles.acceptBtnText}>Accept</Text></>
            }
          </TouchableOpacity>
        </View>
      )}

      {isAccepted && (
        <TouchableOpacity style={styles.pickupBtn} onPress={() => onMarkPickedUp(order.id)} disabled={actionLoading === order.id}>
          {actionLoading === order.id
            ? <ActivityIndicator size="small" color="#fff" />
            : <><Ionicons name="cube-outline" size={16} color="#fff" /><Text style={styles.trackBtnText}>Mark as Picked Up</Text></>
          }
        </TouchableOpacity>
      )}

      {isPickedUp && (
        <TouchableOpacity style={styles.verifyWeightBtn} onPress={() => onVerifyWeight(order)}>
          <Ionicons name="scale-outline" size={16} color="#fff" />
          <Text style={styles.trackBtnText}>Verify Weight</Text>
        </TouchableOpacity>
      )}

      {isWeightVerified && (
        <View style={styles.waitingBanner}>
          <Ionicons name="hourglass-outline" size={16} color="#f59e0b" />
          <Text style={styles.waitingText}>Waiting for seller to verify weight</Text>
        </View>
      )}

      {isVerified && (
        <TouchableOpacity style={styles.paymentBtn} onPress={() => onProcessPayment(order)}>
          <Ionicons name="wallet-outline" size={16} color="#fff" />
          <Text style={styles.trackBtnText}>Process Payment</Text>
        </TouchableOpacity>
      )}

      {isPaymentReceived && (
        <View style={styles.waitingBanner}>
          <Ionicons name="hourglass-outline" size={16} color="#06b6d4" />
          <Text style={styles.waitingText}>Payment processing...</Text>
        </View>
      )}

      {isCompleted && (
        <>
          <View style={styles.completedBanner}>
            <Ionicons name="checkmark-circle" size={16} color="#10b981" />
            <Text style={styles.completedText}>Order completed successfully!</Text>
          </View>
          <TouchableOpacity
            style={styles.billBtn}
            onPress={() => navigation.navigate('OrderBill', { order })}
          >
            <Ionicons name="receipt-outline" size={16} color={A.primary} />
            <Text style={styles.billBtnText}>View / Share Invoice</Text>
          </TouchableOpacity>
        </>
      )}
    </Animated.View>
  );
}

const formatShortDate = (date) =>
  new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

const getInitialRange = () => {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - 30);
  return { from, to };
};

export default function AgencyOrders({ navigation }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');
  const [actionLoading, setActionLoading] = useState(null);
  const [partyProfiles, setPartyProfiles] = useState({});
  const [fromDate, setFromDate] = useState(getInitialRange().from);
  const [toDate, setToDate] = useState(getInitialRange().to);
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);

  useEffect(() => {
    const agencyId = auth.currentUser?.uid;
    if (!agencyId) { setLoading(false); return; }
    const q = query(collection(db, 'orders'), where('agencyId', '==', agencyId), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, async snap => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setOrders(data);
      setLoading(false);
      setRefreshing(false);
      // Fetch seller profiles not yet cached
      const ids = [...new Set(data.map(o => o.sellerId).filter(Boolean))];
      const missing = ids.filter(id => !partyProfiles[id]);
      if (missing.length > 0) {
        const fetched = {};
        await Promise.all(missing.map(async id => {
          const s = await getDoc(doc(db, 'users', id));
          if (s.exists()) fetched[id] = s.data();
        }));
        setPartyProfiles(prev => ({ ...prev, ...fetched }));
      }
    }, err => {
      Alert.alert('Error', err.message);
      setLoading(false);
      setRefreshing(false);
    });
    return () => unsub();
  }, []);

  const handleAccept = useCallback(async (orderId) => {
    const walletOn = await isWalletEnabled();
    const msg = walletOn
      ? 'Confirm you want to accept this order?\n\nA platform fee will be deducted from your wallet.'
      : 'Confirm you want to accept this order?';
    Alert.alert('Accept Order', msg, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Accept',
        onPress: async () => {
          setActionLoading(orderId);
          try {
            const order = orders.find(o => o.id === orderId);

            const feeResult = await chargePlatformFee(auth.currentUser.uid, orderId);
            if (!feeResult.success) {
              Alert.alert('Cannot Accept', feeResult.error || 'Platform fee could not be charged.');
              setActionLoading(null);
              return;
            }

            await updateDoc(doc(db, 'orders', orderId), {
              status: 'accepted',
              acceptedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              platformFeeCharged: feeResult.fee,
            });
            if (order?.sellerId) {
              const notif = NotificationTemplates.orderAccepted(order.agencyName || 'Agency');
              await sendNotification(order.sellerId, notif.type, notif.message, orderId);
            }
            const successMsg = feeResult.skipped
              ? 'Order accepted successfully.'
              : `₹${feeResult.fee} platform fee deducted from your wallet.`;
            Alert.alert('Order Accepted', successMsg);
          } catch (e) {
            Alert.alert('Error', e.code === 'permission-denied' ? 'Permission denied.' : 'Could not accept. Try again.');
          } finally { setActionLoading(null); }
        },
      },
    ]);
  }, [orders]);

  const handleReject = useCallback(async (orderId) => {
    Alert.alert('Reject Order', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject', style: 'destructive',
        onPress: async () => {
          setActionLoading(orderId);
          try {
            const order = orders.find(o => o.id === orderId);
            await updateDoc(doc(db, 'orders', orderId), { status: 'rejected', rejectedAt: serverTimestamp(), updatedAt: serverTimestamp() });
            if (order?.sellerId) {
              const notif = NotificationTemplates.orderRejected(order.agencyName || 'Agency');
              await sendNotification(order.sellerId, notif.type, notif.message, orderId);
            }
          } catch (e) {
            Alert.alert('Error', e.code === 'permission-denied' ? 'Permission denied.' : 'Could not reject. Try again.');
          } finally { setActionLoading(null); }
        },
      },
    ]);
  }, [orders]);

  const handleMarkPickedUp = useCallback(async (orderId) => {
    Alert.alert('Confirm Pickup', 'Mark this order as picked up by your team?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Yes, Picked Up',
        onPress: async () => {
          setActionLoading(orderId);
          try {
            const order = orders.find(o => o.id === orderId);
            await updateDoc(doc(db, 'orders', orderId), { status: 'picked_up', pickedUpAt: serverTimestamp(), updatedAt: serverTimestamp() });
            if (order?.sellerId) {
              await sendNotification(order.sellerId, 'order_update', 'Your scrap has been picked up by the dealer.', orderId);
            }
          } catch (e) {
            Alert.alert('Error', 'Could not update. Try again.');
          } finally { setActionLoading(null); }
        },
      },
    ]);
  }, [orders]);

  const handleVerifyWeight = useCallback((order) => {
    navigation.navigate('WeightVerificationScreen', { order });
  }, [navigation]);

  const handleProcessPayment = useCallback((order) => {
    navigation.navigate('PaymentScreen', { order });
  }, [navigation]);

  const filteredOrders = orders.filter(o => {
    const createdAt = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt || Date.now());
    const from = new Date(fromDate); from.setHours(0, 0, 0, 0);
    const to = new Date(toDate); to.setHours(23, 59, 59, 999);
    if (createdAt < from || createdAt > to) return false;
    if (activeFilter === 'all') return true;
    if (activeFilter === 'pending') return o.status === 'pending';
    if (activeFilter === 'active') return ['accepted', 'picked_up', 'weight_verified'].includes(o.status);
    if (activeFilter === 'awaiting_payment') return ['verified', 'payment_received'].includes(o.status);
    if (activeFilter === 'completed') return o.status === 'completed';
    if (activeFilter === 'rejected') return o.status === 'rejected';
    return true;
  });

  const exportPurchases = async () => {
    if (!filteredOrders.length) {
      Alert.alert('No data', 'No orders in the selected date range.');
      return;
    }
    const header = ['Date', 'Seller', 'Material', 'Qty (kg)', 'Rate / kg', 'Amount', 'Status'];
    const rows = filteredOrders.flatMap(order => {
      const dateStr = order.createdAt?.toDate
        ? order.createdAt.toDate().toISOString().split('T')[0]
        : new Date(order.createdAt || Date.now()).toISOString().split('T')[0];
      const materials = order.materials || [];
      if (!materials.length)
        return [[dateStr, order.sellerName || '', '', '', '', order.estimatedAmount || 0, order.status || '']];
      return materials.map(mat => [
        dateStr,
        order.sellerName || '',
        mat.materialName || '',
        Number(mat.quantityKg || 0),
        Number(mat.pricePerKg || 0),
        Number(mat.subtotal || 0),
        order.status || '',
      ]);
    });
    const csv = [header, ...rows]
      .map(row => row.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const fileName = `purchase-report-${new Date().toISOString().slice(0, 10)}.csv`;
    const fileUri = `${FileSystem.documentDirectory}${fileName}`;
    try {
      await FileSystem.writeAsStringAsync(fileUri, csv);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, { mimeType: 'text/csv', dialogTitle: 'Download purchase report', UTI: 'public.comma-separated-values-text' });
      } else {
        Alert.alert('Saved', `File saved to: ${fileUri}`);
      }
    } catch (e) {
      Alert.alert('Export failed', 'Unable to generate the report.');
    }
  };

  const pendingCount = orders.filter(o => o.status === 'pending').length;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={A.bg} />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Incoming Orders</Text>
          <Text style={styles.headerSub}>
            {pendingCount > 0 ? `${pendingCount} awaiting review` : 'All orders reviewed'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TouchableOpacity 
            style={styles.notificationBtn}
            onPress={() => navigation.navigate('NotificationsScreen')}
          >
            <Ionicons name="notifications" size={22} color={A.textPrimary} />
          </TouchableOpacity>
          {pendingCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{pendingCount}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Date filter + Export row */}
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
        <TouchableOpacity style={styles.exportBtn} onPress={exportPurchases}>
          <Ionicons name="download-outline" size={16} color="#fff" />
          <Text style={styles.exportBtnText}>Excel</Text>
        </TouchableOpacity>
      </View>

      {showFromPicker && (
        <DateTimePicker value={fromDate} mode="date" display="default"
          onChange={(e, d) => { setShowFromPicker(false); if (d) setFromDate(d); }} />
      )}
      {showToPicker && (
        <DateTimePicker value={toDate} mode="date" display="default"
          onChange={(e, d) => { setShowToPicker(false); if (d) setToDate(d); }} />
      )}

      {/* Status Filter Dropdown */}
      <View style={styles.filterContainer}>
        <Ionicons name="funnel-outline" size={18} color={A.textSecondary} style={styles.filterIcon} />
        <Picker
          selectedValue={activeFilter}
          onValueChange={(value) => setActiveFilter(value)}
          style={styles.picker}
          dropdownIconColor={A.textSecondary}
        >
          {FILTER_TABS.map(tab => {
            let count = 0;
            if (tab.value === 'pending') count = orders.filter(o => o.status === 'pending').length;
            if (tab.value === 'active') count = orders.filter(o => ['accepted', 'picked_up', 'weight_verified'].includes(o.status)).length;
            if (tab.value === 'awaiting_payment') count = orders.filter(o => ['verified', 'payment_received'].includes(o.status)).length;
            if (tab.value === 'completed') count = orders.filter(o => o.status === 'completed').length;
            if (tab.value === 'rejected') count = orders.filter(o => o.status === 'rejected').length;
            return (
              <Picker.Item
                key={tab.value}
                label={count > 0 ? `${tab.label} (${count})` : tab.label}
                value={tab.value}
              />
            );
          })}
        </Picker>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={A.primary} />
          <Text style={styles.loadingText}>Loading orders...</Text>
        </View>
      ) : filteredOrders.length === 0 ? (
        <View style={styles.centered}>
          <View style={styles.emptyIcon}><Ionicons name="file-tray-outline" size={36} color={A.textMuted} /></View>
          <Text style={styles.emptyTitle}>No {FILTER_TABS.find(t => t.value === activeFilter)?.label} Orders</Text>
          <Text style={styles.emptySub}>New order requests will appear here.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => setRefreshing(true)} tintColor={A.primary} colors={[A.primary]} />}
        >
          {filteredOrders.map(order => (
            <OrderCard
              key={order.id}
              order={order}
              onAccept={handleAccept}
              onReject={handleReject}
              onMarkPickedUp={handleMarkPickedUp}
              onVerifyWeight={handleVerifyWeight}
              onProcessPayment={handleProcessPayment}
              actionLoading={actionLoading}
              navigation={navigation}
              sellerProfile={partyProfiles[order.sellerId]}
            />
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: A.bg },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12,
    backgroundColor: A.surface, borderBottomWidth: 1, borderBottomColor: A.border,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: A.textPrimary },
  headerSub: { fontSize: 13, color: A.textMuted, marginTop: 2 },
  badge: {
    backgroundColor: A.primary, borderRadius: 20, minWidth: 32, height: 32,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10,
  },
  badgeText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  notificationBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: A.surfaceAlt, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: A.border,
  },

  filterRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: A.surface, borderBottomWidth: 1, borderBottomColor: A.border,
  },
  dateBox: { flex: 1 },
  dateLabel: { fontSize: 11, color: A.textMuted, marginBottom: 4 },
  dateInput: {
    backgroundColor: A.surfaceAlt, borderRadius: AR.md,
    borderWidth: 1, borderColor: A.border, paddingHorizontal: 10, paddingVertical: 8,
  },
  dateText: { fontSize: 12, color: A.textPrimary, fontWeight: '600' },
  exportBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: A.primary, paddingHorizontal: 12, paddingVertical: 10, borderRadius: AR.md,
  },
  exportBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  filterContainer: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: A.surface, borderBottomWidth: 1, borderBottomColor: A.border,
    paddingHorizontal: 16, paddingVertical: 4,
  },
  filterIcon: { marginRight: 8 },
  picker: {
    flex: 1, height: 50, color: A.textPrimary,
  },

  list: { padding: 16, gap: 14, paddingBottom: 40 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: A.textMuted, fontSize: 15 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: A.primaryLight, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: A.textPrimary },
  emptySub: { fontSize: 14, color: A.textMuted, textAlign: 'center' },

  card: {
    backgroundColor: A.surface, borderRadius: AR.xl, padding: 16,
    borderWidth: 1, borderColor: A.border, ...AS.card,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  orderLabel: { fontSize: 11, color: A.textMuted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  orderId: { fontSize: 20, fontWeight: '800', color: A.textPrimary, marginTop: 2 },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1,
  },
  statusText: { fontSize: 11, fontWeight: '700' },

  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 10 },
  metaText: { color: A.textMuted, fontSize: 12 },
  metaSep: { color: A.textMuted, fontSize: 12 },

  sellerCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: A.surfaceAlt, borderRadius: AR.md, padding: 10,
    marginBottom: 10, borderWidth: 1, borderColor: A.border,
  },
  sellerAvatar: {
    width: 38, height: 38, borderRadius: 10, backgroundColor: A.primaryLight,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  sellerAvatarText: { fontSize: 17, fontWeight: '800', color: A.primary },
  sellerName: { fontSize: 14, fontWeight: '700', color: A.textPrimary, marginBottom: 2 },
  infoLine: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  infoLineText: { fontSize: 11, color: A.textMuted, flex: 1 },
  pickupBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginTop: 12, paddingVertical: 12, borderRadius: AR.md,
    backgroundColor: A.info, ...AS.btn,
  },
  divider: { height: 1, backgroundColor: A.border, marginVertical: 10 },

  matRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 7 },
  matDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: A.primary },
  matName: { flex: 1, fontSize: 13, color: A.textSecondary },
  matQty: { fontSize: 13, color: A.textMuted, width: 50, textAlign: 'right' },
  matAmt: { fontSize: 13, fontWeight: '600', color: A.primaryDark, width: 55, textAlign: 'right' },

  totalsRow: { flexDirection: 'row', alignItems: 'center' },
  totalItem: { flex: 1, alignItems: 'center' },
  totalLabel: { fontSize: 12, color: A.textMuted, marginBottom: 4 },
  totalValue: { fontSize: 17, fontWeight: '700', color: A.textPrimary },
  totalDivider: { width: 1, height: 32, backgroundColor: A.border },

  belowMinBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: A.primaryLight, borderRadius: AR.sm, padding: 10,
    marginTop: 10, borderWidth: 1, borderColor: A.border,
  },
  belowMinText: { color: A.primaryDark, fontSize: 12, flex: 1 },

  locationChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: A.successLight, borderRadius: AR.sm, padding: 8,
    marginTop: 8, borderWidth: 1, borderColor: A.successBorder,
  },
  locationText: { color: A.success, fontSize: 11, flex: 1 },

  agentRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: A.successLight, borderRadius: AR.sm, padding: 8,
    marginTop: 8, borderWidth: 1, borderColor: A.successBorder,
  },
  agentText: { color: A.success, fontSize: 12, flex: 1, fontWeight: '600' },

  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  rejectBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 12, borderRadius: AR.md,
    borderWidth: 1.5, borderColor: A.dangerBorder, backgroundColor: A.dangerLight,
  },
  rejectBtnText: { color: A.danger, fontSize: 14, fontWeight: '700' },
  acceptBtn: {
    flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 12, borderRadius: AR.md,
    backgroundColor: A.success, ...AS.btn,
  },
  acceptBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  trackBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginTop: 12, paddingVertical: 12, borderRadius: AR.md,
    backgroundColor: A.primary, ...AS.btn,
  },
  verifyWeightBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginTop: 12, paddingVertical: 12, borderRadius: AR.md,
    backgroundColor: '#8b5cf6', ...AS.btn,
  },
  paymentBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginTop: 12, paddingVertical: 12, borderRadius: AR.md,
    backgroundColor: '#10b981', ...AS.btn,
  },
  trackBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  waitingBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#fef3c7', borderRadius: AR.md, padding: 12,
    marginTop: 12, borderWidth: 1, borderColor: '#fde68a',
  },
  waitingText: { fontSize: 13, color: '#92400e', fontWeight: '600', flex: 1, textAlign: 'center' },

  completedBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#d1fae5', borderRadius: AR.md, padding: 12,
    marginTop: 12, borderWidth: 1, borderColor: '#6ee7b7',
  },
  completedText: { fontSize: 13, color: '#065f46', fontWeight: '700' },

  billBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: A.primaryLight, borderRadius: AR.md, padding: 11,
    marginTop: 8, borderWidth: 1, borderColor: A.border,
  },
  billBtnText: { fontSize: 13, color: A.primary, fontWeight: '700' },

  directionsBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#0f766e', borderRadius: AR.md, padding: 10, marginTop: 8,
  },
  directionsBtnText: { fontSize: 13, color: '#fff', fontWeight: '700' },
});
