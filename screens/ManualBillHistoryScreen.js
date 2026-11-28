import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  StatusBar, ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { auth, db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { A, AS, AR } from '../agencyTheme';

const APP_TAGLINE = 'Scrap Smart • Recycle Better';

function generateHTML(bill) {
  const rows = (bill.materials || []).map((m, i) => `
    <tr style="background:${i % 2 === 0 ? '#f8fafc' : '#fff'}">
      <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0">${m.materialName}</td>
      <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:center">${Number(m.quantityKg).toFixed(2)} kg</td>
      <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right">₹${Number(m.pricePerKg).toFixed(2)}</td>
      <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600">₹${Number(m.subtotal).toFixed(2)}</td>
    </tr>`).join('');

  const dateStr = bill.createdAt?.toDate
    ? bill.createdAt.toDate().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'N/A';
  const timeStr = bill.createdAt?.toDate
    ? bill.createdAt.toDate().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    : '';

  return `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Helvetica Neue',Arial,sans-serif;background:#f1f5f9;padding:20px;color:#0f172a}
.page{background:#fff;max-width:700px;margin:0 auto;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.10)}
.hdr{background:linear-gradient(135deg,#1e3a8a 0%,#2563eb 100%);padding:32px 36px;color:#fff}
.hdr-top{display:flex;justify-content:space-between;align-items:flex-start}
.brand{font-size:36px;font-weight:900;letter-spacing:-1px}.brand span{color:#93c5fd}
.tagline{font-size:12px;color:#bfdbfe;margin-top:4px}
.bill-lbl{text-align:right}.bill-lbl h2{font-size:22px;font-weight:800}
.bill-lbl p{font-size:12px;color:#bfdbfe;margin-top:4px}
hr{border:none;border-top:1px solid rgba(255,255,255,.2);margin:20px 0}
.meta{display:flex;justify-content:space-between;font-size:12px;color:#bfdbfe}.meta strong{color:#fff}
.body{padding:28px 36px}
.badge{display:flex;align-items:center;justify-content:center;background:#fef3c7;border-radius:8px;padding:10px;margin-bottom:20px;border:1px solid #fde68a;font-size:12px;color:#92400e;font-weight:600}
.parties{display:flex;gap:20px;margin-bottom:28px}
.pc{flex:1;background:#f8fafc;border-radius:12px;padding:16px;border:1px solid #e2e8f0}
.pl{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#64748b;margin-bottom:8px}
.pn{font-size:16px;font-weight:800;color:#0f172a;margin-bottom:4px}
.pd{font-size:12px;color:#64748b;margin-top:2px}
.st{font-size:13px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:.5px;margin-bottom:12px}
table{width:100%;border-collapse:collapse;margin-bottom:24px;border-radius:10px;overflow:hidden;border:1px solid #e2e8f0}
thead tr{background:#1e3a8a;color:#fff}
thead th{padding:12px 14px;text-align:left;font-size:12px;font-weight:700;text-transform:uppercase}
thead th:not(:first-child){text-align:center}thead th:last-child{text-align:right}
.totals{background:#f8fafc;border-radius:12px;padding:16px 20px;border:1px solid #e2e8f0;margin-bottom:24px}
.tr{display:flex;justify-content:space-between;padding:6px 0;font-size:14px;color:#475569}
.tr.div{border-top:1px solid #e2e8f0;margin-top:8px;padding-top:12px}
.tr.fin{font-size:18px;font-weight:900;color:#16a34a}
.footer{background:#f8fafc;border-top:1px solid #e2e8f0;padding:20px 36px;text-align:center}
.footer p{font-size:11px;color:#94a3b8;margin-top:4px}.footer strong{color:#475569}
</style></head><body>
<div class="page">
  <div class="hdr">
    <div class="hdr-top">
      <div><div class="brand">Hid<span>G</span></div><div class="tagline">${APP_TAGLINE}</div></div>
      <div class="bill-lbl"><h2>PURCHASE BILL</h2><p>Bill No: <strong>${bill.billNo}</strong></p></div>
    </div>
    <hr/>
    <div class="meta">
      <div>Date: <strong>${dateStr}</strong> &nbsp;|&nbsp; Time: <strong>${timeStr}</strong></div>
      <div>Type: <strong>MANUAL ENTRY</strong></div>
    </div>
  </div>
  <div class="body">
    <div class="badge">📝 Manually Created Purchase Bill — HidG</div>
    <div class="parties">
      <div class="pc">
        <div class="pl">📦 Seller (From)</div>
        <div class="pn">${bill.sellerName}</div>
        ${bill.sellerPhone ? `<div class="pd">📞 ${bill.sellerPhone}</div>` : ''}
        ${bill.sellerGST ? `<div class="pd">GST: ${bill.sellerGST}</div>` : ''}
      </div>
      <div class="pc">
        <div class="pl">🏭 Dealer (To)</div>
        <div class="pn">${bill.agencyName || 'Agency'}</div>
      </div>
    </div>
    <div class="st">Materials Purchased</div>
    <table>
      <thead><tr>
        <th>Material</th><th style="text-align:center">Qty (kg)</th>
        <th style="text-align:right">Rate/kg</th><th style="text-align:right">Amount</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="totals">
      <div class="tr"><span>Total Weight</span><span><strong>${Number(bill.totalKg).toFixed(2)} kg</strong></span></div>
      <div class="tr"><span>Gross Amount</span><span>₹${Number(bill.estimatedAmount).toFixed(2)}</span></div>
      ${bill.adminCommission > 0 ? `<div class="tr"><span>Platform Fee (₹0.25/kg)</span><span>₹${Number(bill.adminCommission).toFixed(2)}</span></div>` : ''}
      <div class="tr div fin"><span>Net Payable to Seller</span><span>₹${Number(bill.sellerNetAmount).toFixed(2)}</span></div>
    </div>
  </div>
  <div class="footer">
    <strong>HidG — B2B Scrap Collection Platform</strong>
    <p>Manually created purchase bill. Bill ID: ${bill.billNo}</p>
  </div>
</div>
</body></html>`;
}

export default function ManualBillHistoryScreen({ navigation }) {
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sharingId, setSharingId] = useState(null);

  const fetchBills = useCallback(async () => {
    try {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const snap = await getDocs(
        query(collection(db, 'bills'), where('agencyId', '==', uid))
      );
      const sorted = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setBills(sorted);
    } catch (e) {
      Alert.alert('Error', 'Could not load bills.');
    }
  }, []);

  useEffect(() => {
    fetchBills().finally(() => setLoading(false));
  }, [fetchBills]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchBills();
    setRefreshing(false);
  }, [fetchBills]);

  const handleShare = async (bill) => {
    setSharingId(bill.id);
    try {
      const { base64 } = await Print.printToFileAsync({ html: generateHTML(bill), base64: true });
      const path = `${FileSystem.cacheDirectory}${bill.billNo}.pdf`;
      await FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 });
      await Sharing.shareAsync(path, { mimeType: 'application/pdf', dialogTitle: `Bill ${bill.billNo}`, UTI: 'com.adobe.pdf' });
    } catch (e) {
      console.error('handleShare error:', e);
      Alert.alert('Error', e?.message || 'Could not generate bill.');
    } finally {
      setSharingId(null);
    }
  };

  const formatDate = (ts) => {
    if (!ts?.toDate) return 'N/A';
    return ts.toDate().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  if (loading) return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={A.bg} />
      <View style={styles.centered}><ActivityIndicator size="large" color={A.primary} /></View>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={A.bg} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={A.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Bill History</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={A.primary} colors={[A.primary]} />}
        showsVerticalScrollIndicator={false}
      >
        {bills.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="receipt-outline" size={52} color={A.textMuted} />
            <Text style={styles.emptyTitle}>No bills yet</Text>
            <Text style={styles.emptySub}>Bills you create will appear here</Text>
            <TouchableOpacity style={styles.createBtn} onPress={() => navigation.navigate('ManualBillScreen')}>
              <Ionicons name="add" size={16} color="#fff" />
              <Text style={styles.createBtnText}>Create Bill</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={styles.countText}>{bills.length} bill{bills.length !== 1 ? 's' : ''} found</Text>
            {bills.map((bill) => (
              <View key={bill.id} style={styles.billCard}>
                <View style={styles.billTop}>
                  <View style={styles.billLeft}>
                    <Text style={styles.billNo}>{bill.billNo}</Text>
                    <Text style={styles.billDate}>{formatDate(bill.createdAt)}</Text>
                  </View>
                  <View style={styles.netBox}>
                    <Text style={styles.netLabel}>Net Payable</Text>
                    <Text style={styles.netValue}>₹{Number(bill.sellerNetAmount).toLocaleString('en-IN')}</Text>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.billMeta}>
                  <View style={styles.metaItem}>
                    <Ionicons name="person-outline" size={13} color={A.textMuted} />
                    <Text style={styles.metaText}>{bill.sellerName}</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons name="scale-outline" size={13} color={A.textMuted} />
                    <Text style={styles.metaText}>{Number(bill.totalKg).toFixed(1)} kg</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons name="cube-outline" size={13} color={A.textMuted} />
                    <Text style={styles.metaText}>{bill.materials?.length || 0} material{bill.materials?.length !== 1 ? 's' : ''}</Text>
                  </View>
                </View>

                {bill.materials?.length > 0 && (
                  <View style={styles.matChips}>
                    {bill.materials.map((m, i) => (
                      <View key={i} style={styles.matChip}>
                        <Text style={styles.matChipText}>{m.materialName}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.shareBtn, sharingId === bill.id && { opacity: 0.6 }]}
                  onPress={() => handleShare(bill)}
                  disabled={sharingId === bill.id}
                >
                  {sharingId === bill.id
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <><Ionicons name="share-social-outline" size={16} color="#fff" /><Text style={styles.shareBtnText}>Share PDF</Text></>}
                </TouchableOpacity>
              </View>
            ))}
          </>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: A.bg },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: A.surface, borderBottomWidth: 1, borderBottomColor: A.border,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: A.textPrimary },
  content: { padding: 16, gap: 12 },

  countText: { fontSize: 12, color: A.textMuted, fontWeight: '600', marginBottom: 2 },

  billCard: {
    backgroundColor: A.surface, borderRadius: AR.xl, padding: 16,
    borderWidth: 1, borderColor: A.border, ...AS.card,
  },
  billTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  billLeft: {},
  billNo: { fontSize: 14, fontWeight: '800', color: A.primary },
  billDate: { fontSize: 12, color: A.textMuted, marginTop: 3 },
  netBox: { alignItems: 'flex-end' },
  netLabel: { fontSize: 10, color: A.textMuted, fontWeight: '600', textTransform: 'uppercase' },
  netValue: { fontSize: 20, fontWeight: '900', color: A.success },

  divider: { height: 1, backgroundColor: A.border, marginBottom: 12 },

  billMeta: { flexDirection: 'row', gap: 14, marginBottom: 10, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: A.textSecondary, fontWeight: '500' },

  matChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  matChip: {
    backgroundColor: A.primaryLight, borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1, borderColor: A.border,
  },
  matChipText: { fontSize: 11, color: A.primaryDark, fontWeight: '600' },

  shareBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 11, borderRadius: AR.lg,
    backgroundColor: A.primary, ...AS.btn,
  },
  shareBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },

  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60, gap: 10 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: A.textPrimary },
  emptySub: { fontSize: 13, color: A.textMuted },
  createBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: A.primary, borderRadius: AR.lg,
    paddingHorizontal: 20, paddingVertical: 12, marginTop: 8, ...AS.btn,
  },
  createBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
