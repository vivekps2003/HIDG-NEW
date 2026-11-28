import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, StatusBar, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../firebase';
import { collection, query, where, getDocs, doc, getDoc, orderBy, limit } from 'firebase/firestore';
import { C, S, R } from '../theme';

const getDistance = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 999;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const STATUS = {
  pending:        { label: 'Pending',    bg: '#FEF3C7', text: '#92400E' },
  pending_pickup: { label: 'Pickup Req', bg: '#EDE9FE', text: '#5B21B6' },
  accepted:       { label: 'Accepted',   bg: '#DBEAFE', text: '#1E40AF' },
  assigned:       { label: 'Assigned',   bg: '#EDE9FE', text: '#5B21B6' },
  in_progress:    { label: 'In Transit', bg: '#CFFAFE', text: '#155E75' },
  picked:         { label: 'Picked Up',  bg: '#D1FAE5', text: '#065F46' },
  completed:      { label: 'Completed',  bg: '#D1FAE5', text: '#065F46' },
  rejected:       { label: 'Rejected',   bg: '#FEE2E2', text: '#991B1B' },
};

export default function SellerHome({ navigation }) {
  const [seller, setSeller] = useState({ name: '', location: '' });
  const [agencies, setAgencies] = useState([]);
  const [bestAgency, setBestAgency] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAll = async () => {
      if (!auth.currentUser) return;
      try {
        const uid = auth.currentUser.uid;
        const userDoc = await getDoc(doc(db, 'users', uid));
        let sellerLat, sellerLon;

        if (userDoc.exists()) {
          const d = userDoc.data();
          sellerLat = d.latitude;
          sellerLon = d.longitude;
          setSeller({
            name: d.name || 'Seller',
            location: d.location || '',
            latitude: d.latitude,
            longitude: d.longitude,
          });
        }

        const agSnap = await getDocs(
          query(
            collection(db, 'users'),
            where('entityType', '==', 'agency'),
            where('isActive', '==', true),
            where('kycStatus', '==', 'approved')
          )
        );
        const ratesSnap = await getDocs(collection(db, 'scrap_rates'));
        const ratesByAgency = {};

        ratesSnap.docs.forEach((d) => {
          const r = d.data();
          if (!ratesByAgency[r.agencyId]) ratesByAgency[r.agencyId] = [];
          ratesByAgency[r.agencyId].push({
            ...r,
            pricePerKg: Number(r.pricePerKg) || 0,
          });
        });

        const list = agSnap.docs
          .map((d) => {
            const rates = (ratesByAgency[d.id] || [])
              .sort((a, b) => (b.pricePerKg || 0) - (a.pricePerKg || 0));

            return {
              id: d.id,
              ...d.data(),
              rates,
              topRate: rates[0]?.pricePerKg || 0,
              topMaterial: rates[0]?.materialName || 'Rate',
              distance: getDistance(sellerLat, sellerLon, d.data().latitude, d.data().longitude),
            };
          })
          .filter((agency) => agency.rates.length > 0)
          .sort((a, b) => (b.topRate || 0) - (a.topRate || 0));

        setAgencies(list);
        setBestAgency(list[0] || null);

        const ordSnap = await getDocs(
          query(collection(db, 'orders'), where('sellerId', '==', uid), orderBy('createdAt', 'desc'), limit(5))
        );
        setRecentOrders(ordSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, []);

  const getPrice = (mat) => {
    const r = bestAgency?.rates?.find((item) => item.materialName?.toLowerCase() === mat.toLowerCase());
    return r ? `₹${Number(r.pricePerKg || 0).toFixed(0)}` : '—';
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={styles.loadingText}>Loading marketplace...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.welcome}>Welcome back</Text>
            <Text style={styles.sellerName}>{seller.name || 'Seller'}</Text>
          </View>
          <TouchableOpacity style={styles.profileBtn} onPress={() => navigation.navigate('Profile')}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{(seller.name || 'S').charAt(0).toUpperCase()}</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View>
              <Text style={styles.kicker}>Scrap marketplace</Text>
              <Text style={styles.heroTitle}>Sell smarter</Text>
            </View>
            <View style={styles.payoutChip}>
              <Text style={styles.payoutLabel}>Best offer</Text>
              <Text style={styles.payoutValue}>{bestAgency ? `₹${Number(bestAgency.topRate || 0).toFixed(1)}/kg` : '—'}</Text>
            </View>
          </View>

          <Text style={styles.heroText}>
            {bestAgency ? `${bestAgency.businessName || 'Top agency'} is offering the highest rate today.` : 'No agency rates available right now.'}
          </Text>

          <View style={styles.heroActions}>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => navigation.navigate('SellScrap')} activeOpacity={0.9}>
              <Ionicons name="arrow-forward-circle-outline" size={18} color="#fff" />
              <Text style={styles.primaryBtnText}>Sell Scrap</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryBtn} onPress={() => navigation.navigate('Orders')} activeOpacity={0.9}>
              <Text style={styles.secondaryBtnText}>Orders</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Market snapshot</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.marketRow}>
            {[
              { name: 'Cardboard', icon: 'cube-outline', color: '#F59E0B' },
              { name: 'Iron', icon: 'hammer-outline', color: '#6B7280' },
              { name: 'Plastic', icon: 'water-outline', color: '#10B981' },
              { name: 'Copper', icon: 'flash-outline', color: '#F97316' },
              { name: 'Aluminium', icon: 'flash-outline', color: '#3B82F6' },
            ].map((m, i) => (
              <View key={i} style={styles.priceCard}>
                <View style={[styles.priceIcon, { backgroundColor: `${m.color}20` }]}>
                  <Ionicons name={m.icon} size={18} color={m.color} />
                </View>
                <Text style={styles.priceMat}>{m.name}</Text>
                <Text style={styles.priceVal}>{getPrice(m.name)}</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Top agency</Text>
            <TouchableOpacity onPress={() => navigation.navigate('SellScrap')}>
              <Text style={styles.viewAll}>View all</Text>
            </TouchableOpacity>
          </View>

          {bestAgency ? (
            <View style={styles.bestAgencyCard}>
              <View style={styles.bestAgencyInfo}>
                <Text style={styles.agencyName}>{bestAgency.businessName || 'Agency'}</Text>
                <Text style={styles.agencyDist}>{bestAgency.location || 'Location not specified'}</Text>
              </View>
              <View style={styles.bestAgencyRateBox}>
                <Text style={styles.bestAgencyRateLabel}>{bestAgency.topMaterial}</Text>
                <Text style={styles.bestAgencyRate}>₹{Number(bestAgency.topRate || 0).toFixed(1)}/kg</Text>
              </View>
            </View>
          ) : (
            <Text style={styles.emptyText}>No agency pricing available yet.</Text>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Verified agencies</Text>
            <TouchableOpacity onPress={() => navigation.navigate('SellScrap')}>
              <Text style={styles.viewAll}>Browse</Text>
            </TouchableOpacity>
          </View>

          {agencies.length === 0 ? (
            <Text style={styles.emptyText}>No active agencies found.</Text>
          ) : (
            agencies.slice(0, 3).map((ag, i) => (
              <TouchableOpacity
                key={i}
                style={styles.agencyCard}
                onPress={() => navigation.navigate('CreateOrder', { agency: ag })}
                activeOpacity={0.8}
              >
                <View style={styles.agencyInfo}>
                  <View style={styles.agencyIconBox}>
                    <Ionicons name="business-outline" size={18} color={C.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.agencyName}>{ag.businessName || 'Agency'}</Text>
                    <Text style={styles.agencyDist}>{ag.location || 'Location not specified'}</Text>
                  </View>
                </View>

                <View style={styles.agencyRateTag}>
                  <Text style={styles.agencyRateTagText}>₹{Number(ag.topRate || 0).toFixed(1)}</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Recent orders</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Orders')}>
              <Text style={styles.viewAll}>View all</Text>
            </TouchableOpacity>
          </View>

          {recentOrders.length === 0 ? (
            <Text style={styles.emptyText}>No orders yet. Start selling to generate your first pickup.</Text>
          ) : (
            recentOrders.map((order) => {
              const st = STATUS[order.status] || STATUS.pending;
              return (
                <View key={order.id} style={styles.orderCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.orderMat}>{order.materials?.[0]?.materialName || 'Multiple materials'}</Text>
                    <Text style={styles.orderKg}>{order.totalKg?.toFixed(1)} kg • {order.agencyName}</Text>
                  </View>

                  <View style={styles.orderMeta}>
                    <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                      <Text style={[styles.statusText, { color: st.text }]}>{st.label}</Text>
                    </View>
                    <Text style={styles.orderAmt}>₹{order.estimatedAmount?.toLocaleString('en-IN')}</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: C.textMuted, fontSize: 15 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  welcome: { fontSize: 12, color: C.textMuted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 },
  sellerName: { fontSize: 26, fontWeight: '800', color: C.textPrimary, marginTop: 4 },
  profileBtn: {},
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.primary,
  },
  avatarText: { fontSize: 18, fontWeight: '800', color: C.primary },

  heroCard: {
    backgroundColor: C.surface,
    borderRadius: R.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: C.border,
    ...S.cardMd,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  kicker: { fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1 },
  heroTitle: { fontSize: 24, fontWeight: '800', color: C.textPrimary, marginTop: 6 },
  payoutChip: {
    backgroundColor: C.primaryLight,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 110,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.primary + '40',
  },
  payoutLabel: { fontSize: 10, color: C.textMuted, textTransform: 'uppercase' },
  payoutValue: { fontSize: 16, fontWeight: '800', color: C.primary, marginTop: 2 },
  heroText: { fontSize: 14, color: C.textSecondary, marginTop: 14, lineHeight: 20 },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.primary,
    borderRadius: R.lg,
    paddingVertical: 12,
    ...S.btn,
  },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  secondaryBtn: {
    minWidth: 96,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.surfaceAlt,
    borderRadius: R.lg,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  secondaryBtnText: { color: C.textPrimary, fontSize: 14, fontWeight: '700' },

  section: { marginTop: 24 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: C.textPrimary },
  viewAll: { fontSize: 12, color: C.primary, fontWeight: '700' },
  emptyText: { color: C.textMuted, fontSize: 14, fontStyle: 'italic', marginTop: 8 },

  marketRow: { paddingRight: 8 },
  priceCard: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: 12,
    marginRight: 10,
    width: 98,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
  },
  priceIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  priceMat: { fontSize: 11, fontWeight: '600', color: C.textSecondary, marginBottom: 6 },
  priceVal: { fontSize: 18, fontWeight: '800', color: C.textPrimary },

  bestAgencyCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  bestAgencyInfo: { flex: 1 },
  agencyName: { fontSize: 15, fontWeight: '700', color: C.textPrimary },
  agencyDist: { fontSize: 12, color: C.textMuted, marginTop: 4 },
  bestAgencyRateBox: {
    alignItems: 'flex-end',
    backgroundColor: C.primaryLight,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: C.primary + '40',
  },
  bestAgencyRateLabel: { fontSize: 10, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  bestAgencyRate: { fontSize: 16, fontWeight: '800', color: C.primary, marginTop: 2 },

  agencyCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  agencyInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  agencyIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: C.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  agencyRateTag: {
    backgroundColor: C.successLight,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: C.successBorder,
  },
  agencyRateTagText: { fontSize: 12, fontWeight: '700', color: C.success },

  orderCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  orderMat: { fontSize: 14, fontWeight: '700', color: C.textPrimary },
  orderKg: { fontSize: 12, color: C.textMuted, marginTop: 4 },
  orderMeta: { alignItems: 'flex-end', gap: 6 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 10, fontWeight: '700' },
  orderAmt: { fontSize: 14, fontWeight: '700', color: C.primary },
});
