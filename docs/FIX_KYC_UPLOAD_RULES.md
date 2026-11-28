# Fix KYC Photo Upload - Step by Step

## Problem
Photos cannot be uploaded during KYC submission.

## Root Cause
Firebase Storage rules are not configured to allow uploads.

## Solution - Deploy Storage Rules

### Step 1: Open Firebase Console
1. Go to https://console.firebase.google.com
2. Select your project
3. Click on **Storage** in left menu
4. Click on **Rules** tab

### Step 2: Update Storage Rules
Copy and paste these rules:

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    
    // KYC Documents - Allow authenticated users to upload
    match /kyc/{userId}/{allPaths=**} {
      // Allow read if user owns the document OR user is admin
      allow read: if request.auth != null && 
                     (request.auth.uid == userId || 
                      get(/databases/(default)/documents/users/$(request.auth.uid)).data.role == 'admin');
      
      // Allow write if user is authenticated AND uploading to own folder
      allow write: if request.auth != null && 
                      request.auth.uid == userId &&
                      request.resource.size < 10 * 1024 * 1024; // Max 10MB
    }
    
    // Default: Deny all other access
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

### Step 3: Publish Rules
1. Click **Publish** button
2. Wait for confirmation message
3. Rules are now active

## Alternative - Temporary Open Rules (For Testing Only)

If you want to test quickly, use these TEMPORARY rules:

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

⚠️ **WARNING**: These rules allow any authenticated user to read/write anywhere. Use only for testing!

## Verify Storage is Enabled

1. In Firebase Console → Storage
2. Check if Storage is initialized
3. If not, click **Get Started**
4. Choose location (closest to your users)
5. Click **Done**

## Test Upload

1. Open your app
2. Navigate to KYC Verification
3. Fill the form
4. Select images
5. Click Submit
6. Watch console logs for progress
7. Check Firebase Console → Storage → Files → kyc/

## Troubleshooting

### Error: "Permission denied"
**Solution**: Deploy storage rules above

### Error: "Storage bucket not found"
**Solution**: Enable Storage in Firebase Console

### Error: "Network request failed"
**Solution**: Check internet connection

### Error: "Quota exceeded"
**Solution**: Check Firebase plan limits

## Check Console Logs

Look for these logs:
```
Upload Document Front: 0%
Upload Document Front: 50%
Upload Document Front: 100%
Upload complete for Document Front: https://...
```

## Verify Upload Success

### In Firebase Console:
1. Storage → Files
2. Navigate to `kyc/{userId}/`
3. You should see:
   - document_front_1234567890.jpg
   - document_back_1234567890.jpg (if Aadhaar)
   - selfie_1234567890.jpg

### In Firestore:
1. Firestore Database → users → {userId}
2. Check fields:
   - kycStatus: "pending"
   - kycData.documentFrontURL: "https://..."
   - kycData.selfieURL: "https://..."

## Quick Test Command

Run this in your app console to test storage:
```javascript
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { storage } from './firebase';

const testUpload = async () => {
  try {
    const testRef = ref(storage, `test/${auth.currentUser.uid}/test.txt`);
    await uploadString(testRef, 'Hello World');
    const url = await getDownloadURL(testRef);
    console.log('Test upload success:', url);
  } catch (error) {
    console.error('Test upload failed:', error);
  }
};

testUpload();
```

## Production-Ready Rules

For production, use these secure rules:

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    
    // Helper function to check if user is admin
    function isAdmin() {
      return get(/databases/(default)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
    
    // KYC Documents
    match /kyc/{userId}/{allPaths=**} {
      allow read: if request.auth != null && 
                     (request.auth.uid == userId || isAdmin());
      
      allow write: if request.auth != null && 
                      request.auth.uid == userId &&
                      request.resource.contentType.matches('image/.*') &&
                      request.resource.size < 10 * 1024 * 1024;
    }
    
    // Profile Pictures (future use)
    match /profiles/{userId}/{allPaths=**} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && 
                      request.auth.uid == userId &&
                      request.resource.contentType.matches('image/.*') &&
                      request.resource.size < 5 * 1024 * 1024;
    }
    
    // Default: Deny
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

## Summary

✅ **Step 1**: Open Firebase Console → Storage → Rules
✅ **Step 2**: Copy and paste storage rules
✅ **Step 3**: Click Publish
✅ **Step 4**: Test upload in app
✅ **Step 5**: Verify files in Storage console

---

**After deploying rules, KYC photo upload will work!**
