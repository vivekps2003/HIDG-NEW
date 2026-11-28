import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, StatusBar, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { db } from '../firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { C, S, R } from '../theme';
import { isWalletEnabled } from '../walletHelper';

const APP_NAME = 'HidG';
const APP_TAGLINE = 'Scrap Smart • Recycle Better';

export default function OrderBill({ route, navigation }) {
  const { order } = route.params;
  const [sellerInfo, setSellerInfo] = useState(null);
  const [agencyInfo, setAgencyInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [billSaved, setBillSaved] = useState(false);
  const [walletOn, setWalletOn] = useState(false);

  const billNo = `HIDG-${order.id.slice(-8).toUpperCase()}`;
  const billDate = order.completedAt?.toDate?.() || order.updatedAt?.toDate?.() || new Date();
  const dateStr = billDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = billDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  useEffect(() => {
    fetchParties();
    isWalletEnabled().then(setWalletOn);
  }, []);

  const fetchParties = async () => {
    try {
      const [sellerSnap, agencySnap] = await Promise.all([
        getDoc(doc(db, 'users', order.sellerId)),
        getDoc(doc(db, 'users', order.agencyId)),
      ]);
      if (sellerSnap.exists()) setSellerInfo(sellerSnap.data());
      if (agencySnap.exists()) setAgencyInfo(agencySnap.data());

      // Auto-save bill to Firestore on first view
      await saveBillRecord();
    } catch (e) {
      console.error('fetchParties error:', e);
    } finally {
      setLoading(false);
    }
  };

  const saveBillRecord = async () => {
    try {
      const billRef = doc(db, 'bills', order.id);
      await setDoc(billRef, {
        orderId: order.id,
        billNo,
        sellerId: order.sellerId,
        sellerName: order.sellerName,
        agencyId: order.agencyId,
        agencyName: order.agencyName,
        materials: order.materials,
        totalKg: order.totalKg,
        estimatedAmount: order.estimatedAmount,
        sellerNetAmount: order.sellerNetAmount || order.estimatedAmount,
        adminCommission: order.adminCommission || 0,
        status: order.status,
        billDate: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setBillSaved(true);
    } catch (e) {
      console.error('saveBillRecord error:', e);
    }
  };

  const generateHTML = () => {
    const materialsRows = (order.materials || []).map((m, i) => `
      <tr style="background:${i % 2 === 0 ? '#f8fafc' : '#ffffff'}">
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0">${m.materialName}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:center">${m.quantityKg} kg</td>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right">₹${m.pricePerKg?.toFixed(2) || '—'}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600">₹${m.subtotal?.toFixed(2) || '—'}</td>
      </tr>
    `).join('');

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: 'Helvetica Neue', Arial, sans-serif; background:#f1f5f9; padding:20px; color:#0f172a; }
    .page { background:#fff; max-width:700px; margin:0 auto; border-radius:16px; overflow:hidden; box-shadow:0 4px 24px rgba(0,0,0,0.10); }
    .header { background:linear-gradient(135deg,#1e3a8a 0%,#2563eb 100%); padding:32px 36px; color:#fff; }
    .header-top { display:flex; justify-content:space-between; align-items:flex-start; }
    .brand { font-size:36px; font-weight:900; letter-spacing:-1px; }
    .brand span { color:#93c5fd; }
    .tagline { font-size:12px; color:#bfdbfe; margin-top:4px; }
    .bill-label { text-align:right; }
    .bill-label h2 { font-size:22px; font-weight:800; color:#fff; }
    .bill-label p { font-size:12px; color:#bfdbfe; margin-top:4px; }
    .header-divider { border:none; border-top:1px solid rgba(255,255,255,0.2); margin:20px 0; }
    .header-meta { display:flex; justify-content:space-between; font-size:12px; color:#bfdbfe; }
    .header-meta strong { color:#fff; }
    .body { padding:28px 36px; }
    .parties { display:flex; gap:20px; margin-bottom:28px; }
    .party-card { flex:1; background:#f8fafc; border-radius:12px; padding:16px; border:1px solid #e2e8f0; }
    .party-label { font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:1px; color:#64748b; margin-bottom:8px; }
    .party-name { font-size:16px; font-weight:800; color:#0f172a; margin-bottom:4px; }
    .party-detail { font-size:12px; color:#64748b; margin-top:2px; }
    .section-title { font-size:13px; font-weight:700; color:#475569; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:12px; }
    table { width:100%; border-collapse:collapse; margin-bottom:24px; border-radius:10px; overflow:hidden; border:1px solid #e2e8f0; }
    thead tr { background:#1e3a8a; color:#fff; }
    thead th { padding:12px 14px; text-align:left; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.5px; }
    thead th:not(:first-child) { text-align:center; }
    thead th:last-child { text-align:right; }
    .totals { background:#f8fafc; border-radius:12px; padding:16px 20px; border:1px solid #e2e8f0; margin-bottom:24px; }
    .total-row { display:flex; justify-content:space-between; padding:6px 0; font-size:14px; color:#475569; }
    .total-row.divider { border-top:1px solid #e2e8f0; margin-top:8px; padding-top:12px; }
    .total-row.final { font-size:18px; font-weight:900; color:#16a34a; }
    .status-badge { display:inline-block; background:#d1fae5; color:#065f46; border-radius:20px; padding:4px 14px; font-size:12px; font-weight:700; border:1px solid #6ee7b7; }
    .footer { background:#f8fafc; border-top:1px solid #e2e8f0; padding:20px 36px; text-align:center; }
    .footer p { font-size:11px; color:#94a3b8; margin-top:4px; }
    .footer strong { color:#475569; }
    .verified-badge { display:flex; align-items:center; justify-content:center; gap:6px; background:#eff6ff; border-radius:8px; padding:10px; margin-bottom:20px; border:1px solid #bfdbfe; }
    .verified-badge span { font-size:12px; color:#1d4ed8; font-weight:600; }
  </style>
</head>
<body>
<div class="page">
  <div class="header">
    <div class="header-top">
      <div>
        <div class="brand">Hid<span>G</span></div>
        <div class="tagline">${APP_TAGLINE}</div>
      </div>
      <div class="bill-label">
        <h2>TAX INVOICE</h2>
        <p>Bill No: <strong style="color:#fff">${billNo}</strong></p>
      </div>
    </div>
    <hr class="header-divider"/>
    <div class="header-meta">
      <div>Date: <strong>${dateStr}</strong> &nbsp;|&nbsp; Time: <strong>${timeStr}</strong></div>
      <div>Status: <strong>${order.status?.toUpperCase()}</strong></div>
    </div>
  </div>

  <div class="body">
    <div class="verified-badge">
      <span>✓ Verified B2B Scrap Transaction — Powered by ${APP_NAME}</span>
    </div>

    <div class="parties">
      <div class="party-card">
        <div class="party-label">📦 Seller (From)</div>
        <div class="party-name">${order.sellerName || 'Business'}</div>
        <div class="party-detail">${sellerInfo?.businessName || ''}</div>
        <div class="party-detail">${sellerInfo?.address || sellerInfo?.location || ''}</div>
        <div class="party-detail">${sellerInfo?.phone || ''}</div>
        ${sellerInfo?.gstNumber ? `<div class="party-detail">GST: ${sellerInfo.gstNumber}</div>` : ''}
      </div>
      <div class="party-card">
        <div class="party-label">🏭 Dealer (To)</div>
        <div class="party-name">${order.agencyName || 'Agency'}</div>
        <div class="party-detail">${agencyInfo?.address || agencyInfo?.location || ''}</div>
        <div class="party-detail">${agencyInfo?.phone || ''}</div>
        ${agencyInfo?.gstNumber ? `<div class="party-detail">GST: ${agencyInfo.gstNumber}</div>` : ''}
      </div>
    </div>

    <div class="section-title">Materials Collected</div>
    <table>
      <thead>
        <tr>
          <th>Material</th>
          <th style="text-align:center">Qty (kg)</th>
          <th style="text-align:right">Rate/kg</th>
          <th style="text-align:right">Amount</th>
        </tr>
      </thead>
      <tbody>${materialsRows}</tbody>
    </table>

    <div class="totals">
      <div class="total-row">
        <span>Total Weight</span>
        <span><strong>${order.totalKg} kg</strong></span>
      </div>
      <div class="total-row">
        <span>Gross Amount</span>
        <span>₹${order.estimatedAmount?.toLocaleString('en-IN')}</span>
      </div>
      ${walletOn && order.adminCommission > 0 ? `
      <div class="total-row">
        <span>Platform Fee</span>
        <span>₹${order.adminCommission}</span>
      </div>` : ''}
      <div class="total-row divider final">
        <span>Net Payable to Seller</span>
        <span>₹${(order.sellerNetAmount || order.estimatedAmount)?.toLocaleString('en-IN')}</span>
      </div>
    </div>

    <div style="text-align:center">
      <span class="status-badge">✓ Payment Completed</span>
    </div>
  </div>

  <div class="footer">
    <strong>${APP_NAME} — B2B Scrap Collection Platform</strong>
    <p>This is a computer-generated invoice. No signature required.</p>
    <p>For disputes contact: support@hidg.in &nbsp;|&nbsp; Bill ID: ${billNo}</p>
  </div>
</div>
</body>
</html>`;
  };

  const handleShare = async () => {
    setSharing(true);
    try {
      const { base64 } = await Print.printToFileAsync({ html: generateHTML(), base64: true });
      const path = `${FileSystem.cacheDirectory}${billNo}.pdf`;
      await FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 });
      await Sharing.shareAsync(path, { mimeType: 'application/pdf', dialogTitle: `Bill ${billNo}`, UTI: 'com.adobe.pdf' });
    } catch (e) {
      Alert.alert('Error', 'Could not generate bill. Try again.');
      console.error(e);
    } finally {
      setSharing(false);
    }
  };

  const handlePrint = async () => {
    try {
      await Print.printAsync({ html: generateHTML() });
    } catch (e) {
      Alert.alert('Error', 'Could not open print dialog.');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={styles.loadingText}>Generating bill...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const netAmount = order.sellerNetAmount || order.estimatedAmount;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={C.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Invoice</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.iconBtn} onPress={handlePrint}>
            <Ionicons name="print-outline" size={22} color={C.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.iconBtn, styles.shareBtn]} onPress={handleShare} disabled={sharing}>
            {sharing
              ? <ActivityIndicator size="small" color="#fff" />
              : <Ionicons name="share-outline" size={22} color="#fff" />
            }
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Bill saved badge */}
        {billSaved && (
          <View style={styles.savedBadge}>
            <Ionicons name="checkmark-circle" size={14} color="#16a34a" />
            <Text style={styles.savedText}>Bill saved to your records permanently</Text>
          </View>
        )}

        {/* Brand Header */}
        <View style={styles.billHeader}>
          <View>
            <Text style={styles.brandName}>Hid<Text style={styles.brandG}>G</Text></Text>
            <Text style={styles.brandTagline}>{APP_TAGLINE}</Text>
          </View>
          <View style={styles.invoiceLabel}>
            <Text style={styles.invoiceTitle}>TAX INVOICE</Text>
            <Text style={styles.billNo}>{billNo}</Text>
            <Text style={styles.billDate}>{dateStr} · {timeStr}</Text>
          </View>
        </View>

        {/* Verified strip */}
        <View style={styles.verifiedStrip}>
          <Ionicons name="shield-checkmark" size={14} color={C.primary} />
          <Text style={styles.verifiedText}>Verified B2B Scrap Transaction</Text>
        </View>

        {/* Parties */}
        <View style={styles.partiesRow}>
          <View style={styles.partyCard}>
            <Text style={styles.partyLabel}>📦 SELLER</Text>
            <Text style={styles.partyName}>{order.sellerName || 'Business'}</Text>
            {sellerInfo?.businessName ? <Text style={styles.partyDetail}>{sellerInfo.businessName}</Text> : null}
            {sellerInfo?.location ? <Text style={styles.partyDetail}>{sellerInfo.location}</Text> : null}
            {sellerInfo?.phone ? <Text style={styles.partyDetail}>{sellerInfo.phone}</Text> : null}
            {sellerInfo?.gstNumber ? <Text style={styles.partyDetail}>GST: {sellerInfo.gstNumber}</Text> : null}
          </View>
          <View style={styles.partyDivider} />
          <View style={styles.partyCard}>
            <Text style={styles.partyLabel}>🏭 DEALER</Text>
            <Text style={styles.partyName}>{order.agencyName || 'Agency'}</Text>
            {agencyInfo?.location ? <Text style={styles.partyDetail}>{agencyInfo.location}</Text> : null}
            {agencyInfo?.phone ? <Text style={styles.partyDetail}>{agencyInfo.phone}</Text> : null}
            {agencyInfo?.gstNumber ? <Text style={styles.partyDetail}>GST: {agencyInfo.gstNumber}</Text> : null}
          </View>
        </View>

        {/* Materials Table */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Materials Collected</Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHead, { flex: 2 }]}>Material</Text>
            <Text style={[styles.tableHead, { width: 60, textAlign: 'center' }]}>Qty</Text>
            <Text style={[styles.tableHead, { width: 65, textAlign: 'right' }]}>Rate</Text>
            <Text style={[styles.tableHead, { width: 70, textAlign: 'right' }]}>Amount</Text>
          </View>
          {(order.materials || []).map((m, i) => (
            <View key={i} style={[styles.tableRow, i % 2 === 0 && styles.tableRowAlt]}>
              <Text style={[styles.tableCell, { flex: 2 }]}>{m.materialName}</Text>
              <Text style={[styles.tableCell, { width: 60, textAlign: 'center' }]}>{m.quantityKg} kg</Text>
              <Text style={[styles.tableCell, { width: 65, textAlign: 'right' }]}>₹{m.pricePerKg?.toFixed(1)}</Text>
              <Text style={[styles.tableCell, styles.tableCellBold, { width: 70, textAlign: 'right' }]}>₹{m.subtotal?.toFixed(0)}</Text>
            </View>
          ))}
        </View>

        {/* Totals */}
        <View style={styles.totalsCard}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Weight</Text>
            <Text style={styles.totalValue}>{order.totalKg} kg</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Gross Amount</Text>
            <Text style={styles.totalValue}>₹{order.estimatedAmount?.toLocaleString('en-IN')}</Text>
          </View>
          {walletOn && order.adminCommission > 0 && (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Platform Fee</Text>
              <Text style={styles.totalValue}>₹{order.adminCommission}</Text>
            </View>
          )}
          <View style={styles.totalDivider} />
          <View style={styles.totalRow}>
            <Text style={styles.netLabel}>Net Payable to Seller</Text>
            <Text style={styles.netValue}>₹{netAmount?.toLocaleString('en-IN')}</Text>
          </View>
        </View>

        {/* Status */}
        <View style={styles.completedBadge}>
          <Ionicons name="checkmark-circle" size={18} color="#16a34a" />
          <Text style={styles.completedText}>Payment Completed</Text>
        </View>

        {/* Footer note */}
        <View style={styles.footerNote}>
          <Text style={styles.footerText}>This is a computer-generated invoice. No signature required.</Text>
          <Text style={styles.footerText}>Bill ID: {billNo} · {APP_NAME} B2B Scrap Platform</Text>
        </View>

        {/* Share Button */}
        <TouchableOpacity style={styles.shareFullBtn} onPress={handleShare} disabled={sharing}>
          {sharing
            ? <ActivityIndicator color="#fff" />
            : <>
                <Ionicons name="share-social-outline" size={20} color="#fff" />
                <Text style={styles.shareFullBtnText}>Share / Download PDF</Text>
              </>
          }
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: C.textMuted, fontSize: 15 },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: C.textPrimary },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: C.primaryLight, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: C.border,
  },
  shareBtn: { backgroundColor: C.primary, borderColor: C.primary },

  scroll: { padding: 16, gap: 14 },

  savedBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#f0fdf4', borderRadius: R.md, padding: 10,
    borderWidth: 1, borderColor: '#bbf7d0',
  },
  savedText: { fontSize: 12, color: '#16a34a', fontWeight: '600' },

  billHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    backgroundColor: '#1e3a8a', borderRadius: R.xl, padding: 20,
  },
  brandName: { fontSize: 32, fontWeight: '900', color: '#fff', letterSpacing: -1 },
  brandG: { color: '#93c5fd' },
  brandTagline: { fontSize: 11, color: '#bfdbfe', marginTop: 2 },
  invoiceLabel: { alignItems: 'flex-end' },
  invoiceTitle: { fontSize: 16, fontWeight: '800', color: '#fff' },
  billNo: { fontSize: 13, color: '#93c5fd', marginTop: 4, fontWeight: '700' },
  billDate: { fontSize: 11, color: '#bfdbfe', marginTop: 2 },

  verifiedStrip: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: C.primaryLight, borderRadius: R.md, padding: 10,
    borderWidth: 1, borderColor: '#bfdbfe',
  },
  verifiedText: { fontSize: 12, color: C.primary, fontWeight: '700' },

  partiesRow: {
    flexDirection: 'row', backgroundColor: C.surface,
    borderRadius: R.xl, borderWidth: 1, borderColor: C.border, overflow: 'hidden',
  },
  partyCard: { flex: 1, padding: 14 },
  partyDivider: { width: 1, backgroundColor: C.border },
  partyLabel: { fontSize: 10, fontWeight: '700', color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 },
  partyName: { fontSize: 14, fontWeight: '800', color: C.textPrimary, marginBottom: 3 },
  partyDetail: { fontSize: 11, color: C.textSecondary, marginTop: 2 },

  card: { backgroundColor: C.surface, borderRadius: R.xl, padding: 16, borderWidth: 1, borderColor: C.border },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: C.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 },

  tableHeader: {
    flexDirection: 'row', backgroundColor: '#1e3a8a',
    borderRadius: R.sm, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 4,
  },
  tableHead: { fontSize: 11, fontWeight: '700', color: '#fff', textTransform: 'uppercase', letterSpacing: 0.3 },
  tableRow: { flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 12, borderRadius: R.sm },
  tableRowAlt: { backgroundColor: C.surfaceAlt },
  tableCell: { fontSize: 13, color: C.textSecondary },
  tableCellBold: { fontWeight: '700', color: C.textPrimary },

  totalsCard: {
    backgroundColor: C.surface, borderRadius: R.xl, padding: 16,
    borderWidth: 1, borderColor: C.border,
  },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7 },
  totalLabel: { fontSize: 14, color: C.textSecondary },
  totalValue: { fontSize: 14, fontWeight: '600', color: C.textPrimary },
  totalDivider: { height: 1, backgroundColor: C.border, marginVertical: 8 },
  netLabel: { fontSize: 16, fontWeight: '800', color: C.textPrimary },
  netValue: { fontSize: 20, fontWeight: '900', color: '#16a34a' },

  completedBadge: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#d1fae5', borderRadius: R.lg, padding: 12,
    borderWidth: 1, borderColor: '#6ee7b7',
  },
  completedText: { fontSize: 14, fontWeight: '700', color: '#065f46' },

  footerNote: { alignItems: 'center', gap: 4 },
  footerText: { fontSize: 11, color: C.textMuted, textAlign: 'center' },

  shareFullBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, backgroundColor: C.primary, borderRadius: R.lg, paddingVertical: 16,
    ...S.btn,
  },
  shareFullBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
