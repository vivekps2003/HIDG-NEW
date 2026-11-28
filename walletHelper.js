import { db } from './firebase';
import { doc, updateDoc, serverTimestamp, collection, addDoc, getDoc, setDoc, runTransaction, query, where, getDocs } from 'firebase/firestore';

// Platform fee configuration
const PLATFORM_FEE_CONFIG_DOC = doc(db, 'config', 'platformFee');
const SETTINGS_DOC = doc(db, 'config', 'settings');

/**
 * Check if wallet/payment system is enabled by admin
 */
export const isWalletEnabled = async () => {
  try {
    const snap = await getDoc(SETTINGS_DOC);
    if (!snap.exists()) return false;
    return snap.data().walletEnabled === true;
  } catch (e) {
    return false;
  }
};

/**
 * Toggle wallet enabled/disabled (admin only)
 */
export const setWalletEnabled = async (enabled) => {
  await setDoc(SETTINGS_DOC, { walletEnabled: enabled, updatedAt: new Date() }, { merge: true });
};

const DEFAULT_PLATFORM_FEE = {
  feeType: 'per_kg',
  feeValue: 2,
  minFee: 10,
};

/**
 * Charge a flat platform fee from agency wallet to admin wallet.
 * Called when agency ACCEPTS an order.
 * @param {string} agencyId
 * @param {string} orderId
 * @param {number} feeAmount - override fee (optional, reads from Firestore config if not provided)
 * @returns {{ success: boolean, fee: number, error?: string }}
 */
export const chargePlatformFee = async (agencyId, orderId, feeAmount = null) => {
  try {
    // Skip if wallet is disabled
    const walletOn = await isWalletEnabled();
    if (!walletOn) return { success: true, fee: 0, skipped: true };

    let fee = feeAmount;
    if (fee === null) {
      const snap = await getDoc(PLATFORM_FEE_CONFIG_DOC);
      if (snap.exists()) {
        const { feeType, feeValue, minFee } = snap.data();
        // Get order to calculate per_kg or percentage fee
        const orderSnap = await getDoc(doc(db, 'orders', orderId));
        const order = orderSnap.exists() ? orderSnap.data() : {};
        if (feeType === 'per_kg') {
          fee = feeValue * (order.totalKg || 1);
        } else if (feeType === 'percentage') {
          fee = (order.estimatedAmount || 0) * feeValue / 100;
        } else {
          fee = feeValue;
        }
        if (minFee) fee = Math.max(fee, minFee);
      }
      if (!fee) fee = 20;
    }

    // Deduct from agency wallet (atomic)
    const agencyRef = doc(db, 'users', agencyId);
    let agencyBalanceAfter = 0;
    await runTransaction(db, async (transaction) => {
      const agencySnap = await transaction.get(agencyRef);
      if (!agencySnap.exists()) throw new Error('Agency account not found');
      const currentBalance = agencySnap.data().walletBalance || 0;
      if (currentBalance < fee) throw new Error(`Insufficient wallet balance. Need ₹${fee}, have ₹${currentBalance}. Please top up your wallet.`);
      agencyBalanceAfter = currentBalance - fee;
      transaction.update(agencyRef, { walletBalance: agencyBalanceAfter, updatedAt: new Date() });
    });

    // Log debit transaction for agency
    await addDoc(collection(db, 'walletTransactions'), {
      userId: agencyId,
      amount: -fee,
      type: 'debit',
      description: `Platform fee for Order #${orderId.slice(-6).toUpperCase()}`,
      orderId,
      balanceAfter: agencyBalanceAfter,
      createdAt: serverTimestamp(),
    });

    // Credit admin wallet
    const adminQuery = query(collection(db, 'users'), where('role', '==', 'admin'));
    const adminSnap = await getDocs(adminQuery);
    if (!adminSnap.empty) {
      const adminId = adminSnap.docs[0].id;
      const adminRef = doc(db, 'users', adminId);
      let adminBalanceAfter = 0;
      await runTransaction(db, async (transaction) => {
        const adminDoc = await transaction.get(adminRef);
        adminBalanceAfter = (adminDoc.exists() ? adminDoc.data().walletBalance || 0 : 0) + fee;
        transaction.update(adminRef, { walletBalance: adminBalanceAfter, updatedAt: new Date() });
      });
      await addDoc(collection(db, 'walletTransactions'), {
        userId: adminId,
        amount: fee,
        type: 'credit',
        description: `Platform fee from Order #${orderId.slice(-6).toUpperCase()}`,
        orderId,
        balanceAfter: adminBalanceAfter,
        createdAt: serverTimestamp(),
      });
    }

    return { success: true, fee };
  } catch (error) {
    console.error('chargePlatformFee error:', error);
    return { success: false, fee: 0, error: error.message };
  }
};

/**
 * Initialize platform fee configuration in Firestore
 * Run this once when setting up the app or when admin creates config
 */
export const initializePlatformFee = async () => {
  try {
    const snap = await getDoc(PLATFORM_FEE_CONFIG_DOC);
    if (!snap.exists()) {
      await setDoc(PLATFORM_FEE_CONFIG_DOC, { ...DEFAULT_PLATFORM_FEE, updatedAt: serverTimestamp() });
      return true;
    }
    return false;
  } catch (e) {
    console.error('Error initializing platform fee:', e);
    return false;
  }
};

/**
 * Fetch platform fee config from Firestore
 * IMPORTANT: Ensure config/platformFee document exists before calling this
 */
const getPlatformFee = async (totalKg, estimatedAmount) => {
  try {
    const snap = await getDoc(PLATFORM_FEE_CONFIG_DOC);
    if (!snap.exists()) {
      return DEFAULT_PLATFORM_FEE.feeValue * totalKg;
    }
    const { feeType, feeValue, minFee } = snap.data();
    const raw = feeType === 'percentage'
      ? (estimatedAmount * feeValue) / 100
      : feeValue * totalKg;
    return minFee ? Math.max(raw, minFee) : raw;
  } catch (e) {
    console.error('getPlatformFee error:', e);
    return DEFAULT_PLATFORM_FEE.feeValue * totalKg;
  }
};

/**
 * Add money to user's wallet
 * @param {string} userId - User ID
 * @param {number} amount - Amount to add
 * @param {string} type - Transaction type (credit/debit)
 * @param {string} description - Transaction description
 * @param {string} orderId - Related order ID (optional)
 */
export const addToWallet = async (userId, amount, type, description, orderId = null) => {
  try {
    const userRef = doc(db, 'users', userId);
    let balanceAfter = 0;

    await runTransaction(db, async (transaction) => {
      const userSnap = await transaction.get(userRef);
      if (!userSnap.exists()) throw new Error('User not found');
      balanceAfter = (userSnap.data().walletBalance || 0) + amount;
      transaction.update(userRef, {
        walletBalance: balanceAfter,
        updatedAt: new Date(),
      });
    });

    await addDoc(collection(db, 'walletTransactions'), {
      userId,
      amount,
      type,
      description,
      orderId,
      balanceAfter,
      createdAt: serverTimestamp(),
    });

    return { success: true };
  } catch (error) {
    console.error('Wallet operation failed:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Deduct money from user's wallet
 * @param {string} userId - User ID
 * @param {number} amount - Amount to deduct
 * @param {string} description - Transaction description
 * @param {string} orderId - Related order ID (optional)
 */
export const deductFromWallet = async (userId, amount, description, orderId = null) => {
  try {
    const userRef = doc(db, 'users', userId);
    let balanceAfter = 0;

    await runTransaction(db, async (transaction) => {
      const userSnap = await transaction.get(userRef);
      if (!userSnap.exists()) throw new Error('User not found');
      const currentBalance = userSnap.data().walletBalance || 0;
      if (currentBalance < amount) throw new Error('Insufficient balance');
      balanceAfter = currentBalance - amount;
      transaction.update(userRef, {
        walletBalance: balanceAfter,
        updatedAt: new Date(),
      });
    });

    await addDoc(collection(db, 'walletTransactions'), {
      userId,
      amount: -amount,
      type: 'debit',
      description,
      orderId,
      balanceAfter,
      createdAt: serverTimestamp(),
    });

    return { success: true };
  } catch (error) {
    console.error('Wallet deduction failed:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Distribute payment after order completion
 * Agency pays total amount, system distributes to seller, pickup agent, and admin
 * @param {string} orderId - Order ID
 * @param {object} order - Order object with distribution details
 */
export const distributePayment = async (orderId, order) => {
  try {
    // Skip if wallet is disabled
    const walletOn = await isWalletEnabled();
    if (!walletOn) {
      await updateDoc(doc(db, 'orders', orderId), {
        'paymentDistribution.distributionStatus': 'skipped',
        status: 'completed',
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { success: true, skipped: true };
    }

    const {
      agencyId,
      sellerId,
      estimatedAmount,
      sellerNetAmount,
      adminCommission,
    } = order;

    // 1. Deduct full estimated amount from agency wallet
    const agencyDeduct = await deductFromWallet(
      agencyId,
      estimatedAmount,
      `Payment for Order #${orderId.slice(-6).toUpperCase()}`,
      orderId
    );
    if (!agencyDeduct.success) {
      return { success: false, error: 'Agency has insufficient wallet balance' };
    }

    // 2. Credit seller their net amount
    const sellerCredit = sellerNetAmount > 0 ? sellerNetAmount : estimatedAmount;
    await addToWallet(
      sellerId,
      sellerCredit,
      'credit',
      `Payment received for Order #${orderId.slice(-6).toUpperCase()}`,
      orderId
    );

    // 3. Credit admin the commission portion
    const actualAdminCommission = adminCommission > 0
      ? adminCommission
      : await getPlatformFee(order.totalKg, estimatedAmount);

    if (actualAdminCommission > 0) {
      const adminQuery = query(collection(db, 'users'), where('role', '==', 'admin'));
      const adminSnap = await getDocs(adminQuery);
      if (!adminSnap.empty) {
        const adminId = adminSnap.docs[0].id;
        await addToWallet(
          adminId,
          actualAdminCommission,
          'credit',
          `Platform commission for Order #${orderId.slice(-6).toUpperCase()}`,
          orderId
        );
      }
    }

    // 4. Mark order as completed
    await updateDoc(doc(db, 'orders', orderId), {
      'paymentDistribution.distributionStatus': 'completed',
      'paymentDistribution.distributedAt': serverTimestamp(),
      status: 'completed',
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return { success: true };
  } catch (error) {
    console.error('Payment distribution failed:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get wallet balance for a user
 * @param {string} userId - User ID
 */
export const getWalletBalance = async (userId) => {
  try {
    const userDoc = await getDoc(doc(db, 'users', userId));
    if (userDoc.exists()) {
      return userDoc.data().walletBalance || 0;
    }
    return 0;
  } catch (error) {
    console.error('Failed to get wallet balance:', error);
    return 0;
  }
};
