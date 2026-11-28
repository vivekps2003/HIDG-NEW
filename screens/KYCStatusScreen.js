import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { auth, db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';

export default function KYCStatusScreen({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [kycStatus, setKycStatus] = useState(null);
  const [kycData, setKycData] = useState(null);
  const [userRole, setUserRole] = useState('');

  useEffect(() => {
    fetchKYCStatus();
  }, []);

  const fetchKYCStatus = async () => {
    try {
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setKycStatus(data.kycStatus || 'not_submitted');
        setKycData(data.kycData || null);
        setUserRole(data.role || '');
      }
    } catch (error) {
      console.error('Error fetching KYC status:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusInfo = () => {
    switch (kycStatus) {
      case 'approved':
        return {
          icon: '✅',
          title: 'KYC Verified',
          message: 'Your KYC has been verified successfully. You can now access all features.',
          color: '#4CAF50',
          showButton: false,
        };
      case 'pending':
        return {
          icon: '⏳',
          title: 'KYC Under Review',
          message: 'Your KYC documents are under review. Admin will verify within 24-48 hours.',
          color: '#FF9800',
          showButton: false,
        };
      case 'rejected':
        return {
          icon: '❌',
          title: 'KYC Rejected',
          message: 'Your KYC was rejected. Please resubmit with correct documents.',
          color: '#F44336',
          showButton: true,
          buttonText: 'Resubmit KYC',
        };
      default:
        return {
          icon: '📋',
          title: 'KYC Not Submitted',
          message: 'Please complete KYC verification to access all features.',
          color: '#2196F3',
          showButton: true,
          buttonText: 'Submit KYC',
        };
    }
  };

  const getRoleMessage = () => {
    switch (userRole) {
      case 'seller':
        return 'Complete KYC to create and sell scrap orders';
      case 'pickup':
        return 'Complete KYC to bid on orders and pickup scrap';
      case 'admin':
        return 'Complete KYC to manage platform operations';
      default:
        return 'Complete KYC to access platform features';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  const statusInfo = getStatusInfo();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        <View style={[styles.statusCard, { borderColor: statusInfo.color }]}>
          <Text style={styles.statusIcon}>{statusInfo.icon}</Text>
          <Text style={[styles.statusTitle, { color: statusInfo.color }]}>
            {statusInfo.title}
          </Text>
          <Text style={styles.statusMessage}>{statusInfo.message}</Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Why KYC is Required?</Text>
          <Text style={styles.infoText}>
            • Ensures platform security and trust{'\n'}
            • Prevents fraud and fake accounts{'\n'}
            • Complies with legal regulations{'\n'}
            • Protects all users in transactions{'\n'}
            • {getRoleMessage()}
          </Text>
        </View>

        {kycData && (
          <View style={styles.detailsCard}>
            <Text style={styles.detailsTitle}>Submitted Details</Text>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Name:</Text>
              <Text style={styles.detailValue}>{kycData.fullName}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Document:</Text>
              <Text style={styles.detailValue}>{kycData.documentType}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>City:</Text>
              <Text style={styles.detailValue}>{kycData.city}, {kycData.state}</Text>
            </View>
          </View>
        )}

        {statusInfo.showButton && (
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: statusInfo.color }]}
            onPress={() => navigation.navigate('KYCVerification')}
          >
            <Text style={styles.actionButtonText}>{statusInfo.buttonText}</Text>
          </TouchableOpacity>
        )}

        {kycStatus === 'pending' && (
          <View style={styles.waitingCard}>
            <Text style={styles.waitingText}>
              ⏰ Please wait while admin reviews your documents. You will be notified once verified.
            </Text>
          </View>
        )}

        {kycStatus === 'approved' && (
          <TouchableOpacity
            style={styles.continueButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.continueButtonText}>Continue to App</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  content: {
    padding: 20,
  },
  statusCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 30,
    alignItems: 'center',
    borderWidth: 2,
    marginBottom: 20,
  },
  statusIcon: {
    fontSize: 60,
    marginBottom: 15,
  },
  statusTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  statusMessage: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  infoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 24,
  },
  detailsCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  detailsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  detailRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  detailLabel: {
    fontSize: 14,
    color: '#666',
    width: 100,
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  actionButton: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 20,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  waitingCard: {
    backgroundColor: '#FFF3E0',
    padding: 15,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#FF9800',
  },
  waitingText: {
    fontSize: 14,
    color: '#E65100',
    lineHeight: 20,
  },
  continueButton: {
    backgroundColor: '#4CAF50',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  continueButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
