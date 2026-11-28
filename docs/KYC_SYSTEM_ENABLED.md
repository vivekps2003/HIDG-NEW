# KYC Verification System - Implementation Guide

## Overview
The KYC (Know Your Customer) verification system is now **ENABLED** for all users (agencies, sellers, pickup agents, and scrap centers). Admin must approve KYC before users can perform critical actions.

## KYC Status Flow

```
Registration → not_submitted → pending → approved/rejected
```

### Status Definitions
- **not_submitted**: User registered but hasn't submitted KYC documents
- **pending**: KYC documents submitted, awaiting admin review
- **approved**: Admin approved KYC, user has full access
- **rejected**: Admin rejected KYC, user must resubmit

## User Types Requiring KYC

### 1. Sellers (Individual, Shop, Mall, Supermarket, Industry)
- **Required for**: Creating orders, requesting pickups
- **Documents**: Aadhaar/PAN/Driving License, Address proof, Selfie

### 2. Agencies
- **Required for**: Accepting orders, managing rates, assigning pickup agents
- **Documents**: Business registration, GST certificate, Owner ID proof
- **Additional**: GST number validation

### 3. Pickup Agents
- **Required for**: Accepting pickup assignments, completing orders
- **Documents**: ID proof, Address proof, Vehicle documents (optional)

### 4. Scrap Centers
- **Required for**: Buying/selling scrap, managing inventory
- **Documents**: Business license, Environmental clearance, Owner ID

## Implementation Details

### 1. Registration (RegisterScreen.js)
```javascript
// All non-admin users get kycStatus: 'not_submitted' on registration
kycStatus: 'not_submitted'
```

### 2. KYC Submission (KYCVerificationScreen.js)
Users submit:
- Full name (as per document)
- Document type (Aadhaar/PAN/Driving License)
- Document number
- Complete address (House, Street, City, State, Pincode)
- Document images (Front, Back if Aadhaar, Selfie with document)

Images uploaded to Firebase Storage: `kyc/{userId}/document_front.jpg`

### 3. Admin Review (AdminKYC.js)
Admin can:
- View all KYC submissions
- Filter by status (All/Pending/Approved/Rejected)
- View uploaded documents
- Approve or reject with reason
- Modern dropdown filter UI

### 4. Access Control

#### CreateOrder.js
```javascript
// Blocks order creation if KYC not approved
if (kycStatus !== 'approved') {
  Alert.alert('KYC Required', 'Your KYC must be approved to create orders.');
  return;
}
```

#### Agency Order Acceptance
```javascript
// Check KYC before accepting orders
if (agencyKycStatus !== 'approved') {
  Alert.alert('KYC Required', 'Complete KYC to accept orders.');
  return;
}
```

#### Pickup Agent Assignment
```javascript
// Check KYC before accepting pickup assignments
if (agentKycStatus !== 'approved') {
  Alert.alert('KYC Required', 'Complete KYC to accept pickups.');
  return;
}
```

## UI Components

### KYCBanner Component
Reusable banner showing KYC status on home screens:
```javascript
import KYCBanner from '../components/KYCBanner';

<KYCBanner 
  kycStatus={userKycStatus} 
  onPress={() => navigation.navigate('KYCVerification')}
/>
```

### KYC Status Indicators
- **Not Submitted**: Yellow shield icon, "Complete KYC" button
- **Pending**: Blue clock icon, "Under Review" message
- **Approved**: Green checkmark, full access
- **Rejected**: Red alert icon, "Resubmit" button

## Database Schema

### users collection
```javascript
{
  kycStatus: 'not_submitted' | 'pending' | 'approved' | 'rejected',
  kycSubmittedAt: Timestamp,
  kycReviewedAt: Timestamp,
  kycRejectionReason: String,
  kycData: {
    fullName: String,
    documentType: 'Aadhaar' | 'PAN' | 'Driving License',
    documentNumber: String,
    address: String,
    city: String,
    state: String,
    pincode: String,
    documentFrontURL: String,
    documentBackURL: String,
    selfieURL: String,
  }
}
```

## Firebase Storage Structure
```
kyc/
  {userId}/
    document_front.jpg
    document_back.jpg (for Aadhaar)
    selfie.jpg
```

## Navigation Flow

### For Users
1. Register → `kycStatus: 'not_submitted'`
2. See KYC banner on home screen
3. Tap "Complete KYC" → Navigate to KYCVerificationScreen
4. Submit documents → `kycStatus: 'pending'`
5. Wait for admin approval
6. Get notification when approved/rejected

### For Admin
1. Navigate to Admin Panel → KYC Review tab
2. See pending count badge
3. Tap filter dropdown → Select status
4. Review documents (tap to open in browser)
5. Approve or Reject with reason
6. User gets updated status

## Security Features

1. **Document Validation**
   - Required fields validation
   - Pincode format check (6 digits)
   - Image upload verification
   - Document type specific requirements

2. **Access Control**
   - KYC check before critical actions
   - Status-based UI rendering
   - Admin-only approval rights

3. **Data Privacy**
   - Secure Firebase Storage
   - Access controlled by Firebase rules
   - Documents viewable only by user and admin

## Testing Checklist

### User Flow
- [ ] Register new user → Check `kycStatus: 'not_submitted'`
- [ ] See KYC banner on home screen
- [ ] Navigate to KYC submission screen
- [ ] Fill all fields and upload documents
- [ ] Submit → Check `kycStatus: 'pending'`
- [ ] Try to create order → Should be blocked
- [ ] Check KYC status screen shows "Under Review"

### Admin Flow
- [ ] Login as admin
- [ ] Navigate to KYC Review
- [ ] See pending count badge
- [ ] Use filter dropdown to view different statuses
- [ ] Open submitted documents
- [ ] Approve KYC → Check user status updated
- [ ] Reject KYC with reason → Check user gets message

### Post-Approval
- [ ] User can create orders
- [ ] User can accept assignments
- [ ] KYC banner disappears
- [ ] Full app access granted

## Error Handling

1. **Image Upload Failure**
   - Retry mechanism
   - Clear error messages
   - Fallback to previous state

2. **Network Issues**
   - Loading states
   - Timeout handling
   - Retry options

3. **Invalid Documents**
   - Admin rejection with reason
   - User can resubmit
   - Clear guidance on requirements

## Future Enhancements

1. **Automated Verification**
   - OCR for document number extraction
   - Face matching between selfie and ID
   - Address verification via postal API

2. **Notifications**
   - Push notification on approval/rejection
   - Email notification with status
   - SMS alerts for critical updates

3. **Document Expiry**
   - Track document validity period
   - Auto-prompt for renewal
   - Periodic re-verification

4. **Analytics**
   - KYC completion rate
   - Average approval time
   - Rejection reasons analysis

## Support

For issues or questions:
1. Check Firebase console for document uploads
2. Verify Firestore rules allow KYC operations
3. Check user permissions in Firebase Auth
4. Review error logs in console

## Maintenance

### Regular Tasks
- Monitor pending KYC queue
- Review rejection reasons
- Update document requirements
- Clean up old rejected submissions

### Database Cleanup
```javascript
// Remove old rejected KYC data (>90 days)
// Keep approved KYC indefinitely
// Archive completed verifications
```

---

**Status**: ✅ ENABLED AND ACTIVE
**Last Updated**: 2024
**Version**: 2.0
