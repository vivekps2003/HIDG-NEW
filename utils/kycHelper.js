import { Alert } from 'react-native';
import { auth, db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';

/**
 * Check if user has completed and approved KYC
 * @returns {Promise<Object>} { isVerified: boolean, status: string, message: string }
 */
export const checkKYCStatus = async () => {
  try {
    const userId = auth.currentUser?.uid;
    if (!userId) {
      return {
        isVerified: false,
        status: 'not_logged_in',
        message: 'Please login to continue',
      };
    }

    const userDoc = await getDoc(doc(db, 'users', userId));
    if (!userDoc.exists()) {
      return {
        isVerified: false,
        status: 'user_not_found',
        message: 'User not found',
      };
    }

    const userData = userDoc.data();
    const kycStatus = userData.kycStatus || 'not_submitted';

    switch (kycStatus) {
      case 'approved':
        return {
          isVerified: true,
          status: 'approved',
          message: 'KYC verified',
        };
      case 'pending':
        return {
          isVerified: false,
          status: 'pending',
          message: 'Your KYC is under review. Please wait for admin approval.',
        };
      case 'rejected':
        return {
          isVerified: false,
          status: 'rejected',
          message: 'Your KYC was rejected. Please resubmit with correct documents.',
        };
      default:
        return {
          isVerified: false,
          status: 'not_submitted',
          message: 'Please complete KYC verification to access this feature.',
        };
    }
  } catch (error) {
    console.error('Error checking KYC status:', error);
    return {
      isVerified: false,
      status: 'error',
      message: 'Error checking KYC status',
    };
  }
};

/**
 * Verify KYC before allowing access to a feature
 * Shows alert and navigates to KYC screen if not verified
 * @param {Object} navigation - React Navigation object
 * @param {Function} onSuccess - Callback to execute if KYC is verified
 * @returns {Promise<boolean>} true if verified, false otherwise
 */
export const verifyKYCAccess = async (navigation, onSuccess) => {
  const kycCheck = await checkKYCStatus();

  if (kycCheck.isVerified) {
    if (onSuccess) onSuccess();
    return true;
  }

  // Show appropriate alert based on KYC status
  if (kycCheck.status === 'pending') {
    Alert.alert(
      'KYC Under Review',
      kycCheck.message,
      [{ text: 'OK' }]
    );
  } else if (kycCheck.status === 'rejected') {
    Alert.alert(
      'KYC Rejected',
      kycCheck.message,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Resubmit KYC',
          onPress: () => navigation.navigate('KYCVerification'),
        },
      ]
    );
  } else {
    Alert.alert(
      'KYC Required',
      kycCheck.message,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Complete KYC',
          onPress: () => navigation.navigate('KYCStatus'),
        },
      ]
    );
  }

  return false;
};

/**
 * Get KYC status badge info for UI display
 * @param {string} status - KYC status (approved/pending/rejected/not_submitted)
 * @returns {Object} { icon, text, color }
 */
export const getKYCBadgeInfo = (status) => {
  switch (status) {
    case 'approved':
      return { icon: '✅', text: 'Verified', color: '#4CAF50' };
    case 'pending':
      return { icon: '⏳', text: 'Pending', color: '#FF9800' };
    case 'rejected':
      return { icon: '❌', text: 'Rejected', color: '#F44336' };
    default:
      return { icon: '⚠️', text: 'Not Verified', color: '#9E9E9E' };
  }
};

/**
 * Check if user can perform specific actions based on role and KYC
 * @param {string} action - Action to check (create_order, submit_offer, manage_users)
 * @returns {Promise<boolean>}
 */
export const canPerformAction = async (action) => {
  try {
    const userId = auth.currentUser?.uid;
    if (!userId) return false;

    const userDoc = await getDoc(doc(db, 'users', userId));
    if (!userDoc.exists()) return false;

    const userData = userDoc.data();
    const kycStatus = userData.kycStatus || 'not_submitted';
    const userRole = userData.role;

    // Admin can perform actions even without KYC (for initial setup)
    if (userRole === 'admin' && action === 'manage_users') {
      return true;
    }

    // All other actions require approved KYC
    if (kycStatus !== 'approved') {
      return false;
    }

    // Check role-specific permissions
    switch (action) {
      case 'create_order':
        return userRole === 'seller';
      case 'submit_offer':
        return userRole === 'pickup';
      case 'accept_offer':
        return userRole === 'seller';
      case 'pickup_order':
        return userRole === 'pickup';
      case 'manage_users':
      case 'manage_orders':
      case 'manage_complaints':
        return userRole === 'admin';
      default:
        return false;
    }
  } catch (error) {
    console.error('Error checking action permission:', error);
    return false;
  }
};
