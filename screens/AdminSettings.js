import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, StatusBar, TextInput, ActivityIndicator, Alert, Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { db } from '../firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { AD, ADS, ADR } from '../adminTheme';
import { isWalletEnabled, setWalletEnabled } from '../walletHelper';

const CONFIG_DOC = doc(db, 'config', 'platformFee');

export default function AdminSettings({ navigation }) {
  const [feeType, setFeeType] = useState('flat');
  const [feeValue, setFeeValue] = useState('');
  const [minFee, setMinFee] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [walletOn, setWalletOn] = useState(false);
  const [togglingWallet, setTogglingWallet] = useState(false);

  useEffect(() => { fetchConfig(); }, []);

  const fetchConfig = async () => {
    try {
      const snap = await getDoc(CONFIG_DOC);
      if (snap.exists()) {
        const d = snap.data();
        setFeeType(d.feeType || 'flat');
        setFeeValue(String(d.feeValue ?? '20'));
        setMinFee(String(d.minFee ?? ''));
        setLastUpdated(d.updatedAt?.toDate?.()?.toLocaleString('en-IN') || null);
      } else {
        setFeeValue('20');
        setMinFee('');
      }
      const enabled = await isWalletEnabled();
      setWalletOn(enabled);
    } catch (e) {
      Alert.alert('Error', 'Could not load settings.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleWallet = async (value) => {
    setTogglingWallet(true);
    try {
      await setWalletEnabled(value);
      setWalletOn(value);
      Alert.alert(
        value ? 'Wallet Enabled' : 'Wallet Disabled',
        value
          ? 'Transactions will now require wallet balance. Platform fees will be charged.'
          : 'Transactions will complete without wallet. No fees charged.'
      );
    } catch (e) {
      Alert.alert('Error', 'Could not update wallet setting.');
    } finally {
      setTogglingWallet(false);
    }
  };

  const handleSave = async () => {
    const val = parseFloat(feeValue);
    if (isNaN(val) || val < 0) {
      Alert.alert('Invalid', 'Enter a valid fee value (≥ 0).');
      return;
    }
    if (feeType === 'percentage' && val > 100) {
      Alert.alert('Invalid', 'Percentage cannot exceed 100.');
      return;
    }
    const minVal = minFee.trim() ? parseFloat(minFee) : null;
    if (minVal !== null && isNaN(minVal)) {
      Alert.alert('Invalid', 'Enter a valid minimum fee.');
      return;
    }

    Alert.alert(
      'Save Platform Fee',
      `Set fee to ${feeType === 'flat' ? `₹${val} flat per transaction` : feeType === 'per_kg' ? `₹${val}/kg` : `${val}%`}${minVal ? ` (min ₹${minVal})` : ''}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save',
          onPress: async () => {
            setSaving(true);
            try {
              await setDoc(CONFIG_DOC, {
                feeType,
                feeValue: val,
                minFee: minVal,
                updatedAt: serverTimestamp(),
              });
              Alert.alert('Saved', 'Platform fee updated successfully.');
              fetchConfig();
            } catch (e) {
              Alert.alert('Error', 'Could not save settings.');
            } finally {
              setSaving(false);
            }
          },
        },
      ]
    );
  };

  const preview = () => {
    const val = parseFloat(feeValue) || 0;
    const examples = [10, 50, 100, 500];
    return examples.map(kg => {
      const gross = kg * 20; // assume ₹20/kg for preview
      const fee = feeType === 'per_kg' ? val * kg : (gross * val) / 100;
      const minVal = minFee.trim() ? parseFloat(minFee) : 0;
      const actualFee = Math.max(fee, minVal);
      return { kg, gross, fee: actualFee.toFixed(2) };
    });
  };

  if (loading) return (
    <SafeAreaView style={styles.container}>
      <View style={styles.centered}><ActivityIndicator size="large" color={AD.primary} /></View>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={AD.bg} />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Platform Settings</Text>
        {lastUpdated && <Text style={styles.headerSub}>Last updated: {lastUpdated}</Text>}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Wallet Toggle */}
        <View style={[styles.card, { borderColor: walletOn ? '#10b981' : AD.border }]}>
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <Ionicons name="wallet-outline" size={20} color={walletOn ? '#10b981' : AD.textMuted} />
                <Text style={[styles.cardTitle, { marginBottom: 0, color: walletOn ? '#10b981' : AD.textPrimary }]}>
                  Wallet System
                </Text>
                <View style={[styles.statusPill, { backgroundColor: walletOn ? '#d1fae5' : '#fee2e2' }]}>
                  <Text style={[styles.statusPillText, { color: walletOn ? '#065f46' : '#991b1b' }]}>
                    {walletOn ? 'ON' : 'OFF'}
                  </Text>
                </View>
              </View>
              <Text style={styles.cardSub}>
                {walletOn
                  ? 'Platform fees are active. Agency wallet balance required to accept orders.'
                  : 'Wallet disabled. Orders complete without any fees or balance checks.'}
              </Text>
            </View>
            {togglingWallet
              ? <ActivityIndicator color={AD.primary} style={{ marginLeft: 12 }} />
              : <Switch
                  value={walletOn}
                  onValueChange={handleToggleWallet}
                  trackColor={{ false: '#fca5a5', true: '#6ee7b7' }}
                  thumbColor={walletOn ? '#10b981' : '#ef4444'}
                />
            }
          </View>
        </View>

        {/* Fee Type */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Fee Structure</Text>
          <Text style={styles.cardSub}>How platform fee is calculated per order</Text>
          <View style={styles.typeRow}>
            <TouchableOpacity
              style={[styles.typeBtn, feeType === 'flat' && styles.typeBtnActive]}
              onPress={() => setFeeType('flat')}
            >
              <Ionicons name="pricetag-outline" size={18} color={feeType === 'flat' ? '#fff' : AD.textSecondary} />
              <Text style={[styles.typeBtnText, feeType === 'flat' && styles.typeBtnTextActive]}>Flat Fee</Text>
              <Text style={[styles.typeBtnSub, feeType === 'flat' && { color: '#bfdbfe' }]}>Fixed ₹ per order</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeBtn, feeType === 'per_kg' && styles.typeBtnActive]}
              onPress={() => setFeeType('per_kg')}
            >
              <Ionicons name="scale-outline" size={18} color={feeType === 'per_kg' ? '#fff' : AD.textSecondary} />
              <Text style={[styles.typeBtnText, feeType === 'per_kg' && styles.typeBtnTextActive]}>Per KG</Text>
              <Text style={[styles.typeBtnSub, feeType === 'per_kg' && { color: '#bfdbfe' }]}>₹ per kg collected</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeBtn, feeType === 'percentage' && styles.typeBtnActive]}
              onPress={() => setFeeType('percentage')}
            >
              <Ionicons name="pie-chart-outline" size={18} color={feeType === 'percentage' ? '#fff' : AD.textSecondary} />
              <Text style={[styles.typeBtnText, feeType === 'percentage' && styles.typeBtnTextActive]}>Percentage</Text>
              <Text style={[styles.typeBtnSub, feeType === 'percentage' && { color: '#bfdbfe' }]}>% of order value</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Fee Value */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {feeType === 'flat' ? 'Flat Fee per Transaction (₹)' : feeType === 'per_kg' ? 'Fee per KG (₹)' : 'Fee Percentage (%)'}
          </Text>
          <View style={styles.inputRow}>
            <View style={styles.inputPrefix}>
              <Text style={styles.inputPrefixText}>{feeType === 'percentage' ? '%' : '₹'}</Text>
            </View>
            <TextInput
              style={styles.input}
              value={feeValue}
              onChangeText={setFeeValue}
              keyboardType="decimal-pad"
              placeholder={feeType === 'per_kg' ? '0.25' : '2.5'}
              placeholderTextColor={AD.textMuted}
            />
          </View>
          <Text style={styles.hint}>
            {feeType === 'flat'
              ? 'e.g. ₹20 means ₹20 is charged per accepted order'
              : feeType === 'per_kg'
              ? 'e.g. ₹0.25 means ₹0.25 per kg collected'
              : 'e.g. 2.5 means 2.5% of total order value'}
          </Text>
        </View>

        {/* Minimum Fee */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Minimum Fee per Order (₹) <Text style={styles.optional}>optional</Text></Text>
          <View style={styles.inputRow}>
            <View style={styles.inputPrefix}>
              <Text style={styles.inputPrefixText}>₹</Text>
            </View>
            <TextInput
              style={styles.input}
              value={minFee}
              onChangeText={setMinFee}
              keyboardType="decimal-pad"
              placeholder="e.g. 5"
              placeholderTextColor={AD.textMuted}
            />
          </View>
          <Text style={styles.hint}>Minimum fee charged even for very small orders. Leave blank to disable.</Text>
        </View>

        {/* Preview */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Fee Preview</Text>
          <Text style={styles.cardSub}>Based on ₹20/kg sample rate</Text>
          <View style={styles.previewHeader}>
            <Text style={[styles.previewCol, { flex: 1 }]}>Weight</Text>
            <Text style={[styles.previewCol, { flex: 1 }]}>Gross</Text>
            <Text style={[styles.previewCol, { flex: 1, textAlign: 'right' }]}>Platform Fee</Text>
          </View>
          {preview().map((row, i) => (
            <View key={i} style={[styles.previewRow, i % 2 === 0 && styles.previewRowAlt]}>
              <Text style={[styles.previewCell, { flex: 1 }]}>{row.kg} kg</Text>
              <Text style={[styles.previewCell, { flex: 1 }]}>₹{row.gross}</Text>
              <Text style={[styles.previewCell, styles.previewFee, { flex: 1, textAlign: 'right' }]}>₹{row.fee}</Text>
            </View>
          ))}
        </View>

        {/* Save */}
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving
            ? <ActivityIndicator color="#fff" />
            : <>
                <Ionicons name="save-outline" size={20} color="#fff" />
                <Text style={styles.saveBtnText}>Save Platform Fee</Text>
              </>
          }
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AD.bg },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14,
    backgroundColor: AD.surface, borderBottomWidth: 1, borderBottomColor: AD.border,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: AD.textPrimary },
  headerSub: { fontSize: 12, color: AD.textMuted, marginTop: 3 },

  scroll: { padding: 16, gap: 14 },

  card: {
    backgroundColor: AD.surface, borderRadius: ADR.xl,
    padding: 18, borderWidth: 1, borderColor: AD.border, ...ADS.card,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: AD.textPrimary, marginBottom: 4 },
  cardSub: { fontSize: 12, color: AD.textMuted, marginBottom: 14 },
  optional: { fontSize: 11, color: AD.textMuted, fontWeight: '400' },

  typeRow: { flexDirection: 'row', gap: 12 },
  typeBtn: {
    flex: 1, alignItems: 'center', gap: 4, padding: 14,
    borderRadius: ADR.lg, borderWidth: 1.5, borderColor: AD.border,
    backgroundColor: AD.surfaceAlt,
  },
  typeBtnActive: { backgroundColor: AD.primary, borderColor: AD.primary },
  typeBtnText: { fontSize: 14, fontWeight: '700', color: AD.textSecondary },
  typeBtnTextActive: { color: '#fff' },
  typeBtnSub: { fontSize: 11, color: AD.textMuted, textAlign: 'center' },

  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: AD.border, borderRadius: ADR.md,
    backgroundColor: AD.surfaceAlt, overflow: 'hidden',
  },
  inputPrefix: {
    paddingHorizontal: 14, paddingVertical: 14,
    backgroundColor: AD.primaryLight, borderRightWidth: 1, borderRightColor: AD.border,
  },
  inputPrefixText: { fontSize: 16, fontWeight: '700', color: AD.primary },
  input: { flex: 1, fontSize: 20, fontWeight: '700', color: AD.textPrimary, paddingHorizontal: 16, paddingVertical: 12 },
  hint: { fontSize: 12, color: AD.textMuted, marginTop: 8 },

  previewHeader: {
    flexDirection: 'row', backgroundColor: AD.primary,
    borderRadius: ADR.sm, paddingVertical: 8, paddingHorizontal: 12, marginBottom: 4,
  },
  previewCol: { fontSize: 11, fontWeight: '700', color: '#fff', textTransform: 'uppercase' },
  previewRow: { flexDirection: 'row', paddingVertical: 9, paddingHorizontal: 12, borderRadius: ADR.sm },
  previewRowAlt: { backgroundColor: AD.surfaceAlt },
  previewCell: { fontSize: 13, color: AD.textSecondary },
  previewFee: { fontWeight: '700', color: AD.primary },

  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, backgroundColor: AD.primary, borderRadius: ADR.lg,
    paddingVertical: 16, ...ADS.btn,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  toggleRow: { flexDirection: 'row', alignItems: 'center' },
  statusPill: { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2 },
  statusPillText: { fontSize: 11, fontWeight: '800' },
});
