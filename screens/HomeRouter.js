import { useEffect } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

export default function HomeRouter({ navigation }) {

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {

      // 1️⃣ Not logged in → go to Login
      if (!user) {
        console.log('HomeRouter: No user logged in');
        navigation.replace('Login');
        return;
      }

      console.log('HomeRouter: User logged in -', user.uid);

      try {
        // 2️⃣ Fetch user profile — retry once on permission-denied (auth token propagation delay)
        const userRef = doc(db, 'users', user.uid);
        let snap;
        try {
          snap = await getDoc(userRef);
        } catch (e) {
          if (e.code === 'permission-denied') {
            await new Promise(res => setTimeout(res, 1500));
            snap = await getDoc(userRef);
          } else {
            throw e;
          }
        }

        if (!snap.exists()) {
          // corrupted / deleted user profile
          console.error('HomeRouter: User profile does not exist in Firestore');
          navigation.replace('Login');
          return;
        }

        const userData = snap.data();
        const { entityType } = userData;

        console.log('HomeRouter - User entityType:', entityType);
        console.log('HomeRouter - Full user data:', userData);

        // 3️⃣ ROLE → ROOT TAB NAVIGATOR
        switch (entityType) {

          case 'scrap_center':
            navigation.replace('UnifiedTabs');
            break;

          // B2B MODE: individual disabled
          // case 'individual':
          case 'shop':
          case 'mall':
          case 'supermarket':
          case 'industry':
            navigation.replace('SellerTabs');
            break;

          case 'agency':
            navigation.replace('BuyerTabs');
            break;
          // PICKUP AGENT DISABLED (B2B mode - direct dealer collection)
          // case 'pickup_agent':
          //   navigation.replace('PickupTabs');
          //   break;

          case 'admin':
            navigation.replace('AdminTabs');
            break;

          default:
            // safety fallback
            console.error('HomeRouter: Unknown entityType -', entityType);
            navigation.replace('Login');
        }

      } catch (error) {
        console.error('HomeRouter error:', error.code, error.message);
        navigation.replace('Login');
      }
      
    });

    return unsubscribe;
  }, []);

  // 4️⃣ Loader while routing
  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#0f172a',
      }}
    >
      <ActivityIndicator size="large" color="#2563eb" />
      <Text style={{ color: '#fff', marginTop: 20 }}>Routing...</Text>
    </View>
  );
}
