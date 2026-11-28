import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, StatusBar, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { C, S, R } from '../theme';

const ENTITY_TYPES = [
  { value: 'individual', label: 'Individual', icon: 'person-outline' },
  { value: 'shop', label: 'Shop', icon: 'storefront-outline' },
  { value: 'mall', label: 'Mall', icon: 'business-outline' },
  { value: 'supermarket', label: 'Supermarket', icon: 'cart-outline' },
  { value: 'industry', label: 'Industry', icon: 'construct-outline' },
  { value: 'scrap_center', label: 'Scrap Center', icon: 'layers-outline' },
  { value: 'agency', label: 'Agency', icon: 'briefcase-outline' },
  { value: 'pickup_agent', label: 'Pickup Agent', icon: 'bicycle-outline' },
  { value: 'admin', label: 'Admin', icon: 'shield-checkmark-outline' },
];

export default function EntityTypeFixScreen({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    fetchUserData();
  }, []);

  const fetchUserData = async () => {
    try {
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        setUserData({ id: userDoc.id, ...userDoc.data() });
      }
    } catch (error) {
      console.error('Failed to fetch user data:', error);
      Alert.alert('Error', 'Failed to load user data');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateEntityType = async (newEntityType) => {
    Alert.alert(
      'Update Entity Type',
      `Change entity type to "${ENTITY_TYPES.find(e => e.value === newEntityType)?.label}"?\n\nThis will change how you login and which features you can access.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Update',
          onPress: async () => {
            setUpdating(true);
            try {
              await updateDoc(doc(db, 'users', auth.currentUser.uid), {
                entityType: newEntityType,
              });
              Alert.alert(
                'Success',
                'Entity type updated! Please logout and login again for changes to take effect.',
                [
                  {
                    text: 'Logout Now',
                    onPress: () => {
                      auth.signOut();
                      navigation.replace('Login');
                    },
                  },
                ]
              );
              fetchUserData();
            } catch (error) {
              Alert.alert('Error', 'Failed to update entity type');
            } finally {
              setUpdating(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={C.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const currentEntity = ENTITY_TYPES.find(e => e.value === userData?.entityType);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={26} color={C.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Fix Entity Type</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.warningCard}>
          <Ionicons name="warning" size={32} color={C.warning} />
          <Text style={styles.warningTitle}>Debug Tool</Text>
          <Text style={styles.warningText}>
            Use this only if you're logging in as the wrong user type. This will change your account type.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Current Account Info</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Name:</Text>
            <Text style={styles.infoValue}>{userData?.name}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email:</Text>
            <Text style={styles.infoValue}>{userData?.email}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Current Type:</Text>
            <View style={styles.currentTypeBadge}>
              <Ionicons name={currentEntity?.icon} size={16} color={C.primary} />
              <Text style={styles.currentTypeText}>{currentEntity?.label}</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Change Entity Type</Text>
          <Text style={styles.cardDesc}>Select the correct account type:</Text>
          
          {ENTITY_TYPES.map((entity) => (
            <TouchableOpacity
              key={entity.value}
              style={[
                styles.entityBtn,
                userData?.entityType === entity.value && styles.entityBtnActive,
              ]}
              onPress={() => handleUpdateEntityType(entity.value)}
              disabled={updating || userData?.entityType === entity.value}
            >
              <View style={styles.entityLeft}>
                <Ionicons
                  name={entity.icon}
                  size={24}
                  color={userData?.entityType === entity.value ? C.primary : C.textMuted}
                />
                <Text
                  style={[
                    styles.entityLabel,
                    userData?.entityType === entity.value && styles.entityLabelActive,
                  ]}
                >
                  {entity.label}
                </Text>
              </View>
              {userData?.entityType === entity.value && (
                <Ionicons name="checkmark-circle" size={24} color={C.success} />
              )}
            </TouchableOpacity>
          ))}
        </View>

        {updating && (
          <View style={styles.updatingOverlay}>
            <ActivityIndicator size="large" color={C.primary} />
            <Text style={styles.updatingText}>Updating...</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: C.textPrimary },
  content: { padding: 16, paddingBottom: 40 },

  warningCard: {
    backgroundColor: C.warningLight,
    borderRadius: R.xl,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: C.warningBorder,
  },
  warningTitle: { fontSize: 18, fontWeight: '800', color: C.warning, marginTop: 12, marginBottom: 8 },
  warningText: { fontSize: 14, color: C.textSecondary, textAlign: 'center', lineHeight: 20 },

  card: {
    backgroundColor: C.surface,
    borderRadius: R.xl,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.border,
    ...S.card,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: C.textPrimary, marginBottom: 12 },
  cardDesc: { fontSize: 13, color: C.textMuted, marginBottom: 16 },

  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  infoLabel: { fontSize: 14, color: C.textMuted },
  infoValue: { fontSize: 14, fontWeight: '600', color: C.textPrimary },
  currentTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.primary,
  },
  currentTypeText: { fontSize: 14, fontWeight: '700', color: C.primary },

  entityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.surfaceAlt,
    borderRadius: R.lg,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  entityBtnActive: { backgroundColor: C.primaryLight, borderColor: C.primary, borderWidth: 2 },
  entityLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  entityLabel: { fontSize: 15, fontWeight: '600', color: C.textPrimary },
  entityLabelActive: { color: C.primary, fontWeight: '700' },

  updatingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  updatingText: { color: '#fff', fontSize: 16, fontWeight: '600', marginTop: 12 },
});
