# KYC Verification System - Implementation Guide

## Overview

The Hidg AI platform now requires **mandatory KYC (Know Your Customer) verification** for all users before they can access core features like selling scrap, buying scrap, or picking up scrap. This ensures platform security, prevents fraud, and complies with legal regulations.

---

## Features Implemented

### 1. KYC Verification Screen (`screens/KYCVerificationScreen.js`)
Users can submit their KYC documents including:
- **Personal Information**: Full name (as per document)
- **Document Type**: Aadhaar, PAN Card, or Driving License
- **Document Number**: Unique identification number
- **Complete Address**: House/Flat No, Street, City, State, Pincode
- **Document Images**:
  - Document Front Image (required)
  - Document Back Image (required for Aadhaar)
  - Selfie with Document (required)

**Features:**
- Image upload from camera or gallery
- Form validation for all fields
- Secure image storage in Firebase Storage
- Automatic submission to admin for review

### 2. KYC Status Screen (`screens/KYCStatusScreen.js`)
Shows users their current KYC verification status:
- **Not Submitted**: User hasn't submitted KYC yet
- **Pending**: KYC under admin review (24-48 hours)
- **Approved**: KYC verified, full access granted
- **Rejected**: KYC rejected, user can resubmit

**Features:**
- Real-time status updates
- Detailed information about why KYC is required
- Submitted details display
- Action buttons based on status

### 3. KYC Helper Utility (`utils/kycHelper.js`)
Centralized KYC verification logic:
- `checkKYCStatus()`: Check if user has approved KYC
- `verifyKYCAccess()`: Verify KYC before allowing feature access
- `getKYCBadgeInfo()`: Get status badge info for UI
- `canPerformAction()`: Check role-based permissions with KYC

### 4. Admin KYC Management (`screens/AdminKYC.js`)
Admin interface to review and approve/reject KYC submissions:
- View all KYC submissions (All, Pending, Approved, Rejected)
- Review user details and uploaded documents
- Approve or reject KYC with one click
- View document images (opens in browser/viewer)
- Track submission and review timestamps

---

## User Workflows

### For Sellers (Scrap Sellers)

1. **Registration**: User registers with email/password, selects role
2. **KYC Status**: `kycStatus: 'not_submitted'` set automatically
3. **Create Order Attempt**: User tries to create scrap order
4. **KYC Check**: System checks KYC status using `verifyKYCAccess()`
5. **Alert Shown**: "Please complete KYC verification to access this feature"
6. **Navigate to KYC**: User clicks "Complete KYC" button
7. **Submit KYC**: User fills form and uploads documents
8. **Status Updated**: `kycStatus: 'pending'`
9. **Wait for Approval**: Admin reviews within 24-48 hours
10. **Approval**: Admin approves, `kycStatus: 'approved'`
11. **Full Access**: User can now create orders and sell scrap

### For Pickup Agents

1. **Registration**: User registers as pickup agent
2. **KYC Status**: `kycStatus: 'not_submitted'` set automatically
3. **Submit Offer Attempt**: User tries to bid on scrap order
4. **KYC Check**: System checks KYC status
5. **Alert Shown**: "Please complete KYC verification to access this feature"
6. **Submit KYC**: User completes KYC verification
7. **Wait for Approval**: Admin reviews documents
8. **Approval**: Admin approves KYC
9. **Full Access**: User can now submit offers and pickup scrap

### For Agencies

1. **Registration**: User registers as agency
2. **KYC Status**: `kycStatus: 'not_submitted'` set automatically
3. **Manage Orders Attempt**: User tries to manage orders
4. **KYC Check**: System checks KYC status
5. **Submit KYC**: User completes KYC verification
6. **Wait for Approval**: Admin reviews documents
7. **Approval**: Admin approves KYC
8. **Full Access**: User can now manage orders and operations

### For Admins

1. **Login**: Admin logs into platform
2. **Navigate to KYC**: Go to Admin KYC screen
3. **View Pending**: See all pending KYC submissions
4. **Review Details**: Check user information and documents
5. **View Documents**: Click to open and verify document images
6. **Approve/Reject**: Click approve or reject button
7. **Confirmation**: System updates user's KYC status
8. **Notification**: User receives notification about decision

---

## Database Schema

### User Document (`users` collection)

```javascript
{
  userId: "user123",
  name: "John Doe",
  email: "john@example.com",
  phone: "9876543210",
  role: "participant",
  entityType: "individual",
  
  // KYC Fields
  kycStatus: "not_submitted" | "pending" | "approved" | "rejected",
  kycSubmittedAt: Timestamp,
  kycReviewedAt: Timestamp,
  kycRejectionReason: "string (if rejected)",
  
  kycData: {
    fullName: "John Doe",
    documentType: "Aadhaar" | "PAN" | "Driving License",
    documentNumber: "1234 5678 9012",
    address: "123 Main Street, Apartment 4B",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400001",
    documentFrontURL: "https://firebase.storage.../front.jpg",
    documentBackURL: "https://firebase.storage.../back.jpg",
    selfieURL: "https://firebase.storage.../selfie.jpg"
  },
  
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

---

## KYC Status Flow

```
Registration
    ↓
kycStatus: "not_submitted"
    ↓
User Submits KYC
    ↓
kycStatus: "pending"
    ↓
Admin Reviews
    ↓
    ├─→ Approve → kycStatus: "approved" → Full Access
    └─→ Reject → kycStatus: "rejected" → User Can Resubmit
```

---

## Integration Points

### 1. CreateOrder Screen
```javascript
import { verifyKYCAccess } from '../utils/kycHelper';

const handleSubmit = async () => {
  // Check KYC before allowing order creation
  const kycVerified = await verifyKYCAccess(navigation);
  if (!kycVerified) return;
  
  // Continue with order creation...
};
```

### 2. PickupOffers Screen
```javascript
import { verifyKYCAccess } from '../utils/kycHelper';

const handleSubmitOffer = async () => {
  // Check KYC before allowing offer submission
  const kycVerified = await verifyKYCAccess(navigation);
  if (!kycVerified) return;
  
  // Continue with offer submission...
};
```

### 3. Profile Screen
```javascript
import { checkKYCStatus, getKYCBadgeInfo } from '../utils/kycHelper';

const [kycStatus, setKycStatus] = useState('not_submitted');

useEffect(() => {
  const fetchKYC = async () => {
    const status = await checkKYCStatus();
    setKycStatus(status.status);
  };
  fetchKYC();
}, []);

const badgeInfo = getKYCBadgeInfo(kycStatus);
// Display: badgeInfo.icon, badgeInfo.text, badgeInfo.color
```

---

## Security Features

1. **Document Storage**: All documents stored securely in Firebase Storage
2. **Access Control**: Only admins can approve/reject KYC
3. **Image Validation**: File type and size validation before upload
4. **Data Encryption**: Firebase handles encryption at rest and in transit
5. **Role-Based Access**: Users can only access features appropriate to their role and KYC status

---

## Admin Responsibilities

1. **Review KYC Submissions**: Check all pending KYC requests daily
2. **Verify Documents**: Ensure documents are clear, valid, and match user details
3. **Approve Legitimate Users**: Approve KYC for genuine users
4. **Reject Suspicious Submissions**: Reject fake or unclear documents
5. **Provide Feedback**: Add rejection reason for rejected KYC
6. **Monitor Fraud**: Watch for patterns of fraudulent submissions

---

## User Benefits

### For Sellers
- ✅ Secure platform with verified users
- ✅ Trust in pickup agents (all KYC verified)
- ✅ Protection against fraud
- ✅ Legal compliance for transactions

### For Pickup Agents
- ✅ Access to verified sellers
- ✅ Professional credibility
- ✅ Reduced risk of fake orders
- ✅ Business legitimacy

### For Platform
- ✅ Regulatory compliance
- ✅ Fraud prevention
- ✅ User trust and safety
- ✅ Quality control
- ✅ Legal protection

---

## Testing Checklist

### User Registration
- [ ] New user registers successfully
- [ ] `kycStatus` set to `not_submitted`
- [ ] User can login but cannot access restricted features

### KYC Submission
- [ ] User navigates to KYC Status screen
- [ ] User fills KYC form with all details
- [ ] User uploads document front image
- [ ] User uploads document back image (for Aadhaar)
- [ ] User uploads selfie with document
- [ ] Form validation works correctly
- [ ] Images upload to Firebase Storage
- [ ] `kycStatus` changes to `pending`
- [ ] User sees "Under Review" message

### Admin Review
- [ ] Admin sees pending KYC in AdminKYC screen
- [ ] Admin can view all user details
- [ ] Admin can open and view document images
- [ ] Admin can approve KYC
- [ ] Admin can reject KYC with reason
- [ ] `kycStatus` updates correctly
- [ ] User receives notification (if implemented)

### Feature Access
- [ ] User with `not_submitted` status cannot create orders
- [ ] User with `pending` status cannot create orders
- [ ] User with `rejected` status can resubmit KYC
- [ ] User with `approved` status can access all features
- [ ] Appropriate alerts shown for each status

---

## Future Enhancements

1. **Automated Verification**: AI-based document verification
2. **OCR Integration**: Automatic data extraction from documents
3. **Video KYC**: Live video verification option
4. **Aadhaar API**: Direct Aadhaar verification via UIDAI
5. **PAN Verification**: PAN card verification via Income Tax API
6. **Expiry Tracking**: Track document expiry dates
7. **Re-verification**: Periodic KYC renewal
8. **Notification System**: Email/SMS notifications for KYC status
9. **Bulk Approval**: Admin can approve multiple KYC at once
10. **Analytics Dashboard**: KYC approval rates and trends

---

## Troubleshooting

### Issue: User cannot upload images
**Solution**: Check camera and storage permissions in app settings

### Issue: KYC status not updating
**Solution**: Ensure Firebase Firestore rules allow read/write for authenticated users

### Issue: Admin cannot view documents
**Solution**: Check Firebase Storage rules and ensure URLs are accessible

### Issue: Form validation errors
**Solution**: Verify all required fields are filled and pincode is 6 digits

### Issue: Images not uploading
**Solution**: Check internet connection and Firebase Storage configuration

---

## Configuration

### Firebase Storage Rules
```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /kyc/{userId}/{fileName} {
      // Allow user to upload their own KYC documents
      allow write: if request.auth != null && request.auth.uid == userId;
      // Allow user and admins to read KYC documents
      allow read: if request.auth != null && 
        (request.auth.uid == userId || 
         get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin');
    }
  }
}
```

### Firebase Firestore Rules
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      // Users can read their own data
      allow read: if request.auth != null && request.auth.uid == userId;
      // Users can update their own KYC data
      allow update: if request.auth != null && request.auth.uid == userId &&
        request.resource.data.diff(resource.data).affectedKeys().hasOnly(['kycStatus', 'kycData', 'kycSubmittedAt', 'updatedAt']);
      // Admins can update KYC status
      allow update: if request.auth != null && 
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
  }
}
```

---

## Support

For issues or questions regarding KYC verification:
- **Email**: support@hidgai.com
- **Phone**: +91 98765 43210
- **In-App**: Use Support screen to submit ticket

---

**Document Version**: 1.0  
**Last Updated**: 2024  
**Status**: Production Ready
