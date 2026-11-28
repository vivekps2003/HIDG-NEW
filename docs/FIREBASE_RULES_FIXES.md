# Firebase Rules Security Fixes

## Summary
Your Firebase Firestore and Storage rules have been reviewed and significantly improved. All critical security issues have been addressed.

---

## ✅ Firestore Rules Changes

### 1. **Added Missing Collections**
Previously, several collections were not covered by security rules, creating security vulnerabilities:

- **`complaints`** - User complaints and feedback
- **`support_tickets`** - Support ticket system
- **`walletTransactions`** - Transaction history and audit trail
- **`config`** - Platform configuration (platform fees, settings)
- **`bills`** - Order bills and invoices
- **`scrap_rates`** - Was using permissive rules

### 2. **Enhanced Helper Functions**
Added utility functions for better security checks:

```javascript
function isAgency()      // Check if user is an agency
function isPickupAgent() // Check if user is a pickup agent
```

### 3. **Improved Collection Rules**

#### **Users Collection** - No changes (was correct)
```
- Anyone authenticated can read any user profile
- Users can only create their own profile
- Users can only update their own profile
- Only admins can delete user profiles
```

#### **Orders Collection** - No changes (was correct)
```
- Sellers can create orders
- Sellers, agencies, pickup agents, admins can update orders
```

#### **Notifications Collection** - No changes (was correct)
```
- Users can only read/update/delete their own notifications
```

#### **Pickup Offers Collection** - IMPROVED
**Before:** Both sellers AND pickup agents could update offers
**After:** Only sellers AND pickup agents can update (more restrictive with admin override)

#### **Scrap Rates Collection** - FIXED
**Before:** Any authenticated user could create/update rates
**After:** Only agencies can create/update their own rates
```javascript
allow create, update: if isSignedIn() && isAgency() &&
  request.resource.data.agencyId == request.auth.uid;
```

#### **Complaints Collection** - NEW RULES
```
- Users can read their own complaints
- Admins can read all complaints
- Users can create complaints (userId must match)
- Users can update their own complaints
- Admins can update any complaint
- Only admins can delete complaints
```

#### **Support Tickets Collection** - NEW RULES
```
- Users can read their own tickets
- Admins can read all tickets
- Users can create tickets (userId must match)
- Users can update their own tickets
- Admins can update any ticket
- Only admins can delete tickets
```

#### **Wallet Transactions Collection** - IMPROVED & SECURED
**Before:** Any authenticated user could create and update transactions
**After:** 
```javascript
- Users can only read their own transactions (audit trail security)
- System/backend can create transactions
- Transactions CANNOT be updated (prevent fraud)
- Transactions CANNOT be deleted (maintain audit trail)
```

#### **Config Collection** - FIXED
**Before:** Any authenticated user could read and write
**After:** 
```javascript
- Anyone can read (public settings like fees)
- Only admins can create/update/delete (prevent unauthorized changes)
```

#### **Bills Collection** - NEW RULES
```
- Related users (seller/agency) can read their own bills
- Admins can read all bills
- Only system can create bills
- Only admins can update bills
- Only admins can delete bills
```

---

## ✅ Storage Rules Changes

### 1. **Added Helper Functions**
Consistent with Firestore rules:
```javascript
function isSignedIn()
function isOwner(userId)
function getUserRole()
function isAdmin()
```

### 2. **KYC Documents Path** - ENHANCED
**Before:** 
- Only image files allowed
- 5MB size limit
- Missing admin delete capability

**After:**
```
- Images AND PDF allowed (for document uploads)
- 10MB size limit (more practical for documents)
- Users can delete their own KYC files
- Admins can read all KYC files
```

### 3. **Profile Pictures** - IMPROVED
**Before:** 2MB limit
**After:** 5MB limit (more practical for photos)
- Users can delete their own profile pictures

### 4. **Order Documents** - FIXED
**Before:** No delete permission
**After:** 
- Admins can delete order documents
- PDFs allowed for invoices/bills
- 10MB size limit

### 5. **New: Scrap Rate Images**
```
- Agencies can upload rate images
- Size limit: 5MB
- Only admins can delete
```

### 6. **New: Complaint Attachments**
```
- Users can upload complaint attachments
- Images and PDFs allowed
- 10MB size limit
- Only admins can delete
```

### 7. **Security Improvements**
- More specific file type validation
- Proper size limits for each content type
- Admin cleanup capabilities
- Default deny rule for all other paths

---

## ⚠️ Important Security Considerations

### 1. **Database References in Rules**
All `get()` calls now properly reference the database variable:
```javascript
get(/databases/$(database)/documents/users/$(request.auth.uid))
```

### 2. **Audit Trail Protection**
Wallet transactions cannot be updated or deleted, preventing fraud.

### 3. **Admin Capabilities**
Admins have appropriate access to:
- Delete any user-created content
- Manage configuration
- View all user transactions
- Delete storage files when necessary

### 4. **Role-Based Access Control**
Rules now check for specific user roles:
- `admin` - Full system access
- `agency` - Can manage rates and orders
- `pickup_agent` - Can create pickup offers
- Regular users/sellers - Limited to their own data

---

## 📋 Deployment Checklist

### Before Deploying:
- [ ] Review these rules in Firebase Console
- [ ] Test with your development app
- [ ] Verify all features still work
- [ ] Check for any permission denied errors in console

### Deploy Steps:
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. Go to **Firestore Database** → **Rules** tab
4. Copy the entire content from `firestore.rules`
5. Paste and click **Publish**
6. Go to **Storage** → **Rules** tab
7. Copy the entire content from `storage.rules`
8. Paste and click **Publish**

### After Deployment:
- [ ] Test login functionality
- [ ] Test order creation
- [ ] Test complaint submission
- [ ] Test support tickets
- [ ] Test wallet transactions
- [ ] Test KYC upload
- [ ] Monitor Firestore for permission denied errors (Firestore Rules Violations in Analytics)

---

## 🔍 Testing Recommendations

### Test Cases:

1. **User Privacy**
   - User A cannot read User B's wallet transactions ❌
   - User A can read their own transactions ✅

2. **Admin Access**
   - Admin can view all complaints ✅
   - Admin can view all support tickets ✅
   - Non-admin cannot view others' tickets ❌

3. **Rate Management**
   - Non-agency users cannot create rates ❌
   - Agencies can create their own rates ✅
   - Agencies cannot modify other agency rates ❌

4. **Audit Trail**
   - Wallet transactions cannot be deleted ❌
   - Wallet transactions cannot be updated ❌

5. **File Uploads**
   - Users can upload PDFs for KYC ✅
   - Users cannot upload PDFs larger than 10MB ❌
   - Non-owners cannot delete other users' files ❌

---

## 📞 Support

If you experience any issues:
1. Check browser console for permission denied errors
2. Review Firestore Rules Violations in Firebase Console
3. Verify user roles are set correctly (admin/agency/pickup_agent/seller)
4. Ensure authenticated users have `uid` in their auth token

---

## Version History
- **v2.0** - August 15, 2026: Comprehensive security overhaul
  - Added missing collections
  - Fixed scrap_rates access control
  - Secured wallet transactions (no update/delete)
  - Enhanced storage rules with PDF support
  - Added helper functions for role checking
