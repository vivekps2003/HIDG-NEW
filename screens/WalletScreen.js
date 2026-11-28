import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, StatusBar, ActivityIndicator, RefreshControl,
  Alert, TextInput, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, addDoc, serverTimestamp, updateDoc, increment } from 'firebase/firestore';
import { C, S, R } from '../theme';

export default function WalletScreen({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [showAddMoney, setShowAddMoney] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [amount, setAmount] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchWalletData();
  }, []);

  const fetchWalletData = async () => {
    try {
      // Get wallet balance
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        setBalance(userDoc.data().walletBalance || 0);
      }

      // Get transactions - simplified query without orderBy to avoid index requirement
      const txQuery = query(
        collection(db, 'walletTransactions'),
        where('userId', '==', auth.currentUser.uid)
      );
      const txSnap = await getDocs(txQuery);
      const txList = txSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      // Sort transactions client-side by createdAt descending
      txList.sort((a, b) => {
        const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
        const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        return timeB - timeA;
      });
      
      setTransactions(txList);
    } catch (error) {
      console.error('Failed to fetch wallet data:', error);
      Alert.alert('Error', 'Failed to load wallet data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchWalletData();
  };

  const handleAddMoney = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid amount');
      return;
    }

    if (amt < 100) {
      Alert.alert('Minimum Amount', 'Minimum amount to add is ₹100');
      return;
    }

    Alert.alert(
      'Add Money',
      `Add ₹${amt} to your wallet?\n\nNote: This is a demo. In production, integrate payment gateway.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add',
          onPress: async () => {
            setProcessing(true);
            try {
              // Update balance
              await updateDoc(doc(db, 'users', auth.currentUser.uid), {
                walletBalance: increment(amt),
                updatedAt: serverTimestamp(),
              });

              // Create transaction
              await addDoc(collection(db, 'walletTransactions'), {
                userId: auth.currentUser.uid,
                amount: amt,
                type: 'credit',
                description: 'Money added to wallet',
                orderId: null,
                createdAt: serverTimestamp(),
              });

              setShowAddMoney(false);
              setAmount('');
              Alert.alert('Success', `₹${amt} added to your wallet`);
              fetchWalletData();
            } catch (error) {
              Alert.alert('Error', 'Failed to add money');
            } finally {
              setProcessing(false);
            }
          },
        },
      ]
    );
  };

  const handleWithdraw = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid amount');
      return;
    }

    if (amt > balance) {
      Alert.alert('Insufficient Balance', 'You do not have enough balance');
      return;
    }

    if (amt < 500) {
      Alert.alert('Minimum Withdrawal', 'Minimum withdrawal amount is ₹500');
      return;
    }

    Alert.alert(
      'Withdraw Money',
      `Withdraw ₹${amt} from your wallet?\n\nMoney will be transferred to your registered bank account within 2-3 business days.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Withdraw',
          onPress: async () => {
            setProcessing(true);
            try {
              // Deduct balance
              await updateDoc(doc(db, 'users', auth.currentUser.uid), {
                walletBalance: increment(-amt),
                updatedAt: serverTimestamp(),
              });

              // Create transaction
              await addDoc(collection(db, 'walletTransactions'), {
                userId: auth.currentUser.uid,
                amount: -amt,
                type: 'debit',
                description: 'Withdrawal to bank account',
                orderId: null,
                createdAt: serverTimestamp(),
              });

              setShowWithdraw(false);
              setAmount('');
              Alert.alert('Success', `Withdrawal request for ₹${amt} submitted`);
              fetchWalletData();
            } catch (error) {
              Alert.alert('Error', 'Failed to process withdrawal');
            } finally {
              setProcessing(false);
            }
          },
        },
      ]
    );
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + 
           ' ' + date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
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

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={26} color={C.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Wallet</Text>
        <TouchableOpacity onPress={handleRefresh}>
          <Ionicons name="refresh" size={24} color={C.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[C.primary]} />}
      >
        {/* Balance Card */}
        <View style={styles.balanceCard}>
          <View style={styles.balanceIcon}>
            <Ionicons name="wallet" size={32} color="#fff" />
          </View>
          <Text style={styles.balanceLabel}>Available Balance</Text>
          <Text style={styles.balanceValue}>₹{balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
          
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionBtn} onPress={() => setShowAddMoney(true)}>
              <Ionicons name="add-circle" size={20} color="#fff" />
              <Text style={styles.actionBtnText}>Add Money</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionBtn, styles.actionBtnSecondary]} onPress={() => setShowWithdraw(true)}>
              <Ionicons name="arrow-up-circle" size={20} color={C.primary} />
              <Text style={[styles.actionBtnText, { color: C.primary }]}>Withdraw</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Transactions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Transactions</Text>
          {transactions.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="receipt-outline" size={48} color={C.textMuted} />
              <Text style={styles.emptyText}>No transactions yet</Text>
            </View>
          ) : (
            transactions.map((tx) => (
              <TouchableOpacity
                key={tx.id}
                style={styles.txCard}
                onPress={() => {
                  if (tx.orderId) {
                    // Navigate to order details if order exists
                    Alert.alert('Order', `Order ID: ${tx.orderId.slice(-6).toUpperCase()}`);
                  }
                }}
              >
                <View style={[styles.txIcon, { backgroundColor: tx.type === 'credit' ? C.successLight : C.dangerLight }]}>
                  <Ionicons
                    name={tx.type === 'credit' ? 'arrow-down' : 'arrow-up'}
                    size={20}
                    color={tx.type === 'credit' ? C.success : C.danger}
                  />
                </View>
                <View style={styles.txDetails}>
                  <Text style={styles.txDesc}>{tx.description}</Text>
                  <Text style={styles.txDate}>{formatDate(tx.createdAt)}</Text>
                  {tx.orderId && (
                    <Text style={styles.txOrderId}>Order #{tx.orderId.slice(-6).toUpperCase()}</Text>
                  )}
                </View>
                <Text style={[styles.txAmount, { color: tx.type === 'credit' ? C.success : C.danger }]}>
                  {tx.type === 'credit' ? '+' : '-'}₹{Math.abs(tx.amount).toLocaleString('en-IN')}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>

      {/* Add Money Modal */}
      <Modal visible={showAddMoney} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Money</Text>
              <TouchableOpacity onPress={() => { setShowAddMoney(false); setAmount(''); }}>
                <Ionicons name="close" size={24} color={C.textPrimary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalDesc}>Enter amount to add to your wallet</Text>
            <View style={styles.inputWrap}>
              <Text style={styles.inputPrefix}>₹</Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={C.textMuted}
              />
            </View>
            <Text style={styles.inputNote}>Minimum: ₹100</Text>
            <TouchableOpacity
              style={[styles.modalBtn, processing && { opacity: 0.6 }]}
              onPress={handleAddMoney}
              disabled={processing}
            >
              {processing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.modalBtnText}>Add Money</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Withdraw Modal */}
      <Modal visible={showWithdraw} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Withdraw Money</Text>
              <TouchableOpacity onPress={() => { setShowWithdraw(false); setAmount(''); }}>
                <Ionicons name="close" size={24} color={C.textPrimary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalDesc}>Available Balance: ₹{balance.toLocaleString('en-IN')}</Text>
            <View style={styles.inputWrap}>
              <Text style={styles.inputPrefix}>₹</Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={C.textMuted}
              />
            </View>
            <Text style={styles.inputNote}>Minimum: ₹500 | Processing time: 2-3 business days</Text>
            <TouchableOpacity
              style={[styles.modalBtn, processing && { opacity: 0.6 }]}
              onPress={handleWithdraw}
              disabled={processing}
            >
              {processing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.modalBtnText}>Withdraw</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16, backgroundColor: C.surface,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: C.textPrimary },
  content: { padding: 16, paddingBottom: 40 },

  balanceCard: {
    backgroundColor: C.primary, borderRadius: R.xl, padding: 24,
    alignItems: 'center', marginBottom: 20, ...S.card,
  },
  balanceIcon: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  balanceLabel: { fontSize: 13, color: 'rgba(255,255,255,0.8)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  balanceValue: { fontSize: 42, fontWeight: '900', color: '#fff', marginVertical: 8 },
  actionRow: { flexDirection: 'row', gap: 12, marginTop: 20, width: '100%' },
  actionBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: R.md, paddingVertical: 12,
  },
  actionBtnSecondary: { backgroundColor: '#fff' },
  actionBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: C.textPrimary, marginBottom: 12 },
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { fontSize: 14, color: C.textMuted, marginTop: 12 },

  txCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface,
    borderRadius: R.lg, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.border,
  },
  txIcon: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  txDetails: { flex: 1 },
  txDesc: { fontSize: 14, fontWeight: '600', color: C.textPrimary, marginBottom: 2 },
  txDate: { fontSize: 11, color: C.textMuted },
  txOrderId: { fontSize: 11, color: C.primary, marginTop: 2, fontWeight: '600' },
  txAmount: { fontSize: 16, fontWeight: '800' },

  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: C.surface, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl,
    padding: 24, paddingBottom: 40,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: C.textPrimary },
  modalDesc: { fontSize: 13, color: C.textMuted, marginBottom: 20 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: C.surfaceAlt,
    borderRadius: R.md, borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 16,
  },
  inputPrefix: { fontSize: 24, fontWeight: '700', color: C.textPrimary, marginRight: 8 },
  input: { flex: 1, fontSize: 24, fontWeight: '700', color: C.textPrimary, paddingVertical: 14 },
  inputNote: { fontSize: 11, color: C.textMuted, marginTop: 8, marginBottom: 20 },
  modalBtn: {
    backgroundColor: C.primary, borderRadius: R.md, paddingVertical: 16,
    alignItems: 'center', ...S.btn,
  },
  modalBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
