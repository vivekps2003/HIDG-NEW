import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, Alert,
  ActivityIndicator, StyleSheet, KeyboardAvoidingView,
  Platform, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getAuth, signOut } from 'firebase/auth';
import { getFirestore, doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { useNavigation } from '@react-navigation/native';
import { C, S, R } from '../theme';

const ENTITY_LABELS = {
  individual: 'Individual', shop: 'Shop', mall: 'Mall',
  supermarket: 'Supermarket', industry: 'Industry',
  scrap_center: 'Scrap Center', agency: 'Agency', pickup_agent: 'Pickup Agent',
};

const ENTITY_COLORS = {
  individual: '#3B82F6', shop: '#F59E0B', mall: '#8B5CF6',
  supermarket: '#06B6D4', industry: '#EF4444', scrap_center: '#10B981',
  agency: '#6366F1', pickup_agent: '#F97316',
};

export default function ProfileScreen() {
  const auth = getAuth();
  const db = getFirestore();
  const navigation = useNavigation();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userData, setUserData] = useState(null);
  const [focused, setFocused] = useState(null);
  const [form, setForm] = useState({
    name: '', phone: '', businessName: '', location: '', address: '', businessCategory: '', gstNumber: '',
  });

  useEffect(() => {
    const fetch = async () => {
      try {
        const user = auth.currentUser;
        if (!user) { navigation.replace('Login'); return; }
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (!snap.exists()) { navigation.replace('Login'); return; }
        const d = snap.data();
        console.log('Profile - User entityType:', d.entityType);
        console.log('Profile - User role:', d.role);
        setUserData(d);
        setForm({ name: d.name || '', phone: d.phone || '', businessName: d.businessName || '', location: d.location || '', address: d.address || '', businessCategory: d.businessCategory || '', gstNumber: d.gstNumber || '' });
      } catch (e) {
        Alert.alert('Error', 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);



  const handleSave = async () => {
    if (!form.name.trim()) { Alert.alert('Required', 'Name is required'); return; }
    if (!form.phone || form.phone.replace(/\D/g, '').length < 10) { Alert.alert('Invalid', 'Enter a valid 10-digit phone number'); return; }
    setSaving(true);
    try {
      const payload = { name: form.name.trim(), phone: form.phone.trim(), updatedAt: serverTimestamp() };
      if (userData.entityType !== 'individual') {
        Object.assign(payload, { businessName: form.businessName.trim(), location: form.location.trim(), address: form.address.trim(), businessCategory: form.businessCategory.trim() });
      }
      if (userData.entityType === 'agency') payload.gstNumber = form.gstNumber.trim().toUpperCase();
      await updateDoc(doc(db, 'users', auth.currentUser.uid), payload);
      setUserData(p => ({ ...p, ...payload }));
      Alert.alert('Saved', 'Profile updated successfully!');
    } catch (e) {
      Alert.alert('Error', 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Sign Out', 
        style: 'destructive', 
        onPress: async () => {
          try {
            await signOut(auth);
            navigation.replace('Login');
          } catch (err) {
            console.error('Logout error:', err);
            Alert.alert('Error', 'Failed to logout');
          }
        }
      },
    ]);
  };

  if (loading) return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <View style={styles.centered}><ActivityIndicator size="large" color={C.primary} /></View>
    </SafeAreaView>
  );

  const isOrg = userData?.entityType !== 'individual';
  const isAgency = userData?.entityType === 'agency';
  const isKycRequired = userData?.role !== 'admin';
  const kycStatus = userData?.kycStatus || 'not_submitted';
  const entityColor = ENTITY_COLORS[userData?.entityType] || C.primary;
  const inputWrap = (f) => [styles.inputWrap, focused === f && styles.inputWrapFocused];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* Profile Header */}
          <View style={styles.profileHeader}>
            <View style={styles.photoWrap}>
              <View style={[styles.photoPlaceholder, { backgroundColor: entityColor + '20', borderColor: entityColor }]}>
                <Text style={[styles.photoInitial, { color: entityColor }]}>{(userData?.name || 'U').charAt(0).toUpperCase()}</Text>
              </View>
            </View>

            <Text style={styles.profileName}>{userData?.name || 'User'}</Text>
            <Text style={styles.profileEmail}>{userData?.email}</Text>

            <View style={styles.badgesRow}>
              <View style={[styles.entityBadge, { backgroundColor: entityColor + '15', borderColor: entityColor }]}>
                <Text style={[styles.entityBadgeText, { color: entityColor }]}>
                  {ENTITY_LABELS[userData?.entityType] || userData?.entityType}
                </Text>
              </View>
              {userData?.profileVerified && (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={13} color={C.success} />
                  <Text style={styles.verifiedText}>Verified</Text>
                </View>
              )}
            </View>
          </View>

          {/* Profile Info */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Profile Information</Text>

            {[
              { label: 'Full Name', key: 'name', icon: 'person-outline', keyboard: 'default' },
              { label: 'Phone Number', key: 'phone', icon: 'call-outline', keyboard: 'phone-pad' },
            ].map(f => (
              <View key={f.key} style={styles.fieldGroup}>
                <Text style={styles.label}>{f.label}</Text>
                <View style={inputWrap(f.key)}>
                  <Ionicons name={f.icon} size={16} color={focused === f.key ? C.primary : C.textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={styles.inputInner}
                    value={form[f.key]}
                    onChangeText={v => setForm(p => ({ ...p, [f.key]: v }))}
                    keyboardType={f.keyboard}
                    onFocus={() => setFocused(f.key)}
                    onBlur={() => setFocused(null)}
                  />
                </View>
              </View>
            ))}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email</Text>
              <View style={styles.readonlyWrap}>
                <Ionicons name="mail-outline" size={16} color={C.textMuted} style={styles.inputIcon} />
                <Text style={styles.readonlyText}>{userData?.email}</Text>
                <View style={styles.lockIcon}><Ionicons name="lock-closed-outline" size={13} color={C.textMuted} /></View>
              </View>
            </View>

            {isOrg && [
              { label: 'Business Name', key: 'businessName', icon: 'business-outline' },
              { label: 'Location / City', key: 'location', icon: 'location-outline' },
              { label: 'Full Address', key: 'address', icon: 'map-outline', multiline: true },
              { label: 'Business Category', key: 'businessCategory', icon: 'pricetag-outline' },
            ].map(f => (
              <View key={f.key} style={styles.fieldGroup}>
                <Text style={styles.label}>{f.label}</Text>
                <View style={[inputWrap(f.key), f.multiline && styles.textAreaWrap]}>
                  <Ionicons name={f.icon} size={16} color={focused === f.key ? C.primary : C.textMuted} style={[styles.inputIcon, f.multiline && { marginTop: 2 }]} />
                  <TextInput
                    style={[styles.inputInner, f.multiline && styles.textAreaInner]}
                    value={form[f.key]}
                    onChangeText={v => setForm(p => ({ ...p, [f.key]: v }))}
                    multiline={f.multiline}
                    textAlignVertical={f.multiline ? 'top' : 'center'}
                    onFocus={() => setFocused(f.key)}
                    onBlur={() => setFocused(null)}
                  />
                </View>
              </View>
            ))}

            {isAgency && (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>GST Number</Text>
                <View style={inputWrap('gst')}>
                  <Ionicons name="document-text-outline" size={16} color={focused === 'gst' ? C.primary : C.textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={styles.inputInner}
                    value={form.gstNumber}
                    onChangeText={v => setForm(p => ({ ...p, gstNumber: v.toUpperCase() }))}
                    autoCapitalize="characters"
                    maxLength={15}
                    onFocus={() => setFocused('gst')}
                    onBlur={() => setFocused(null)}
                  />
                </View>
              </View>
            )}
          </View>

          {/* Capabilities */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Capabilities</Text>
            <View style={styles.capsGrid}>
              {[
                { label: 'Can Sell', val: userData?.capabilities?.canSell },
                { label: 'Can Buy', val: userData?.capabilities?.canBuy },
                { label: 'Request Pickup', val: userData?.capabilities?.canRequestPickup },
                { label: 'Offer Pickup', val: userData?.capabilities?.canOfferPickup },
              ].map((cap, i) => (
                <View key={i} style={[styles.capBadge, { backgroundColor: cap.val ? C.successLight : C.surfaceAlt, borderColor: cap.val ? C.successBorder : C.border }]}>
                  <Ionicons name={cap.val ? 'checkmark-circle' : 'close-circle'} size={14} color={cap.val ? C.success : C.textMuted} />
                  <Text style={[styles.capText, { color: cap.val ? C.success : C.textMuted }]}>{cap.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* KYC Verification */}
          {isKycRequired && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>KYC Verification</Text>
                {kycStatus === 'approved' && (
                  <Ionicons name="shield-checkmark" size={20} color={C.success} />
                )}
              </View>

              <View style={[styles.kycStatusBox, {
                backgroundColor: kycStatus === 'approved' ? C.successLight : kycStatus === 'pending' ? C.warningLight : kycStatus === 'rejected' ? C.dangerLight : C.surfaceAlt,
                borderColor: kycStatus === 'approved' ? C.successBorder : kycStatus === 'pending' ? C.warningBorder : kycStatus === 'rejected' ? C.dangerBorder : C.border,
              }]}>
                <Ionicons
                  name={kycStatus === 'approved' ? 'shield-checkmark-outline' : kycStatus === 'pending' ? 'time-outline' : kycStatus === 'rejected' ? 'close-circle-outline' : 'alert-circle-outline'}
                  size={22}
                  color={kycStatus === 'approved' ? C.success : kycStatus === 'pending' ? C.warning : kycStatus === 'rejected' ? C.danger : C.textMuted}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kycStatusTitle, { color: kycStatus === 'approved' ? C.success : kycStatus === 'pending' ? C.warning : kycStatus === 'rejected' ? C.danger : C.textMuted }]}>
                    {kycStatus === 'approved' ? 'KYC Approved' : kycStatus === 'pending' ? 'KYC Under Review' : kycStatus === 'rejected' ? 'KYC Rejected' : 'KYC Not Submitted'}
                  </Text>
                  <Text style={styles.kycStatusDesc}>
                    {kycStatus === 'approved' ? 'Your account is verified' : kycStatus === 'pending' ? 'Admin is reviewing your documents' : kycStatus === 'rejected' ? 'Please resubmit your documents' : 'Complete KYC to access all features'}
                  </Text>
                </View>
              </View>

              {kycStatus !== 'approved' && (
                <TouchableOpacity
                  style={styles.kycActionBtn}
                  onPress={() => navigation.navigate('KYCVerification')}
                >
                  <Ionicons name="document-text-outline" size={18} color={C.primary} />
                  <Text style={styles.kycActionText}>
                    {kycStatus === 'not_submitted' ? 'Submit KYC Details' : kycStatus === 'rejected' ? 'Resubmit KYC' : 'View KYC Status'}
                  </Text>
                  <Ionicons name="chevron-forward" size={18} color={C.primary} />
                </TouchableOpacity>
              )}

              {kycStatus === 'approved' && userData?.kycData && (
                <View style={styles.kycDetailsBox}>
                  <Text style={styles.kycDetailsTitle}>Verified Details</Text>
                  {userData.entityType === 'agency' ? (
                    <>
                      {userData.kycData.licenseNumber && (
                        <View style={styles.kycDetailRow}>
                          <Text style={styles.kycDetailLabel}>License Number:</Text>
                          <Text style={styles.kycDetailValue}>{userData.kycData.licenseNumber}</Text>
                        </View>
                      )}
                      {userData.kycData.gstNumber && (
                        <View style={styles.kycDetailRow}>
                          <Text style={styles.kycDetailLabel}>GST Number:</Text>
                          <Text style={styles.kycDetailValue}>{userData.kycData.gstNumber}</Text>
                        </View>
                      )}
                    </>
                  ) : (
                    <>
                      {userData.kycData.aadhaarNumber && (
                        <View style={styles.kycDetailRow}>
                          <Text style={styles.kycDetailLabel}>Aadhaar:</Text>
                          <Text style={styles.kycDetailValue}>XXXX XXXX {userData.kycData.aadhaarNumber.slice(-4)}</Text>
                        </View>
                      )}
                      {userData.kycData.panNumber && (
                        <View style={styles.kycDetailRow}>
                          <Text style={styles.kycDetailLabel}>PAN:</Text>
                          <Text style={styles.kycDetailValue}>{userData.kycData.panNumber}</Text>
                        </View>
                      )}
                    </>
                  )}
                </View>
              )}
            </View>
          )}



          {/* Save Button */}
          <TouchableOpacity style={[styles.saveBtn, saving && styles.saveBtnDisabled]} onPress={handleSave} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : (
              <>
                <Ionicons name="checkmark-outline" size={18} color="#fff" />
                <Text style={styles.saveBtnText}>Save Changes</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Support & Legal Links */}
          <View style={styles.linksSection}>
            <TouchableOpacity 
              style={styles.linkBtn}
              onPress={() => navigation.navigate('WalletScreen')}
            >
              <Ionicons name="wallet-outline" size={20} color="#10b981" />
              <Text style={styles.linkText}>My Wallet</Text>
              <Ionicons name="chevron-forward" size={18} color={C.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.linkBtn}
              onPress={() => navigation.navigate('SupportScreen')}
            >
              <Ionicons name="help-circle-outline" size={20} color="#3b82f6" />
              <Text style={styles.linkText}>Help & Support</Text>
              <Ionicons name="chevron-forward" size={18} color={C.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.linkBtn}
              onPress={() => navigation.navigate('ComplaintScreen')}
            >
              <Ionicons name="alert-circle-outline" size={20} color="#ef4444" />
              <Text style={styles.linkText}>File Complaint</Text>
              <Ionicons name="chevron-forward" size={18} color={C.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.linkBtn}
              onPress={() => navigation.navigate('TermsAndConditionsScreen')}
            >
              <Ionicons name="document-text-outline" size={20} color="#8b5cf6" />
              <Text style={styles.linkText}>Terms & Conditions</Text>
              <Ionicons name="chevron-forward" size={18} color={C.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.linkBtn}
              onPress={() => navigation.navigate('PrivacyPolicyScreen')}
            >
              <Ionicons name="shield-checkmark-outline" size={20} color="#10b981" />
              <Text style={styles.linkText}>Privacy Policy</Text>
              <Ionicons name="chevron-forward" size={18} color={C.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Logout */}
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={18} color={C.danger} />
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 60 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  profileHeader: { alignItems: 'center', marginBottom: 28 },
  photoWrap: { width: 100, height: 100, borderRadius: 50, marginBottom: 14 },
  photoPlaceholder: { width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  photoInitial: { fontSize: 40, fontWeight: '800' },
  profileName: { fontSize: 22, fontWeight: '800', color: C.textPrimary, marginBottom: 4 },
  profileEmail: { fontSize: 13, color: C.textMuted, marginBottom: 12 },
  badgesRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  entityBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  entityBadgeText: { fontSize: 12, fontWeight: '700' },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.successLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: C.successBorder },
  verifiedText: { fontSize: 12, fontWeight: '700', color: C.success },

  section: { backgroundColor: C.surface, borderRadius: R.xl, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: C.border, ...S.card },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: C.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 16 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },

  fieldGroup: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: C.textSecondary, marginBottom: 6 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surfaceAlt, borderRadius: R.md, borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 12 },
  inputWrapFocused: { borderColor: C.primary, backgroundColor: C.primaryLight },
  textAreaWrap: { alignItems: 'flex-start', paddingTop: 10 },
  inputIcon: { marginRight: 8 },
  inputInner: { flex: 1, fontSize: 14, color: C.textPrimary, paddingVertical: 11 },
  textAreaInner: { minHeight: 70, paddingVertical: 0 },
  readonlyWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surfaceAlt, borderRadius: R.md, borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 12, paddingVertical: 11 },
  readonlyText: { flex: 1, fontSize: 14, color: C.textMuted },
  lockIcon: { marginLeft: 4 },

  capsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  capBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  capText: { fontSize: 12, fontWeight: '600' },

  kycStatusBox: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: R.md, padding: 14, marginBottom: 12, borderWidth: 1.5 },
  kycStatusTitle: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  kycStatusDesc: { fontSize: 12, color: C.textMuted },
  kycActionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.primaryLight, borderRadius: R.md, paddingVertical: 12, borderWidth: 1.5, borderColor: C.primary },
  kycActionText: { color: C.primary, fontSize: 14, fontWeight: '700' },
  kycDetailsBox: { backgroundColor: C.surfaceAlt, borderRadius: R.md, padding: 12, marginTop: 12 },
  kycDetailsTitle: { fontSize: 12, fontWeight: '700', color: C.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  kycDetailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  kycDetailLabel: { fontSize: 13, color: C.textMuted },
  kycDetailValue: { fontSize: 13, fontWeight: '600', color: C.textPrimary },

  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.primary, borderRadius: R.lg, paddingVertical: 15, marginBottom: 12, ...S.btn },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  linksSection: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: R.md,
  },
  linkText: {
    flex: 1,
    color: C.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },

  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: R.lg, paddingVertical: 14, borderWidth: 1.5, borderColor: C.dangerBorder, backgroundColor: C.dangerLight },
  logoutText: { color: C.danger, fontSize: 15, fontWeight: '700' },
});
