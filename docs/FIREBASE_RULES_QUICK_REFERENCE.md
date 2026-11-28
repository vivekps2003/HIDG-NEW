# Firebase Rules - Quick Reference

## Collections & Permissions Matrix

| Collection | Read | Create | Update | Delete |
|---|---|---|---|---|
| **users** | Everyone authenticated | Self only | Self + Admin | Admin |
| **orders** | Everyone authenticated | Seller only | Seller/Agency/PickupAgent/Admin | Admin |
| **notifications** | Self only | Any auth | Self + Admin | Self |
| **pickup_offers** | Related parties + Admin | PickupAgent | Related parties + Admin | Admin |
| **scrap_rates** | Everyone authenticated | Agency only | Agency + Admin | Agency + Admin |
| **complaints** | Self + Admin | Self | Self + Admin | Admin |
| **support_tickets** | Self + Admin | Self | Self + Admin | Admin |
| **walletTransactions** | Self only | System | ❌ FORBIDDEN | ❌ FORBIDDEN |
| **config** | Everyone | Admin | Admin | Admin |
| **bills** | Related users + Admin | System | Admin | Admin |

## Storage Paths & Permissions Matrix

| Path | Read | Write | Delete |
|---|---|---|---|
| `kyc/{userId}/**` | Self + Admin | Self (image/pdf, <10MB) | Self |
| `profiles/{userId}/**` | Everyone authenticated | Self (image, <5MB) | Self |
| `orders/{orderId}/**` | Everyone authenticated | Any auth (image/pdf, <10MB) | Admin |
| `scrap_rates/{rateId}/**` | Everyone authenticated | Any auth (image, <5MB) | Admin |
| `complaints/{complaintId}/**` | Everyone authenticated | Any auth (image/pdf, <10MB) | Admin |

## User Roles & Capabilities

### Admin
- ✅ Full read/write/delete access to all collections
- ✅ Delete any user-created content
- ✅ Manage configuration
- ✅ View all transactions
- ✅ Delete any storage files

### Agency
- ✅ Create/update their own scrap rates
- ✅ Receive and manage orders
- ✅ View related orders and pickup offers
- ✅ Read/update their own complaints and support tickets
- ❌ Cannot delete rates (admin only)

### Pickup Agent
- ✅ Create pickup offers
- ✅ Update their own offers
- ✅ View related orders and offers
- ✅ Read/update their own complaints and support tickets
- ❌ Cannot delete offers (admin only)

### Seller/Buyer
- ✅ Create orders
- ✅ Update their own orders
- ✅ Create complaints
- ✅ Create support tickets
- ✅ Upload KYC documents
- ✅ View their own transactions
- ❌ Cannot access others' data

## Security Rules Highlights

### 🔒 Protected Fields
- `walletTransactions` - Immutable (no update/delete allowed)
- `users.role` - Only admins can change
- `config` - Only admins can modify

### 🔐 Privacy Rules
- Wallet transactions are private (users can only read their own)
- Notifications are private (users can only read their own)
- Complaints are private (users can only read their own)
- Support tickets are private (users can only read their own)

### 📄 File Upload Restrictions
- **Images**: JPG, JPEG, PNG (max 5-10MB depending on type)
- **Documents**: PDF (max 10MB)
- **Default**: All other types denied

### 🚫 Forbidden Operations
- ❌ Updating wallet transactions (prevent fraud)
- ❌ Deleting wallet transactions (maintain audit trail)
- ❌ Non-admins modifying config
- ❌ Non-owners accessing private data
- ❌ Non-agencies creating rates
- ❌ Users uploading non-image/PDF files

## Error Prevention

### Common Permission Errors & Fixes

**"Missing or insufficient permissions"**
- Ensure user is authenticated
- Check user role matches required role
- Verify `userId` field matches authenticated user ID

**"Document not found or no permission"**
- User doesn't have read permission for this collection
- Check user ID matches document owner
- Check if admin access is needed

**"Request data validation failed"**
- Check required fields are present
- Verify data types match schema
- For user creation: `userId` in request must equal `request.auth.uid`

## Testing Commands

### Firebase Emulator Testing
```bash
# Start emulator
firebase emulators:start

# Run security tests
firebase emulators:exec "npm test -- --rules-only"
```

### Firestore Query Testing
```javascript
// This will fail (permission denied)
db.collection('users').doc('other-uid').get()

// This will succeed
db.collection('users').doc(auth.currentUser.uid).get()

// This will fail (permission denied)
db.collection('walletTransactions').doc(id).update({amount: 100})
```

## Deployment Reminder

After updating rules in Firebase Console:
1. ✅ Verify rules publish successfully (green checkmark)
2. ✅ Monitor Firestore Analytics for rules violations
3. ✅ Test app functionality after deployment
4. ✅ Check error logs for permission denied errors

**IMPORTANT**: Both firestore.rules AND storage.rules need to be published!
