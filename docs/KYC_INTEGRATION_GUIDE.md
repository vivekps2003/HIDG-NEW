# KYC Integration Quick Guide

## How to Add KYC Check to Any Screen

### Step 1: Import Required Modules
```javascript
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
```

### Step 2: Add State Variables
```javascript
const [kycStatus, setKycStatus] = useState(null);
const [checkingKyc, setCheckingKyc] = useState(true);
```

### Step 3: Check KYC Status on Mount
```javascript
useEffect(() => {
  checkKYCStatus();
}, []);

const checkKYCStatus = async () => {
  try {
    const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
    if (userDoc.exists()) {
      const status = userDoc.data().kycStatus;
      setKycStatus(status);
      
      if (status !== 'approved') {
        Alert.alert(
          'KYC Required',
          'Please complete KYC verification to access this feature.',
          [
            { text: 'Cancel', onPress: () => navigation.goBack(), style: 'cancel' },
            { text: 'Complete KYC', onPress: () => navigation.navigate('KYCVerification') },
          ]
        );
      }
    }
  } catch (error) {
    console.error('Error checking KYC:', error);
  } finally {
    setCheckingKyc(false);
  }
};
```

### Step 4: Block Actions if KYC Not Approved
```javascript
const handleCriticalAction = async () => {
  // Check KYC first
  if (kycStatus !== 'approved') {
    Alert.alert('KYC Required', 'Your KYC must be approved to perform this action.');
    return;
  }
  
  // Proceed with action
  // ... your code here
};
```

### Step 5: Show Loading/Blocked UI
```javascript
return (
  <SafeAreaView style={styles.container}>
    {checkingKyc ? (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#60a5fa" />
        <Text style={styles.loadingText}>Checking KYC status...</Text>
      </View>
    ) : kycStatus !== 'approved' ? (
      <View style={styles.kycBlockContainer}>
        <Ionicons name="shield-outline" size={64} color="#fbbf24" />
        <Text style={styles.kycBlockTitle}>KYC Verification Required</Text>
        <Text style={styles.kycBlockText}>
          Complete KYC verification to access this feature
        </Text>
        <TouchableOpacity 
          style={styles.kycBlockButton}
          onPress={() => navigation.navigate('KYCVerification')}
        >
          <Text style={styles.kycBlockButtonText}>Complete KYC</Text>
        </TouchableOpacity>
      </View>
    ) : (
      // Your normal screen content
      <YourScreenContent />
    )}
  </SafeAreaView>
);
```

## Using KYCBanner Component

### For Home/Dashboard Screens
```javascript
import KYCBanner from '../components/KYCBanner';

// In your component
const [kycStatus, setKycStatus] = useState(null);

useEffect(() => {
  fetchKYCStatus();
}, []);

const fetchKYCStatus = async () => {
  const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
  if (userDoc.exists()) {
    setKycStatus(userDoc.data().kycStatus);
  }
};

// In your render
return (
  <ScrollView>
    <KYCBanner 
      kycStatus={kycStatus} 
      onPress={() => navigation.navigate('KYCVerification')}
    />
    {/* Rest of your content */}
  </ScrollView>
);
```

## Screens That Need KYC Check

### ✅ Already Implemented
- [x] CreateOrder.js - Order creation blocked

### 🔄 Need Implementation

#### High Priority (Critical Actions)
- [ ] **AgencyOrdersScreen** - Accepting orders
- [ ] **PickupAgentScreen** - Accepting pickup assignments
- [ ] **AgencyRatesScreen** - Setting/updating rates
- [ ] **RequestPickupScreen** - Requesting pickups

#### Medium Priority (Important Features)
- [ ] **SellerDashboard** - Show KYC banner
- [ ] **AgencyDashboard** - Show KYC banner
- [ ] **PickupAgentDashboard** - Show KYC banner
- [ ] **ProfileScreen** - Show KYC status

#### Low Priority (Optional)
- [ ] **OrderDetailsScreen** - Show KYC badge
- [ ] **NotificationsScreen** - KYC-related notifications

## Example: Agency Order Acceptance

```javascript
// In AgencyOrdersScreen.js or similar

const handleAcceptOrder = async (order) => {
  // Check KYC first
  if (kycStatus !== 'approved') {
    Alert.alert(
      'KYC Required',
      'Complete KYC verification to accept orders.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Complete KYC', onPress: () => navigation.navigate('KYCVerification') },
      ]
    );
    return;
  }

  // Proceed with order acceptance
  try {
    await updateDoc(doc(db, 'orders', order.id), {
      status: 'accepted',
      acceptedAt: serverTimestamp(),
    });
    Alert.alert('Success', 'Order accepted!');
  } catch (error) {
    Alert.alert('Error', 'Failed to accept order');
  }
};
```

## Example: Pickup Agent Assignment

```javascript
// In PickupAgentScreen.js or similar

const handleAcceptPickup = async (orderId) => {
  // Check KYC first
  if (kycStatus !== 'approved') {
    Alert.alert(
      'KYC Required',
      'Complete KYC verification to accept pickup assignments.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Complete KYC', onPress: () => navigation.navigate('KYCVerification') },
      ]
    );
    return;
  }

  // Proceed with pickup acceptance
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      pickupAgentId: auth.currentUser.uid,
      pickupAgentName: userName,
      status: 'assigned',
      assignedAt: serverTimestamp(),
    });
    Alert.alert('Success', 'Pickup accepted!');
  } catch (error) {
    Alert.alert('Error', 'Failed to accept pickup');
  }
};
```

## Common Styles for KYC Blocked UI

```javascript
const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
    marginTop: 12,
  },
  kycBlockContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  kycBlockTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1f2937',
    marginTop: 20,
    marginBottom: 12,
    textAlign: 'center',
  },
  kycBlockText: {
    fontSize: 15,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  kycBlockButton: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 32,
  },
  kycBlockButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
```

## Testing Your Implementation

1. **Test with not_submitted status**
   - User should see alert/banner
   - Action should be blocked
   - Should navigate to KYC screen

2. **Test with pending status**
   - User should see "under review" message
   - Action should be blocked
   - Should not allow submission

3. **Test with approved status**
   - No alerts/banners
   - Action should proceed normally
   - Full access granted

4. **Test with rejected status**
   - User should see rejection message
   - Should prompt to resubmit
   - Action should be blocked

## Quick Checklist

Before deploying KYC check to any screen:

- [ ] Import required Firebase modules
- [ ] Add state variables for KYC status
- [ ] Fetch KYC status on component mount
- [ ] Block critical actions if not approved
- [ ] Show appropriate UI for each status
- [ ] Add loading state while checking
- [ ] Test all KYC status scenarios
- [ ] Add proper error handling
- [ ] Update documentation

---

**Remember**: Always check KYC status BEFORE allowing any critical action that involves money, orders, or business operations.
