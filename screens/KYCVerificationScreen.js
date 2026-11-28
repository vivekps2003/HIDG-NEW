import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { auth, db } from '../firebase';
import { doc, updateDoc, getDoc, serverTimestamp } from 'firebase/firestore';

export default function KYCVerificationScreen({ navigation }) {
  const [loading, setLoading] = useState(false);
  const [userData, setUserData] = useState(null);
  
  // KYC Form Data
  const [fullName, setFullName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  
  // Document Numbers (based on role)
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [gstNumber, setGstNumber] = useState('');

  useEffect(() => {
    fetchUserData();
  }, []);

  const fetchUserData = async () => {
    try {
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setUserData(data);
        setFullName(data.businessName || data.name || '');
        setAddress(data.address || '');
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    }
  };

  const isAgency = userData?.entityType === 'agency';



  const validateForm = () => {
    if (!fullName.trim()) {
      Alert.alert('Error', 'Please enter your full name');
      return false;
    }
    if (!address.trim() || !city.trim() || !state.trim() || !pincode.trim()) {
      Alert.alert('Error', 'Please fill complete address details');
      return false;
    }
    if (pincode.length !== 6) {
      Alert.alert('Error', 'Please enter valid 6-digit pincode');
      return false;
    }
    
    // Validate based on role
    if (isAgency) {
      if (!licenseNumber.trim()) {
        Alert.alert('Error', 'Please enter License Number');
        return false;
      }
      if (!gstNumber.trim()) {
        Alert.alert('Error', 'Please enter GST Number');
        return false;
      }
    } else {
      if (!aadhaarNumber.trim()) {
        Alert.alert('Error', 'Please enter Aadhaar Number');
        return false;
      }
      if (aadhaarNumber.length !== 12) {
        Alert.alert('Error', 'Aadhaar Number must be 12 digits');
        return false;
      }
      if (!panNumber.trim()) {
        Alert.alert('Error', 'Please enter PAN Number');
        return false;
      }
      if (panNumber.length !== 10) {
        Alert.alert('Error', 'PAN Number must be 10 characters');
        return false;
      }
    }
    return true;
  };

  const handleSubmitKYC = async () => {
    if (!validateForm()) return;

    setLoading(true);
    
    try {
      const userId = auth.currentUser.uid;

      // Prepare KYC data based on role
      const kycData = {
        fullName,
        address,
        city,
        state,
        pincode,
      };

      if (isAgency) {
        kycData.licenseNumber = licenseNumber;
        kycData.gstNumber = gstNumber;
      } else {
        kycData.aadhaarNumber = aadhaarNumber;
        kycData.panNumber = panNumber.toUpperCase();
      }

      // Update Firestore with KYC data
      await updateDoc(doc(db, 'users', userId), {
        kycStatus: 'pending',
        kycSubmittedAt: serverTimestamp(),
        kycData,
      });

      Alert.alert(
        'KYC Submitted Successfully! ✅',
        'Your KYC details have been submitted for verification. Admin will review and approve within 24-48 hours.',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      console.error('Error submitting KYC:', error);
      Alert.alert('Error', 'Failed to submit KYC. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>KYC Verification</Text>
        <Text style={styles.subtitle}>
          Complete KYC to access all features
        </Text>
      </View>

      <View style={styles.form}>
        {/* Full Name */}
        <Text style={styles.label}>{isAgency ? 'Business Name' : 'Full Name'} (as per documents)</Text>
        <TextInput
          style={styles.input}
          value={fullName}
          onChangeText={setFullName}
          placeholder={isAgency ? 'Enter business name' : 'Enter full name'}
        />

        {/* Document Numbers based on role */}
        {isAgency ? (
          <>
            <Text style={styles.label}>License Number</Text>
            <TextInput
              style={styles.input}
              value={licenseNumber}
              onChangeText={setLicenseNumber}
              placeholder="Enter license number"
              autoCapitalize="characters"
            />

            <Text style={styles.label}>GST Number</Text>
            <TextInput
              style={styles.input}
              value={gstNumber}
              onChangeText={setGstNumber}
              placeholder="Enter GST number"
              autoCapitalize="characters"
            />
          </>
        ) : (
          <>
            <Text style={styles.label}>Aadhaar Number</Text>
            <TextInput
              style={styles.input}
              value={aadhaarNumber}
              onChangeText={setAadhaarNumber}
              placeholder="Enter 12-digit Aadhaar number"
              keyboardType="numeric"
              maxLength={12}
            />

            <Text style={styles.label}>PAN Number</Text>
            <TextInput
              style={styles.input}
              value={panNumber}
              onChangeText={setPanNumber}
              placeholder="Enter PAN number (e.g., ABCDE1234F)"
              autoCapitalize="characters"
              maxLength={10}
            />
          </>
        )}

        {/* Address */}
        <Text style={styles.label}>Complete Address</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={address}
          onChangeText={setAddress}
          placeholder="House/Flat No, Street, Area"
          multiline
          numberOfLines={3}
        />

        {/* City */}
        <Text style={styles.label}>City</Text>
        <TextInput
          style={styles.input}
          value={city}
          onChangeText={setCity}
          placeholder="Enter city"
        />

        {/* State */}
        <Text style={styles.label}>State</Text>
        <TextInput
          style={styles.input}
          value={state}
          onChangeText={setState}
          placeholder="Enter state"
        />

        {/* Pincode */}
        <Text style={styles.label}>Pincode</Text>
        <TextInput
          style={styles.input}
          value={pincode}
          onChangeText={setPincode}
          placeholder="Enter 6-digit pincode"
          keyboardType="numeric"
          maxLength={6}
        />

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.submitButton, loading && styles.submitButtonDisabled]}
          onPress={handleSubmitKYC}
          disabled={loading}
        >
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator color="#fff" size="small" />
              <Text style={styles.loadingText}>Submitting...</Text>
            </View>
          ) : (
            <Text style={styles.submitButtonText}>Submit KYC</Text>
          )}
        </TouchableOpacity>

        <View style={styles.infoBox}>
          <Text style={styles.infoText}>
            ℹ️ Your KYC details will be verified by admin within 24-48 hours. All information is kept confidential.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#4CAF50',
    padding: 20,
    paddingTop: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.9,
  },
  form: {
    padding: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    marginTop: 15,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },

  submitButton: {
    backgroundColor: '#4CAF50',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 30,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  infoBox: {
    backgroundColor: '#E3F2FD',
    padding: 15,
    borderRadius: 8,
    marginTop: 20,
    marginBottom: 20,
  },
  infoText: {
    fontSize: 13,
    color: '#1976D2',
    lineHeight: 20,
  },
});
