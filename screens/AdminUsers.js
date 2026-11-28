import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, StatusBar, ActivityIndicator, Alert,
  TextInput, RefreshControl, Switch, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { db } from '../firebase';
import { collection, getDocs, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { AD, ADS, ADR } from '../adminTheme';
import NotificationBell from '../components/NotificationBell';

const ROLE_TABS = ['All', 'Sellers', 'Agencies', 'Pickup', 'Scrap Center'];

const ROLE_CONFIG = {
  individual:   { label: 'Individual',    color: AD.info,    bg: AD.infoLight },
  shop:         { label: 'Shop',          color: AD.info,    bg: AD.infoLight },
  mall:         { label: 'Mall',          color: AD.info,    bg: AD.infoLight },
  supermarket:  { label: 'Supermarket',   color: AD.info,    bg: AD.infoLight },
  industry:     { label: 'Industry',      color: AD.info,    bg: AD.infoLight },
  agency:       { label: 'Agency',        color: AD.warning, bg: AD.warningLight },
  pickup_agent: { label: 'Pickup Agent',  color: AD.success, bg: AD.successLight },
  scrap_center: { label: 'Scrap Center',  color: AD.purple,  bg: AD.purpleLight },
};

export default function AdminUsers() {
  const navigation = useNavigation();
  const [users, setUsers] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('All');
  const [search, setSearch] = useState('');
  const [togglingId, setTogglingId] = useState(null);
  const [filterVisible, setFilterVisible] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, 'users'));
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      data.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setUsers(data);
    } catch (e) {
      Alert.alert('Error', 'Failed to load users.');
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchUsers().finally(() => setLoading(false));
  }, [fetchUsers]);

  useEffect(() => {
    let result = [...users];
    if (activeTab === 'Sellers') result = result.filter(u => ['individual', 'shop', 'mall', 'supermarket', 'industry'].includes(u.entityType));
    else if (activeTab === 'Agencies') result = result.filter(u => u.entityType === 'agency');
    else if (activeTab === 'Pickup') result = result.filter(u => u.entityType === 'pickup_agent');
    else if (activeTab === 'Scrap Center') result = result.filter(u => u.entityType === 'scrap_center');
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(u => u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q) || u.businessName?.toLowerCase().includes(q) || u.phone?.includes(q));
    }
    setFiltered(result);
  }, [users, activeTab, search]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchUsers();
    setRefreshing(false);
  }, [fetchUsers]);

  const toggleActive = async (user) => {
    setTogglingId(user.id);
    try {
      await updateDoc(doc(db, 'users', user.id), { isActive: !user.isActive, updatedAt: serverTimestamp() });
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, isActive: !u.isActive } : u));
    } catch { Alert.alert('Error', 'Could not update status.'); }
    finally { setTogglingId(null); }
  };

  const deleteUser = (user) => {
    Alert.alert(
      'Delete User',
      `Delete "${user.name || user.email}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'users', user.id));
              setUsers(prev => prev.filter(u => u.id !== user.id));
            } catch { Alert.alert('Error', 'Could not delete user.'); }
          },
        },
      ]
    );
  };

  const fmt = (ts) => ts?.toDate?.()?.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) ?? '—';

  if (loading) return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={AD.bg} />
      <View style={styles.centered}><ActivityIndicator size="large" color={AD.primary} /></View>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={AD.bg} />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Users</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{filtered.length}</Text>
          </View>
        </View>
        <NotificationBell navigation={navigation} iconColor={AD.textPrimary} iconSize={22} />
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={18} color={AD.textMuted} />
        <TextInput 
          style={styles.searchInput} 
          value={search} 
          onChangeText={setSearch} 
          placeholder="Search name, email, phone..." 
          placeholderTextColor={AD.textMuted} 
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} style={styles.clearBtn}>
            <Ionicons name="close-circle" size={18} color={AD.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Button */}
      <View style={styles.filterRow}>
        <TouchableOpacity 
          style={styles.filterBtn} 
          onPress={() => setFilterVisible(true)}
          activeOpacity={0.7}
        >
          <Ionicons name="funnel-outline" size={16} color={AD.primary} />
          <Text style={styles.filterBtnText}>{activeTab}</Text>
          <Ionicons name="chevron-down" size={16} color={AD.primary} />
        </TouchableOpacity>
      </View>

      {/* Filter Modal */}
      <Modal
        visible={filterVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterVisible(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setFilterVisible(false)}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filter by Role</Text>
              <TouchableOpacity onPress={() => setFilterVisible(false)}>
                <Ionicons name="close" size={24} color={AD.textPrimary} />
              </TouchableOpacity>
            </View>
            {ROLE_TABS.map(tab => (
              <TouchableOpacity
                key={tab}
                style={[styles.filterOption, activeTab === tab && styles.filterOptionActive]}
                onPress={() => {
                  setActiveTab(tab);
                  setFilterVisible(false);
                }}
                activeOpacity={0.7}
              >
                <Text style={[styles.filterOptionText, activeTab === tab && styles.filterOptionTextActive]}>
                  {tab}
                </Text>
                {activeTab === tab && (
                  <Ionicons name="checkmark" size={20} color={AD.primary} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* User List */}
      <ScrollView
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AD.primary} colors={[AD.primary]} />}
        showsVerticalScrollIndicator={false}
      >
        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <View style={styles.emptyIcon}>
              <Ionicons name="people-outline" size={48} color={AD.textMuted} />
            </View>
            <Text style={styles.emptyTitle}>No users found</Text>
            <Text style={styles.emptySub}>Try adjusting your filters or search</Text>
          </View>
        ) : (
          filtered.map(user => {
            const rc = ROLE_CONFIG[user.entityType] || { label: user.entityType, color: AD.textMuted, bg: AD.surfaceAlt };
            return (
              <View key={user.id} style={styles.card}>
                {/* User Header */}
                <View style={styles.cardHeader}>
                  <View style={[styles.avatar, { backgroundColor: rc.bg }]}>
                    <Text style={[styles.avatarText, { color: rc.color }]}>
                      {(user.name || user.email || 'U').charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.userInfo}>
                    <View style={styles.userNameRow}>
                      <Text style={styles.userName} numberOfLines={1}>
                        {user.name || 'No name'}
                      </Text>
                      <View style={[styles.roleBadge, { backgroundColor: rc.bg }]}>
                        <Text style={[styles.roleText, { color: rc.color }]}>{rc.label}</Text>
                      </View>
                    </View>
                    
                    <View style={styles.userDetails}>
                      <View style={styles.detailRow}>
                        <Ionicons name="mail-outline" size={12} color={AD.textMuted} />
                        <Text style={styles.detailText} numberOfLines={1}>{user.email}</Text>
                      </View>
                      
                      {user.phone && (
                        <View style={styles.detailRow}>
                          <Ionicons name="call-outline" size={12} color={AD.textMuted} />
                          <Text style={styles.detailText}>{user.phone}</Text>
                        </View>
                      )}
                      
                      {user.businessName && (
                        <View style={styles.detailRow}>
                          <Ionicons name="business-outline" size={12} color={AD.textMuted} />
                          <Text style={styles.detailText} numberOfLines={1}>{user.businessName}</Text>
                        </View>
                      )}
                      
                      <View style={styles.detailRow}>
                        <Ionicons name="calendar-outline" size={12} color={AD.textMuted} />
                        <Text style={styles.detailText}>Joined {fmt(user.createdAt)}</Text>
                      </View>
                    </View>
                  </View>
                </View>

                {/* KYC Status */}
                {user.kycStatus && (
                  <View style={styles.kycSection}>
                    <View style={[styles.kycBadge, {
                      backgroundColor: user.kycStatus === 'approved' ? AD.successLight : user.kycStatus === 'pending' ? AD.warningLight : AD.dangerLight,
                      borderColor: user.kycStatus === 'approved' ? AD.successBorder : user.kycStatus === 'pending' ? AD.warningBorder : AD.dangerBorder,
                    }]}>
                      <Ionicons 
                        name={user.kycStatus === 'approved' ? 'shield-checkmark' : user.kycStatus === 'pending' ? 'time' : 'shield-outline'} 
                        size={12} 
                        color={user.kycStatus === 'approved' ? AD.success : user.kycStatus === 'pending' ? AD.warning : AD.danger} 
                      />
                      <Text style={[styles.kycBadgeText, { 
                        color: user.kycStatus === 'approved' ? AD.success : user.kycStatus === 'pending' ? AD.warning : AD.danger 
                      }]}>
                        KYC {user.kycStatus.replace('_', ' ').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Actions */}
                <View style={styles.cardActions}>
                  {user.isActive !== undefined && (
                    <View style={styles.statusToggle}>
                      <View style={styles.statusInfo}>
                        <Ionicons 
                          name={user.isActive ? 'checkmark-circle' : 'close-circle'} 
                          size={16} 
                          color={user.isActive ? AD.success : AD.textMuted} 
                        />
                        <Text style={[styles.statusText, { color: user.isActive ? AD.success : AD.textMuted }]}>
                          {user.isActive ? 'Active' : 'Inactive'}
                        </Text>
                      </View>
                      <Switch
                        value={user.isActive}
                        onValueChange={() => toggleActive(user)}
                        disabled={togglingId === user.id}
                        trackColor={{ false: '#E5E7EB', true: AD.success + '40' }}
                        thumbColor={user.isActive ? AD.success : '#9CA3AF'}
                        ios_backgroundColor="#E5E7EB"
                      />
                    </View>
                  )}
                  
                  <TouchableOpacity 
                    style={styles.deleteBtn} 
                    onPress={() => deleteUser(user)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="trash-outline" size={16} color={AD.danger} />
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
        <View style={{ height: 80 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AD.bg },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingHorizontal: 20, 
    paddingTop: 16, 
    paddingBottom: 14, 
    backgroundColor: AD.surface, 
    borderBottomWidth: 1, 
    borderBottomColor: AD.border,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: AD.textPrimary },
  countBadge: { 
    backgroundColor: AD.primaryLight, 
    borderRadius: 16, 
    paddingHorizontal: 10, 
    paddingVertical: 4, 
    borderWidth: 1, 
    borderColor: AD.primary + '30',
    minWidth: 32,
    alignItems: 'center',
  },
  countText: { color: AD.primary, fontSize: 13, fontWeight: '800' },

  searchWrap: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: AD.surface, 
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 12,
    borderRadius: ADR.lg, 
    paddingHorizontal: 16, 
    paddingVertical: 12, 
    borderWidth: 1, 
    borderColor: AD.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 15, color: AD.textPrimary },
  clearBtn: { padding: 4 },

  filterRow: { 
    paddingHorizontal: 16, 
    paddingVertical: 12, 
    backgroundColor: AD.surface,
    borderBottomWidth: 1,
    borderBottomColor: AD.border,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: AD.primaryLight,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: ADR.lg,
    borderWidth: 1.5,
    borderColor: AD.primary + '40',
    alignSelf: 'flex-start',
  },
  filterBtnText: {
    color: AD.primary,
    fontSize: 14,
    fontWeight: '700',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: AD.surface,
    borderRadius: ADR.xl,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: AD.border,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: AD.textPrimary,
  },
  filterOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: AD.border,
  },
  filterOptionActive: {
    backgroundColor: AD.primaryLight,
  },
  filterOptionText: {
    fontSize: 15,
    fontWeight: '600',
    color: AD.textSecondary,
  },
  filterOptionTextActive: {
    color: AD.primary,
    fontWeight: '700',
  },

  list: { padding: 16, paddingBottom: 40 },
  emptyBox: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 40 },
  emptyIcon: { 
    width: 80, 
    height: 80, 
    borderRadius: 40, 
    backgroundColor: AD.primaryLight, 
    alignItems: 'center', 
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: AD.textPrimary, marginBottom: 8 },
  emptySub: { fontSize: 14, color: AD.textMuted, textAlign: 'center' },

  card: { 
    backgroundColor: AD.surface, 
    borderRadius: ADR.xl, 
    padding: 16, 
    borderWidth: 1, 
    borderColor: AD.border, 
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: { flexDirection: 'row', gap: 14, marginBottom: 14 },
  avatar: { 
    width: 52, 
    height: 52, 
    borderRadius: 26, 
    alignItems: 'center', 
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: AD.border,
  },
  avatarText: { fontSize: 22, fontWeight: '800' },
  
  userInfo: { flex: 1 },
  userNameRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  userName: { fontSize: 16, fontWeight: '700', color: AD.textPrimary, flex: 1 },
  roleBadge: { 
    paddingHorizontal: 10, 
    paddingVertical: 4, 
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AD.border,
  },
  roleText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  
  userDetails: { gap: 6 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { fontSize: 13, color: AD.textSecondary, flex: 1 },

  kycSection: { 
    marginBottom: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: AD.border,
  },
  kycBadge: { 
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12, 
    paddingVertical: 6, 
    borderRadius: 16, 
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  kycBadgeText: { fontSize: 12, fontWeight: '700' },

  cardActions: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: AD.border,
    gap: 12,
  },
  statusToggle: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  statusInfo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusText: { fontSize: 14, fontWeight: '600' },
  deleteBtn: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 6, 
    backgroundColor: AD.dangerLight, 
    borderRadius: ADR.md, 
    paddingHorizontal: 14, 
    paddingVertical: 9, 
    borderWidth: 1, 
    borderColor: AD.dangerBorder,
  },
  deleteBtnText: { color: AD.danger, fontSize: 14, fontWeight: '700' },
});
