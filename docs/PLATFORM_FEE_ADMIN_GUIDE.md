# Platform Fee Configuration - Admin Guide

## 📊 System Overview

Your app uses a **dynamic platform fee system** that admins can update anytime. It's stored in Firestore and applied to all orders automatically.

---

## ✅ Current Configuration

### Location
- **Firestore Path**: `config/platformFee`
- **Admin Panel**: Admin Dashboard → Settings

### Current Default Values
```
Fee Type:      Per KG (can be changed to Percentage)
Fee Value:     ₹2.00 per kg (was ₹0.25, now improved)
Minimum Fee:   ₹10 (minimum charge per order)
```

---

## 🔧 How to Update Platform Fee

### Method 1: Admin Settings Screen (Recommended)
1. Login as Admin
2. Go to **Admin Dashboard** → **Settings** tab
3. Adjust:
   - **Fee Structure**: Per KG or Percentage
   - **Fee Value**: The amount to charge
   - **Minimum Fee**: Minimum charge per order (optional)
4. Click **Save**
5. Changes apply immediately to all new orders

### Method 2: Firebase Console (Direct)
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. **Firestore Database** → **Collections**
4. Find or create `config` collection
5. Create document `platformFee` with fields:
   ```json
   {
     "feeType": "per_kg",        // or "percentage"
     "feeValue": 2.5,            // ₹ per kg or %
     "minFee": 10,               // Minimum ₹
     "updatedAt": timestamp
   }
   ```

---

## 💡 Fee Calculation Examples

### Scenario 1: Per KG Fee
- **Setting**: ₹2 per kg, min ₹10
- **Order**: 15 kg @ ₹1000 value
- **Calculation**: 15 kg × ₹2 = ₹30
- **Result**: Admin earns ₹30

### Scenario 2: Percentage Fee
- **Setting**: 5% of order value, min ₹50
- **Order**: 20 kg @ ₹5000 value
- **Calculation**: ₹5000 × 5% = ₹250
- **Result**: Admin earns ₹250

### Scenario 3: With Minimum Fee
- **Setting**: ₹1 per kg, min ₹15
- **Order**: 5 kg @ ₹500 value
- **Calculation**: 5 kg × ₹1 = ₹5, but min is ₹15
- **Result**: Admin earns ₹15 (minimum applied)

---

## 🔒 Firestore Rules

Your rules already allow:
- ✅ **Admins** can create/update/delete config
- ✅ **Everyone** can read config (needed for calculations)
- ❌ **Non-admins** cannot modify config

```javascript
// ===== CONFIG COLLECTION =====
match /config/{configId} {
  // Anyone can read config (platform settings)
  allow read: if true;
  
  // Only admins can create/update config
  allow create, update: if isAdmin();
  
  // Only admins can delete config
  allow delete: if isAdmin();
}
```

---

## 🚀 How It Works in Code

### 1. When Payment is Made
```javascript
// In walletHelper.js → distributePayment()
const adminCommission = await getPlatformFee(order.totalKg, estimatedAmount);

// This fetches config/platformFee and calculates based on feeType
```

### 2. Available Wallet Operations
```javascript
// Admin earnings are credited to admin wallet
await addToWallet(
  adminId,
  adminCommission,
  'credit',
  'Platform commission for Order #12345',
  orderId
);
```

### 3. Transaction Record Created
Every admin commission is tracked as a transaction:
- **Collection**: `walletTransactions`
- **User**: Admin UID
- **Amount**: Commission amount
- **Type**: 'credit'
- **Description**: 'Platform commission for Order #...'

---

## 📋 Admin Earnings Tracking

### View Admin Earnings
1. Login as Admin
2. Go to **Wallet** tab
3. See:
   - Total balance
   - Transaction history
   - Each order's commission

### Audit Trail
All transactions are immutable (cannot be edited/deleted):
- **Read**: Admins can view their own transactions
- **Create**: System creates on payment
- **Update**: ❌ NOT allowed (audit protection)
- **Delete**: ❌ NOT allowed (audit protection)

---

## ⚙️ Setup Checklist

- [x] Firebase rules configured for admin-only access
- [x] AdminSettings screen ready for updates
- [x] Wallet system tracks commissions
- [x] Payment distribution calculates platform fee
- [ ] **Initial platform fee set in Firestore** ← DO THIS FIRST

### First-Time Setup
1. **Login as Admin** in your app
2. **Go to Admin Settings**
3. **Set your desired platform fee** (per KG or percentage)
4. **Save**
5. Now all orders will use this fee

---

## 🆘 Troubleshooting

### No Config Found Error
**Problem**: App shows "Platform fee config not found"

**Solution**: 
1. Go to Admin Settings screen
2. Enter desired fee values
3. Click Save
4. This creates the config document

### Fee Not Applying
**Problem**: Orders still use old fee

**Possible Causes**:
1. Admin Settings not saved (click Save button)
2. New orders created before save
3. Browser cache (refresh app)

**Solution**: Restart app after saving in Admin Settings

### Cannot Edit Settings
**Problem**: "Missing or insufficient permissions" when admin tries to save

**Solution**:
1. Verify user has `role: 'admin'` in Firestore
2. Check Firestore rules are published
3. Admin document must have field: `role: 'admin'`

---

## 📞 Key Code Files

- **Admin Panel**: [screens/AdminSettings.js](screens/AdminSettings.js#L11)
- **Fee Calculation**: [walletHelper.js](walletHelper.js#L5)
- **Payment Distribution**: [walletHelper.js](walletHelper.js#L138)
- **Firestore Rules**: [firestore.rules](firestore.rules#L181-L188)

---

## 🎯 Summary

✅ **System is production-ready**
✅ **Fully admin-configurable**
✅ **Audit trail protected**
✅ **Flexible fee types** (per kg or percentage)
✅ **Minimum fee support**

Just set your desired fee in Admin Settings and you're done!
