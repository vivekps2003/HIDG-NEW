import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  StatusBar, Alert, ActivityIndicator, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { auth, db } from '../firebase';
import { collection, addDoc, serverTimestamp, getDoc, doc } from 'firebase/firestore';
import { A, AS, AR } from '../agencyTheme';
import { isWalletEnabled } from '../walletHelper';

const APP_NAME = 'HidG';
const APP_TAGLINE = 'Scrap Smart • Recycle Better';
const EMPTY_MAT = () => ({ materialName: '', quantityKg: '', pricePerKg: '' });

export default function ManualBillScreen({ navigation }) {
  const [sellerName, setSellerName] = useState('');
  const [sellerPhone, setSellerPhone] = useState('');
  const [sellerGST, setSellerGST] = useState('');
  const [materials, setMaterials] = useState([EMPTY_MAT()]);
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [walletOn, setWalletOn] = useState(false);
  const [agencyInfo, setAgencyInfo] = useState(null);

  const billId = `MAN-${Date.now().toString(36).toUpperCase()}`;
  const dateStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  useEffect(() => {
    isWalletEnabled().then(setWalletOn);
    const uid = auth.currentUser?.uid;
    if (uid) getDoc(doc(db, 'users', uid)).then(s => { if (s.exists()) setAgencyInfo(s.data()); });
  }, []);

  const updateMaterial = (i, field, value) => {
    const updated = [...materials];
    updated[i] = { ...updated[i], [field]: value };
    setMaterials(updated);
  };

  const calcTotals = () => {
    const mats = materials.map(m => {
      const kg = parseFloat(m.quantityKg) || 0;
      const rate = parseFloat(m.pricePerKg) || 0;
      return { ...m, quantityKg: kg, pricePerKg: rate, subtotal: kg * rate };
    });
    const totalKg = mats.reduce((s, m) => s + m.quantityKg, 0);
    const grossAmount = mats.reduce((s, m) => s + m.subtotal, 0);
    const adminCommission = walletOn ? +(totalKg * 0.25).toFixed(2) : 0;
    const sellerNetAmount = +(grossAmount - adminCommission).toFixed(2);
    return { mats, totalKg, grossAmount, adminCommission, sellerNetAmount };
  };

  const validate = () => {
    if (!sellerName.trim()) { Alert.alert('Missing', 'Enter seller name.'); return false; }
    for (const m of materials) {
      if (!m.materialName.trim()) { Alert.alert('Missing', 'Enter material name for all rows.'); return false; }
      if (!(parseFloat(m.quantityKg) > 0)) { Alert.alert('Invalid', 'Enter valid weight for all materials.'); return false; }
      if (!(parseFloat(m.pricePerKg) > 0)) { Alert.alert('Invalid', 'Enter valid rate for all materials.'); return false; }
    }
    return true;
  };

  const generateHTML = () => {
    const { mats, totalKg, grossAmount, adminCommission, sellerNetAmount } = calcTotals();
    const rows = mats.map((m, i) => `
      <tr style="background:${i % 2 === 0 ? '#f8fafc' : '#fff'}">
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0">${m.materialName}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:center">${m.quantityKg.toFixed(2)} kg</td>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right">₹${m.pricePerKg.toFixed(2)}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600">₹${m.subtotal.toFixed(2)}</td>
      </tr>`).join('');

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
      <div class="bill-lbl"><h2>PURCHASE BILL</h2><p>Bill No: <strong>${billId}</strong></p></div>
    </div>
    <hr/>
    <div class="meta">
      <div>Date: <strong>${dateStr}</strong> &nbsp;|&nbsp; Time: <strong>${timeStr}</strong></div>
      <div>Type: <strong>MANUAL ENTRY</strong></div>
    </div>
  </div>
  <div class="body">
    <div class="badge">📝 Manually Created Purchase Bill — ${APP_NAME}</div>
    <div class="parties">
      <div class="pc">
        <div class="pl">📦 Seller (From)</div>
        <div class="pn">${sellerName}</div>
        ${sellerPhone ? `<div class="pd">📞 ${sellerPhone}</div>` : ''}
        ${sellerGST ? `<div class="pd">GST: ${sellerGST}</div>` : ''}
      </div>
      <div class="pc">
        <div class="pl">🏭 Dealer (To)</div>
        <div class="pn">${agencyInfo?.displayName || agencyInfo?.businessName || 'Agency'}</div>
        ${agencyInfo?.phone ? `<div class="pd">📞 ${agencyInfo.phone}</div>` : ''}
        ${agencyInfo?.gstNumber ? `<div class="pd">GST: ${agencyInfo.gstNumber}</div>` : ''}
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
      <div class="tr"><span>Total Weight</span><span><strong>${totalKg.toFixed(2)} kg</strong></span></div>
      <div class="tr"><span>Gross Amount</span><span>₹${grossAmount.toFixed(2)}</span></div>
      ${walletOn && adminCommission > 0 ? `<div class="tr"><span>Platform Fee (₹0.25/kg)</span><span>₹${adminCommission.toFixed(2)}</span></div>` : ''}
      <div class="tr div fin"><span>Net Payable to Seller</span><span>₹${sellerNetAmount.toFixed(2)}</span></div>
    </div>
  </div>
  <div class="footer">
    <strong>${APP_NAME} — B2B Scrap Collection Platform</strong>
    <p>Manually created purchase bill. Bill ID: ${billId}</p>
  </div>
</div>
</body></html>`;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const { mats, totalKg, grossAmount, adminCommission, sellerNetAmount } = calcTotals();
      await addDoc(collection(db, 'bills'), {
        billNo: billId,
        type: 'manual',
        agencyId: auth.currentUser.uid,
        agencyName: agencyInfo?.displayName || agencyInfo?.businessName || '',
        sellerName: sellerName.trim(),
        sellerPhone: sellerPhone.trim(),
        sellerGST: sellerGST.trim(),
        materials: mats,
        totalKg,
        estimatedAmount: grossAmount,
        adminCommission,
        sellerNetAmount,
        status: 'completed',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      Alert.alert('Saved ✓', 'Bill saved to your records.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      Alert.alert('Error', 'Could not save bill. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleShare = async () => {
    if (!validate()) return;
    setSharing(true);
    try {
      const { base64 } = await Print.printToFileAsync({ html: generateHTML(), base64: true });
      const path = `${FileSystem.cacheDirectory}${billId}.pdf`;
      await FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 });
      await Sharing.shareAsync(path, { mimeType: 'application/pdf', dialogTitle: `Bill ${billId}`, UTI: 'com.adobe.pdf' });
    } catch (e) {
      console.error('handleShare error:', e);
      Alert.alert('Error', e?.message || 'Could not generate bill.');
    } finally {
      setSharing(false);
    }
  };

  const { totalKg, grossAmount, adminCommission, sellerNetAmount } = calcTotals();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={A.bg} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={A.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Manual Purchase Bill</Text>
        <TouchableOpacity style={styles.shareIconBtn} onPress={handleShare} disabled={sharing}>
          {sharing
            ? <ActivityIndicator size="small" color="#fff" />
            : <Ionicons name="share-outline" size={20} color="#fff" />}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        {/* Bill ID strip */}
        <View style={styles.billIdStrip}>
          <Ionicons name="document-text-outline" size={14} color={A.primary} />
          <Text style={styles.billIdText}>Bill ID: {billId}</Text>
          <Text style={styles.billIdDate}>{dateStr}</Text>
        </View>

        {/* Seller Details */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Seller Details</Text>

          <Text style={styles.inputLabel}>Seller Name *</Text>
          <TextInput
            style={styles.input}
            value={sellerName}
            onChangeText={setSellerName}
            placeholder="Enter seller / business name"
            placeholderTextColor={A.textMuted}
          />

          <Text style={styles.inputLabel}>Phone <Text style={styles.optional}>optional</Text></Text>
          <TextInput
            style={styles.input}
            value={sellerPhone}
            onChangeText={setSellerPhone}
            placeholder="e.g. 9876543210"
            placeholderTextColor={A.textMuted}
            keyboardType="phone-pad"
          />

          <Text style={styles.inputLabel}>GST Number <Text style={styles.optional}>optional</Text></Text>
          <TextInput
            style={[styles.input, { marginBottom: 0 }]}
            value={sellerGST}
            onChangeText={setSellerGST}
            placeholder="e.g. 29ABCDE1234F1Z5"
            placeholderTextColor={A.textMuted}
            autoCapitalize="characters"
          />
        </View>

        {/* Materials */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Materials</Text>
            <TouchableOpacity style={styles.addBtn} onPress={() => setMaterials([...materials, EMPTY_MAT()])}>
              <Ionicons name="add" size={16} color={A.primary} />
              <Text style={styles.addBtnText}>Add Row</Text>
            </TouchableOpacity>
          </View>

          {materials.map((mat, i) => (
            <View key={i} style={styles.matCard}>
              <View style={styles.matCardHeader}>
                <Text style={styles.matIndex}>Material #{i + 1}</Text>
                {materials.length > 1 && (
                  <TouchableOpacity onPress={() => setMaterials(materials.filter((_, idx) => idx !== i))}>
                    <Ionicons name="trash-outline" size={16} color={A.danger} />
                  </TouchableOpacity>
                )}
              </View>

              <Text style={styles.inputLabel}>Name *</Text>
              <TextInput
                style={styles.input}
                value={mat.materialName}
                onChangeText={v => updateMaterial(i, 'materialName', v)}
                placeholder="e.g. Iron, Copper, Paper"
                placeholderTextColor={A.textMuted}
              />

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Weight *</Text>
                  <View style={styles.inputRow}>
                    <TextInput
                      style={styles.inputInline}
                      value={mat.quantityKg}
                      onChangeText={v => updateMaterial(i, 'quantityKg', v)}
                      placeholder="0.0"
                      placeholderTextColor={A.textMuted}
                      keyboardType="decimal-pad"
                    />
                    <Text style={styles.unitSuffix}>kg</Text>
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Rate *</Text>
                  <View style={styles.inputRow}>
                    <Text style={styles.unitPrefix}>₹</Text>
                    <TextInput
                      style={styles.inputInline}
                      value={mat.pricePerKg}
                      onChangeText={v => updateMaterial(i, 'pricePerKg', v)}
                      placeholder="0.00"
                      placeholderTextColor={A.textMuted}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>
              </View>

              {parseFloat(mat.quantityKg) > 0 && parseFloat(mat.pricePerKg) > 0 && (
                <View style={styles.subtotalRow}>
                  <Text style={styles.subtotalLabel}>Subtotal</Text>
                  <Text style={styles.subtotalValue}>
                    ₹{(parseFloat(mat.quantityKg) * parseFloat(mat.pricePerKg)).toFixed(2)}
                  </Text>
                </View>
              )}
            </View>
          ))}
        </View>

        {/* Live Summary */}
        {totalKg > 0 && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Bill Summary</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total Weight</Text>
              <Text style={styles.summaryValue}>{totalKg.toFixed(2)} kg</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Gross Amount</Text>
              <Text style={[styles.summaryValue, { color: A.primaryDark }]}>₹{grossAmount.toFixed(2)}</Text>
            </View>
            {walletOn && adminCommission > 0 && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Platform Fee (₹0.25/kg)</Text>
                <Text style={[styles.summaryValue, { color: A.danger }]}>−₹{adminCommission.toFixed(2)}</Text>
              </View>
            )}
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.netLabel}>Net Payable to Seller</Text>
              <Text style={styles.netValue}>₹{sellerNetAmount.toFixed(2)}</Text>
            </View>
          </View>
        )}

        {/* Actions */}
        <View style={styles.actionRow}>
          <TouchableOpacity style={[styles.saveBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving}>
            {saving
              ? <ActivityIndicator color={A.primary} />
              : <><Ionicons name="save-outline" size={18} color={A.primary} /><Text style={styles.saveBtnText}>Save Bill</Text></>}
          </TouchableOpacity>
          <TouchableOpacity style={[styles.pdfBtn, sharing && { opacity: 0.6 }]} onPress={handleShare} disabled={sharing}>
            {sharing
              ? <ActivityIndicator color="#fff" />
              : <><Ionicons name="share-social-outline" size={18} color="#fff" /><Text style={styles.pdfBtnText}>Share PDF</Text></>}
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: A.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: A.surface, borderBottomWidth: 1, borderBottomColor: A.border,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: A.textPrimary },
  shareIconBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: A.primary, alignItems: 'center', justifyContent: 'center',
  },
  content: { padding: 16, gap: 14 },

  billIdStrip: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: A.primaryLight, borderRadius: AR.md, padding: 10,
    borderWidth: 1, borderColor: A.border,
  },
  billIdText: { flex: 1, fontSize: 13, fontWeight: '700', color: A.primaryDark },
  billIdDate: { fontSize: 12, color: A.textMuted },

  card: {
    backgroundColor: A.surface, borderRadius: AR.xl, padding: 16,
    borderWidth: 1, borderColor: A.border, ...AS.card,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: A.textPrimary, marginBottom: 12 },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: A.primaryLight, borderRadius: AR.sm,
    paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: A.primary,
  },
  addBtnText: { fontSize: 12, fontWeight: '700', color: A.primary },

  inputLabel: { fontSize: 11, fontWeight: '600', color: A.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  optional: { fontSize: 10, color: A.textMuted, fontWeight: '400', textTransform: 'none' },
  input: {
    backgroundColor: A.surfaceAlt, borderRadius: AR.md, padding: 12,
    fontSize: 14, fontWeight: '600', color: A.textPrimary,
    borderWidth: 1, borderColor: A.border, marginBottom: 12,
  },

  matCard: {
    backgroundColor: A.surfaceAlt, borderRadius: AR.lg, padding: 14,
    marginBottom: 12, borderWidth: 1, borderColor: A.border,
  },
  matCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  matIndex: { fontSize: 13, fontWeight: '800', color: A.primary },
  twoCol: { flexDirection: 'row', gap: 10 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: A.surfaceAlt, borderRadius: AR.md,
    borderWidth: 1, borderColor: A.border, overflow: 'hidden', marginBottom: 12,
  },
  inputInline: { flex: 1, padding: 11, fontSize: 14, fontWeight: '600', color: A.textPrimary },
  unitSuffix: { paddingHorizontal: 10, fontSize: 13, color: A.textMuted, fontWeight: '600' },
  unitPrefix: { paddingHorizontal: 10, fontSize: 14, color: A.primary, fontWeight: '700' },
  subtotalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: A.primaryLight, borderRadius: AR.sm, padding: 8,
    borderWidth: 1, borderColor: A.border,
  },
  subtotalLabel: { fontSize: 12, color: A.textSecondary, fontWeight: '600' },
  subtotalValue: { fontSize: 14, fontWeight: '800', color: A.primaryDark },

  summaryCard: {
    backgroundColor: A.primaryLight, borderRadius: AR.xl, padding: 18,
    borderWidth: 1, borderColor: A.border, ...AS.card,
  },
  summaryTitle: { fontSize: 15, fontWeight: '700', color: A.textPrimary, marginBottom: 12 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  summaryLabel: { fontSize: 14, color: A.textSecondary, fontWeight: '600' },
  summaryValue: { fontSize: 15, fontWeight: '700', color: A.textPrimary },
  summaryDivider: { height: 1, backgroundColor: A.border, marginVertical: 8 },
  netLabel: { fontSize: 16, fontWeight: '800', color: A.textPrimary },
  netValue: { fontSize: 22, fontWeight: '900', color: A.success },

  actionRow: { flexDirection: 'row', gap: 12 },
  saveBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 14, borderRadius: AR.lg,
    backgroundColor: A.surface, borderWidth: 2, borderColor: A.primary,
  },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: A.primary },
  pdfBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 14, borderRadius: AR.lg,
    backgroundColor: A.primary, ...AS.btn,
  },
  pdfBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
