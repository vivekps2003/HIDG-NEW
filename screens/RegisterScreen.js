import { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Alert,
  KeyboardAvoidingView, Platform, ScrollView,
  ActivityIndicator, StyleSheet, StatusBar,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import * as Location from 'expo-location';
import { C, S, R } from '../theme';

const BUSINESS_TYPES = ['Select Type','Mall','Supermarket','Hospital','Industry / Factory','Hotel / Restaurant','Shop / Retail Store','Other'];

// Dealer types for agencies (B2B scrap dealers)
const DEALER_TYPES = [
  { label: 'Wastepaper Dealer',        value: 'wastepaper_dealer',   icon: 'newspaper-outline',      color: '#F59E0B' },
  { label: 'Iron / Steel Dealer',      value: 'iron_dealer',         icon: 'hammer-outline',         color: '#6B7280' },
  { label: 'Aluminium Dealer',         value: 'aluminium_dealer',    icon: 'flash-outline',          color: '#3B82F6' },
  { label: 'Copper Dealer',            value: 'copper_dealer',       icon: 'flash-outline',          color: '#F97316' },
  { label: 'Brass Dealer',             value: 'brass_dealer',        icon: 'ellipse-outline',        color: '#D97706' },
  { label: 'Plastic Scrap Dealer',     value: 'plastic_dealer',      icon: 'water-outline',          color: '#10B981' },
  { label: 'E-Waste Dealer',           value: 'ewaste_dealer',       icon: 'hardware-chip-outline',  color: '#8B5CF6' },
  { label: 'Glass Dealer',             value: 'glass_dealer',        icon: 'wine-outline',           color: '#06B6D4' },
  { label: 'Rubber Dealer',            value: 'rubber_dealer',       icon: 'car-outline',            color: '#EF4444' },
  { label: 'Cardboard Dealer',         value: 'cardboard_dealer',    icon: 'cube-outline',           color: '#92400E' },
  { label: 'Multi-Material Dealer',    value: 'multi_dealer',        icon: 'layers-outline',         color: '#6366F1' },
];

// B2B MODE: Individual removed. Only business entities allowed.
const ENTITY_OPTIONS = [
  { label: 'Shop / Retail', value: 'shop', icon: 'storefront-outline' },
  { label: 'Mall', value: 'mall', icon: 'business-outline' },
  { label: 'Supermarket', value: 'supermarket', icon: 'cart-outline' },
  { label: 'Industry', value: 'industry', icon: 'construct-outline' },
  { label: 'Scrap Center', value: 'scrap_center', icon: 'layers-outline' },
  { label: 'Scrap Dealer / Agency', value: 'agency', icon: 'briefcase-outline' },
  // DISABLED in B2B mode — pickup handled directly by dealer
  // { label: 'Pickup Partner', value: 'pickup_agent', icon: 'bicycle-outline' },
];

const getCapabilities = (type) => {
  switch (type) {
    case 'individual': case 'shop': case 'mall': case 'supermarket': case 'industry':
      return { canSell: true, canBuy: false, canRequestPickup: true, canOfferPickup: false };
    case 'scrap_center':
      return { canSell: true, canBuy: true, canRequestPickup: false, canOfferPickup: true };
    case 'agency':
      return { canSell: false, canBuy: true, canRequestPickup: false, canOfferPickup: true };
    case 'pickup_agent':
      return { canSell: false, canBuy: false, canRequestPickup: false, canOfferPickup: true };
    default:
      return { canSell: false, canBuy: false, canRequestPickup: false, canOfferPickup: false };
  }
};

export default function RegisterScreen({ navigation }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [entityType, setEntityType] = useState('shop');
  const [businessName, setBusinessName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [address, setAddress] = useState('');
  const [location, setLocation] = useState('');
  const [businessCategory, setBusinessCategory] = useState('Select Type');
  const [dealerTypes, setDealerTypes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(null);

  const isOrganization = entityType !== 'individual';
  const isAdmin = false; // Admin accounts must be created via Firebase Console only
  const isAgency = entityType === 'agency';
  const isPickupAgent = entityType === 'pickup_agent';

  useEffect(() => {
    if (!isOrganization) {
      setBusinessName(''); setLocation(''); setAddress('');
      setBusinessCategory('Select Type'); setGstNumber(''); setDealerTypes([]);
    } else if (isPickupAgent) {
      setGstNumber(''); setBusinessCategory('Select Type'); setDealerTypes([]);
    }
  }, [entityType]);

  const toggleDealerType = (value) => {
    setDealerTypes(prev =>
      prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]
    );
  };

  const validateGST = (gst) => /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gst.trim().toUpperCase());

  const validatePassword = (p) => {
    if (p.length < 8) return 'Password must be at least 8 characters';
    if (!/[A-Z]/.test(p)) return 'Password must contain at least one uppercase letter';
    if (!/[0-9]/.test(p)) return 'Password must contain at least one number';
    return null;
  };

  const validate = () => {
    if (!name.trim() || !phone.trim() || !email.trim() || !password.trim()) {
      Alert.alert('Missing Fields', 'Please fill all required fields'); return false;
    }
    if (name.trim().length > 100) { Alert.alert('Invalid', 'Name is too long'); return false; }
    const pwdError = validatePassword(password);
    if (pwdError) { Alert.alert('Weak Password', pwdError); return false; }
    if (password !== confirmPassword) { Alert.alert('Mismatch', 'Passwords do not match'); return false; }
    if (phone.replace(/[^0-9]/g, '').length < 10) { Alert.alert('Invalid Phone', 'Enter a valid 10-digit number'); return false; }
    if (isOrganization) {
      if (!businessName.trim()) { Alert.alert('Missing', 'Enter business name'); return false; }
      if (businessName.trim().length > 150) { Alert.alert('Invalid', 'Business name is too long'); return false; }
      if (!location.trim()) { Alert.alert('Missing', 'Enter location'); return false; }
      if (!address.trim()) { Alert.alert('Missing', 'Enter address'); return false; }
      if (address.trim().length > 300) { Alert.alert('Invalid', 'Address is too long'); return false; }
      if (!isPickupAgent && !isAgency && businessCategory === 'Select Type') { Alert.alert('Missing', 'Select business type'); return false; }
      if (isAgency) {
        if (dealerTypes.length === 0) { Alert.alert('Missing', 'Select at least one dealer type'); return false; }
        if (!gstNumber.trim()) { Alert.alert('Required', 'GST Number is mandatory for dealers'); return false; }
        if (!validateGST(gstNumber)) { Alert.alert('Invalid GST', 'Enter a valid GST number (e.g. 22AAAAA0000A1Z5)'); return false; }
      }
    }
    return true;
  };

  const captureLocation = async () => {
    if (!isAgency && !isPickupAgent) return { latitude: null, longitude: null };
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return { latitude: null, longitude: null };
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
    } catch { return { latitude: null, longitude: null }; }
  };

  const handleRegister = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      const userCred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      const uid = userCred.user.uid;
      await updateProfile(userCred.user, { displayName: name.trim() });
      const { latitude, longitude } = await captureLocation();
      const now = serverTimestamp();
      const userData = {
        role: 'participant', entityType, capabilities: getCapabilities(entityType),
        name: name.trim(), phone: phone.trim(), email: email.trim().toLowerCase(),
        businessName: isOrganization ? businessName.trim() : '',
        location: isOrganization ? location.trim() : '',
        address: isOrganization ? address.trim() : '',
        latitude, longitude,
        serviceRadiusKm: isAgency ? 10 : isPickupAgent ? 15 : null,
        isActive: isAgency || isPickupAgent,
        businessCategory: (!isPickupAgent && businessCategory !== 'Select Type') ? businessCategory.trim() : '',
        dealerTypes: isAgency ? dealerTypes : [],
        gstNumber: isAgency ? gstNumber.trim().toUpperCase() : '',
        kycStatus: 'not_submitted',
        profileCompleted: true, createdAt: now, updatedAt: now,
      };
      
      console.log('RegisterScreen: Creating user profile with data:', userData);
      await setDoc(doc(db, 'users', uid), userData);
      console.log('RegisterScreen: User profile created successfully for uid:', uid);
      
      if (!isAdmin && isAgency) {
        await setDoc(doc(db, 'agencies', uid), {
          agencyId: uid, businessName: businessName.trim(),
          email: email.trim().toLowerCase(), phone: phone.trim(),
          locationName: location.trim(), latitude, longitude,
          dealerTypes,
          capabilities: getCapabilities(entityType), isActive: true, rates: [], createdAt: now,
        });
      }
      if (!isAdmin && isPickupAgent) {
        await setDoc(doc(db, 'pickup_agents', uid), {
          agentId: uid, name: name.trim(), phone: phone.trim(),
          email: email.trim().toLowerCase(), locationName: location.trim(),
          latitude, longitude, isAvailable: true, serviceRadiusKm: 15, createdAt: now,
        });
      }
      Alert.alert('Welcome to HidG! ♻️', 'Your account has been created successfully.');
      navigation.replace('HomeRouter');
    } catch (error) {
      console.error('RegisterScreen: Registration error -', error.code, error.message);
      const msgs = {
        'auth/email-already-in-use': 'This email is already registered',
        'auth/invalid-email': 'Invalid email format',
        'auth/weak-password': 'Password is too weak',
      };
      Alert.alert('Registration Failed', msgs[error.code] || error.message);
    } finally {
      setLoading(false);
    }
  };

  const wrap = (field) => [styles.inputWrap, focused === field && styles.inputWrapFocused];
  const focus = (f) => setFocused(f);
  const blur = () => setFocused(null);

  const Field = ({ label, icon, children }) => (
    <View style={styles.fieldGroup}>
      <Text style={styles.label}>{label}</Text>
      <View style={children.props?.focused !== undefined ? wrap(children.props.focused) : styles.inputWrap}>
        {icon && <Ionicons name={icon} size={17} color={C.textMuted} style={styles.inputIcon} />}
        {children}
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* Logo */}
        <View style={styles.logoArea}>
          <View style={styles.logoBox}>
            <Text style={styles.logoHid}>Hid</Text>
            <Text style={styles.logoG}>G</Text>
          </View>
          <Text style={styles.tagline}>Scrap Smart • Recycle Better</Text>
        </View>

        <Text style={styles.pageTitle}>Create Account</Text>
        <Text style={styles.pageSub}>B2B Scrap Collection & Recycling Platform ♻️</Text>

        {/* Personal Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Personal Information</Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Full Name</Text>
            <View style={[styles.inputWrap, focused === 'name' && styles.inputWrapFocused]}>
              <Ionicons name="person-outline" size={17} color={C.textMuted} style={styles.inputIcon} />
              <TextInput style={styles.inputInner} value={name} onChangeText={setName}
                placeholder="Your full name" placeholderTextColor={C.textMuted}
                autoCapitalize="words" onFocus={() => focus('name')} onBlur={blur} />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Phone Number</Text>
            <View style={[styles.inputWrap, focused === 'phone' && styles.inputWrapFocused]}>
              <Ionicons name="call-outline" size={17} color={C.textMuted} style={styles.inputIcon} />
              <TextInput style={styles.inputInner} value={phone} onChangeText={setPhone}
                keyboardType="phone-pad" placeholder="+91 98765 43210" placeholderTextColor={C.textMuted}
                maxLength={15} onFocus={() => focus('phone')} onBlur={blur} />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email Address</Text>
            <View style={[styles.inputWrap, focused === 'email' && styles.inputWrapFocused]}>
              <Ionicons name="mail-outline" size={17} color={C.textMuted} style={styles.inputIcon} />
              <TextInput style={styles.inputInner} value={email} onChangeText={setEmail}
                keyboardType="email-address" autoCapitalize="none"
                placeholder="yourname@example.com" placeholderTextColor={C.textMuted}
                onFocus={() => focus('email')} onBlur={blur} />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Password</Text>
            <View style={[styles.inputWrap, focused === 'pass' && styles.inputWrapFocused]}>
              <Ionicons name="lock-closed-outline" size={17} color={C.textMuted} style={styles.inputIcon} />
              <TextInput style={styles.inputInner} value={password} onChangeText={setPassword}
                secureTextEntry={!showPassword} placeholder="Min. 8 chars, 1 uppercase, 1 number" placeholderTextColor={C.textMuted}
                autoCapitalize="none" onFocus={() => focus('pass')} onBlur={blur} />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={17} color={C.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Confirm Password</Text>
            <View style={[styles.inputWrap, focused === 'cpass' && styles.inputWrapFocused]}>
              <Ionicons name="lock-closed-outline" size={17} color={C.textMuted} style={styles.inputIcon} />
              <TextInput style={styles.inputInner} value={confirmPassword} onChangeText={setConfirmPassword}
                secureTextEntry placeholder="Repeat password" placeholderTextColor={C.textMuted}
                autoCapitalize="none" onFocus={() => focus('cpass')} onBlur={blur} />
            </View>
          </View>
        </View>

        {/* Account Type */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Type</Text>
          <View style={styles.entityGrid}>
            {ENTITY_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.value}
                style={[styles.entityBtn, entityType === opt.value && styles.entityBtnActive]}
                onPress={() => setEntityType(opt.value)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={opt.icon}
                  size={20}
                  color={entityType === opt.value ? C.primary : C.textMuted}
                />
                <Text style={[styles.entityBtnText, entityType === opt.value && styles.entityBtnTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Organization Details */}
        {isOrganization && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Organization Details</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Business Name</Text>
              <View style={[styles.inputWrap, focused === 'bname' && styles.inputWrapFocused]}>
                <Ionicons name="business-outline" size={17} color={C.textMuted} style={styles.inputIcon} />
                <TextInput style={styles.inputInner} value={businessName} onChangeText={setBusinessName}
                  placeholder="Enter business name" placeholderTextColor={C.textMuted}
                  onFocus={() => focus('bname')} onBlur={blur} />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Location (Town / City)</Text>
              <View style={[styles.inputWrap, focused === 'loc' && styles.inputWrapFocused]}>
                <Ionicons name="location-outline" size={17} color={C.textMuted} style={styles.inputIcon} />
                <TextInput style={styles.inputInner} value={location} onChangeText={setLocation}
                  placeholder="e.g. Chalakkudy, Thrissur" placeholderTextColor={C.textMuted}
                  onFocus={() => focus('loc')} onBlur={blur} />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Full Address</Text>
              <View style={[styles.inputWrap, styles.textAreaWrap, focused === 'addr' && styles.inputWrapFocused]}>
                <TextInput style={[styles.inputInner, styles.textAreaInner]} value={address} onChangeText={setAddress}
                  placeholder="House No, Street, Landmark..." placeholderTextColor={C.textMuted}
                  multiline numberOfLines={3} textAlignVertical="top"
                  onFocus={() => focus('addr')} onBlur={blur} />
              </View>
            </View>

            {!isPickupAgent && !isAgency && (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Business Category</Text>
                <View style={[styles.inputWrap, styles.pickerWrap]}>
                  <Picker
                    selectedValue={businessCategory}
                    onValueChange={setBusinessCategory}
                    style={styles.picker}
                    dropdownIconColor={C.textSecondary}
                    mode="dropdown"
                  >
                    {BUSINESS_TYPES.map(t => (
                      <Picker.Item key={t} label={t} value={t} color={C.textPrimary} />
                    ))}
                  </Picker>
                </View>
              </View>
            )}

            {isAgency && (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Dealer Specialization <Text style={styles.required}>*</Text></Text>
                <Text style={styles.dealerHint}>Select all material types you deal in</Text>
                <View style={styles.dealerGrid}>
                  {DEALER_TYPES.map(dt => {
                    const selected = dealerTypes.includes(dt.value);
                    return (
                      <TouchableOpacity
                        key={dt.value}
                        style={[styles.dealerBtn, selected && { borderColor: dt.color, backgroundColor: dt.color + '15' }]}
                        onPress={() => toggleDealerType(dt.value)}
                        activeOpacity={0.7}
                      >
                        <Ionicons name={dt.icon} size={16} color={selected ? dt.color : C.textMuted} />
                        <Text style={[styles.dealerBtnText, selected && { color: dt.color }]}>{dt.label}</Text>
                        {selected && <Ionicons name="checkmark-circle" size={14} color={dt.color} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {isAgency && (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>
                  GST Number <Text style={styles.required}>*</Text>
                </Text>
                <View style={[styles.inputWrap, focused === 'gst' && styles.inputWrapFocused]}>
                  <Ionicons name="document-text-outline" size={17} color={C.textMuted} style={styles.inputIcon} />
                  <TextInput style={styles.inputInner} value={gstNumber} onChangeText={setGstNumber}
                    placeholder="22AAAAA0000A1Z5" placeholderTextColor={C.textMuted}
                    autoCapitalize="characters" maxLength={15}
                    onFocus={() => focus('gst')} onBlur={blur} />
                </View>
              </View>
            )}
          </View>
        )}

        {/* Submit */}
        <TouchableOpacity
          style={[styles.btn, loading && styles.btnDisabled]}
          onPress={handleRegister}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.btnText}>Create Account</Text>
          }
        </TouchableOpacity>

        <View style={styles.loginRow}>
          <Text style={styles.loginText}>Already have an account? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Login')}>
            <Text style={styles.loginLink}>Sign In</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>♻️ Convert your waste to value</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 60 },

  logoArea: { alignItems: 'center', marginBottom: 28 },
  logoBox: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  logoHid: { fontSize: 48, fontWeight: '900', color: C.textPrimary, letterSpacing: -1 },
  logoG: { fontSize: 48, fontWeight: '900', color: C.primary, letterSpacing: -1, marginLeft: -4 },
  tagline: { fontSize: 13, color: C.textMuted, fontWeight: '500' },

  pageTitle: { fontSize: 26, fontWeight: '800', color: C.textPrimary, textAlign: 'center', marginBottom: 4 },
  pageSub: { fontSize: 14, color: C.textSecondary, textAlign: 'center', marginBottom: 28 },

  section: {
    backgroundColor: C.surface, borderRadius: R.xl, padding: 20,
    marginBottom: 16, borderWidth: 1, borderColor: C.border, ...S.card,
  },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: C.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 16 },

  fieldGroup: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: C.textSecondary, marginBottom: 6 },
  required: { color: C.danger },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.surfaceAlt, borderRadius: R.md,
    borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 12,
  },
  inputWrapFocused: { borderColor: C.primary, backgroundColor: C.primaryLight },
  textAreaWrap: { alignItems: 'flex-start', paddingTop: 10 },
  inputIcon: { marginRight: 8 },
  inputInner: { flex: 1, fontSize: 15, color: C.textPrimary, paddingVertical: 12 },
  textAreaInner: { minHeight: 72, paddingVertical: 0 },
  eyeBtn: { padding: 4 },
  pickerWrap: { paddingHorizontal: 4 },
  picker: { flex: 1, color: C.textPrimary, height: 50 },

  entityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  entityBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 10, paddingHorizontal: 14, borderRadius: R.md,
    backgroundColor: C.surfaceAlt, borderWidth: 1.5, borderColor: C.border,
  },
  entityBtnActive: { backgroundColor: C.primaryLight, borderColor: C.primary },
  entityBtnText: { fontSize: 13, fontWeight: '600', color: C.textSecondary },
  entityBtnTextActive: { color: C.primary },

  btn: {
    backgroundColor: C.primary, borderRadius: R.lg,
    paddingVertical: 16, alignItems: 'center', marginTop: 8, ...S.btn,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  loginRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
  loginText: { fontSize: 14, color: C.textSecondary },
  loginLink: { fontSize: 14, color: C.primary, fontWeight: '700' },
  footer: { textAlign: 'center', color: C.textMuted, fontSize: 13, marginTop: 20 },

  dealerHint: { fontSize: 12, color: C.textMuted, marginBottom: 10, marginTop: -2 },
  dealerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dealerBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 8, paddingHorizontal: 12, borderRadius: R.md,
    backgroundColor: C.surfaceAlt, borderWidth: 1.5, borderColor: C.border,
  },
  dealerBtnText: { fontSize: 12, fontWeight: '600', color: C.textSecondary },


});
