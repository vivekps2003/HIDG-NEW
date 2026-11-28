# Firebase Storage Setup Guide - Step by Step

## Problem
KYC images cannot be uploaded because Firebase Storage is not properly configured.

## Solution - Follow These Exact Steps

---

## STEP 1: Enable Firebase Storage

### 1.1 Open Firebase Console
1. Go to: https://console.firebase.google.com
2. Select your project
3. Look at the left sidebar

### 1.2 Click on Storage
1. In the left menu, click **"Storage"**
2. If you see **"Get Started"** button, click it
3. If Storage is already enabled, skip to Step 2

### 1.3 Initialize Storage
1. Click **"Get Started"**
2. You'll see a dialog about Security Rules
3. Click **"Next"**
4. Choose a location (select closest to your users):
   - `us-central1` (United States)
   - `europe-west1` (Belgium)
   - `asia-south1` (Mumbai)
5. Click **"Done"**
6. Wait for Storage to initialize (10-20 seconds)

---

## STEP 2: Configure Storage Rules

### 2.1 Go to Rules Tab
1. In Storage section, click **"Rules"** tab (top of page)
2. You'll see a text editor with current rules

### 2.2 Copy These Rules
**IMPORTANT**: Copy this EXACTLY as shown:

```javascript
rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {
    
    // KYC Documents - Users can upload to their own folder
    match /kyc/{userId}/{allPaths=**} {
      // Allow read if:
      // - User is authenticated AND
      // - User owns the document OR user is admin
      allow read: if request.auth != null && 
                     (request.auth.uid == userId || 
                      get(/databases/(default)/documents/users/$(request.auth.uid)).data.role == 'admin');
      
      // Allow write if:
      // - User is authenticated AND
      // - User is uploading to their own folder AND
      // - File size is less than 10MB
      allow write: if request.auth != null && 
                      request.auth.uid == userId &&
                      request.resource.size < 10 * 1024 * 1024;
    }
    
    // Default: Deny all other access
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

### 2.3 Paste and Publish
1. **Select all** existing text in the editor (Ctrl+A / Cmd+A)
2. **Delete** it
3. **Paste** the rules above
4. Click **"Publish"** button (top right)
5. Wait for confirmation message: "Rules published successfully"

---

## STEP 3: Verify Storage Bucket

### 3.1 Check Storage Bucket Name
1. In Firebase Console, go to **Project Settings** (gear icon)
2. Scroll down to **"Your apps"** section
3. Find **"storageBucket"** value
4. It should look like: `your-project-id.appspot.com`

### 3.2 Verify in .env File
1. Open your project's `.env` file
2. Check this line:
   ```
   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
   ```
3. Make sure it matches the bucket name from Firebase Console

---

## STEP 4: Test the Upload

### 4.1 Run Your App
```bash
npm start
# or
npx expo start
```

### 4.2 Test KYC Upload
1. Open app on your device/emulator
2. Login with a test account
3. Navigate to KYC Verification screen
4. Fill in all fields
5. Select images (Document Front, Back, Selfie)
6. Click **"Submit KYC"**
7. Watch the progress (0-100%)

### 4.3 Check Console Logs
You should see:
```
Starting upload for Document Front
URI: file:///...
Path: kyc/USER_ID/document_front_1234567890.jpg
Fetching image as blob...
Blob size: 245678 bytes, type: image/jpeg
Creating storage reference...
Storage ref created: kyc/USER_ID/document_front_1234567890.jpg
Starting upload task...
Upload Document Front: 25%
Upload Document Front: 50%
Upload Document Front: 75%
Upload Document Front: 100%
Upload complete for Document Front
Download URL obtained: https://firebasestorage.googleapis.com/...
```

### 4.4 Verify in Firebase Console
1. Go to Firebase Console → Storage → Files
2. You should see a folder: `kyc/`
3. Inside: `{userId}/`
4. Inside that: 
   - `document_front_1234567890.jpg`
   - `document_back_1234567890.jpg`
   - `selfie_1234567890.jpg`

---

## STEP 5: Verify in Firestore

### 5.1 Check User Document
1. Go to Firebase Console → Firestore Database
2. Click on **"users"** collection
3. Find your test user document
4. Check these fields:
   ```
   kycStatus: "pending"
   kycSubmittedAt: Timestamp
   kycData: {
     documentFrontURL: "https://firebasestorage.googleapis.com/..."
     documentBackURL: "https://firebasestorage.googleapis.com/..."
     selfieURL: "https://firebasestorage.googleapis.com/..."
     fullName: "..."
     documentType: "Aadhaar"
     ...
   }
   ```

---

## Common Errors & Solutions

### Error: "storage/unauthorized"
**Cause**: Storage rules not configured or published
**Solution**: 
1. Go to Storage → Rules
2. Copy and paste the rules from Step 2.2
3. Click Publish
4. Wait 30 seconds and try again

### Error: "storage/retry-limit-exceeded"
**Cause**: Network issue or Firebase quota exceeded
**Solution**:
1. Check internet connection
2. Try again after 1 minute
3. Check Firebase usage quota

### Error: "storage/unknown"
**Cause**: Storage not initialized
**Solution**:
1. Go to Storage in Firebase Console
2. Click "Get Started" if you see it
3. Complete initialization

### Error: "Permission denied"
**Cause**: User not authenticated or rules incorrect
**Solution**:
1. Verify user is logged in
2. Check Storage rules match Step 2.2 exactly
3. Republish rules

### Error: "storage is not defined"
**Cause**: Firebase Storage not initialized in code
**Solution**: Already fixed in `firebase.js`

---

## Quick Checklist

Before testing, verify:

- [ ] Firebase Storage is enabled in console
- [ ] Storage rules are published (from Step 2.2)
- [ ] Storage bucket name matches in .env file
- [ ] User is authenticated (logged in)
- [ ] App is restarted after changes
- [ ] Internet connection is active

---

## Visual Guide

### Where to Find Storage in Firebase Console:

```
Firebase Console
├── Project Overview
├── Authentication
├── Firestore Database  ← Your Firestore rules
├── Storage             ← Click here!
│   ├── Files           ← View uploaded files
│   └── Rules           ← Configure rules here
├── Hosting
└── ...
```

### Storage Rules Location:

```
Firebase Console → Storage → Rules Tab

[Rules Editor]
rules_version = '2';
service firebase.storage {
  ...
}

[Publish Button] ← Click to save
```

### Expected File Structure:

```
Storage Root
└── kyc/
    ├── user123/
    │   ├── document_front_1234567890.jpg
    │   ├── document_back_1234567890.jpg
    │   └── selfie_1234567890.jpg
    ├── user456/
    │   ├── document_front_9876543210.jpg
    │   └── selfie_9876543210.jpg
    └── ...
```

---

## Testing Commands

### Check if Storage is initialized:
```javascript
// In your app console
import { storage } from './firebase';
console.log('Storage:', storage);
console.log('Bucket:', storage.app.options.storageBucket);
```

### Test upload manually:
```javascript
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { storage, auth } from './firebase';

const testUpload = async () => {
  try {
    const testRef = ref(storage, `test/${auth.currentUser.uid}/test.txt`);
    await uploadString(testRef, 'Hello World');
    const url = await getDownloadURL(testRef);
    console.log('✅ Test upload success:', url);
    alert('Upload works!');
  } catch (error) {
    console.error('❌ Test upload failed:', error);
    alert('Upload failed: ' + error.message);
  }
};

testUpload();
```

---

## Summary

### What You Need to Do:

1. ✅ **Enable Storage** in Firebase Console
2. ✅ **Copy & Paste Rules** from Step 2.2
3. ✅ **Click Publish**
4. ✅ **Test Upload** in your app

### Time Required:
- **5 minutes** if you follow steps exactly

### After Setup:
- ✅ KYC uploads will work
- ✅ Progress tracking (0-100%)
- ✅ Files stored in Firebase Storage
- ✅ URLs saved in Firestore
- ✅ Admin can view documents

---

## Need Help?

### If upload still fails:

1. **Check console logs** - Look for error codes
2. **Verify rules** - Make sure they match exactly
3. **Wait 30 seconds** - Rules take time to propagate
4. **Restart app** - Clear cache and restart
5. **Check Firebase status** - Visit status.firebase.google.com

### Contact Support:
- Firebase Support: https://firebase.google.com/support
- Check Firebase Status: https://status.firebase.google.com

---

**Follow these steps exactly and KYC upload will work!** 🎉
