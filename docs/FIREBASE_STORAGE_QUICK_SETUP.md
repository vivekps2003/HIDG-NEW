# Firebase Storage - Quick Setup Card

## 🚀 3-Step Setup (5 minutes)

### Step 1: Enable Storage
```
Firebase Console → Storage → Get Started → Done
```

### Step 2: Add Rules
```
Storage → Rules → Copy rules below → Publish
```

### Step 3: Test
```
Run app → KYC Verification → Upload images
```

---

## 📋 Storage Rules (Copy & Paste)

```javascript
rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {
    
    match /kyc/{userId}/{allPaths=**} {
      allow read: if request.auth != null && 
                     (request.auth.uid == userId || 
                      get(/databases/(default)/documents/users/$(request.auth.uid)).data.role == 'admin');
      
      allow write: if request.auth != null && 
                      request.auth.uid == userId &&
                      request.resource.size < 10 * 1024 * 1024;
    }
    
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

---

## ✅ Checklist

Before testing:
- [ ] Storage enabled in Firebase Console
- [ ] Rules published (wait 30 seconds)
- [ ] User is logged in
- [ ] Internet connection active
- [ ] App restarted

---

## 🔍 Verify Upload Success

### In Firebase Console:
```
Storage → Files → kyc → {userId} → See images
```

### In Firestore:
```
Firestore → users → {userId} → Check kycData.documentFrontURL
```

### In App Console:
```
Look for: "Upload Document Front: 100%"
Look for: "Download URL obtained"
```

---

## ❌ Common Errors

| Error | Solution |
|-------|----------|
| `storage/unauthorized` | Publish rules, wait 30s |
| `storage/unknown` | Enable Storage in console |
| `storage is not defined` | Already fixed in code |
| `Permission denied` | Check user is logged in |

---

## 🎯 Expected Result

After upload:
```
✅ Progress: 0% → 100%
✅ Files in: Storage/kyc/{userId}/
✅ URLs in: Firestore/users/{userId}/kycData
✅ Status: kycStatus = "pending"
```

---

## 📞 Quick Help

**Still not working?**
1. Check console logs for error code
2. Verify rules match exactly
3. Wait 30 seconds after publishing
4. Restart app completely
5. Check Firebase status page

---

**Full Guide**: See `FIREBASE_STORAGE_SETUP_GUIDE.md`
