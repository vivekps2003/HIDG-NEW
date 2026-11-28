# 🔴 CRITICAL: Deploy Firebase Rules Changes

## ⚠️ The Problem
Your local `firestore.rules` file has been updated, but **Firebase Console still has the OLD rules** causing wallet permission errors.

## ✅ How to Fix (3 Simple Steps)

### Step 1: Copy the Updated Rules
1. Open `firestore.rules` file in your workspace
2. **Select All** (Ctrl+A)
3. **Copy** (Ctrl+C)

### Step 2: Deploy to Firestore
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. Click **Firestore Database** (left sidebar)
4. Click **Rules** tab (top)
5. **Delete all existing text** in the editor
6. **Paste the new rules** (Ctrl+V)
7. Click **Publish** button (bottom right)
8. Wait for **green checkmark** ✅ (means success)

### Step 3: Deploy to Storage (Optional)
1. Click **Storage** (left sidebar)
2. Click **Rules** tab
3. Deploy your `storage.rules` the same way if you updated it

---

## 🔍 What Changed
- `walletTransactions` - Fixed create rule to validate `userId`
- `notifications` - Fixed create rule to validate `userId`
- `bills` - Fixed create rule with better validation

---

## 🧪 Test After Deployment
Try these in your app:
1. ✅ Add money to wallet
2. ✅ Withdraw from wallet
3. ✅ Check transactions
4. ✅ Create complaint
5. ✅ Create support ticket

---

## ❓ Still Getting Errors?
If you still see "Missing or insufficient permissions":

1. **Confirm deployed** - Check Firebase Console shows your new rules
2. **Restart app** - Close and reopen your React Native app
3. **Check user auth** - Make sure user is logged in (auth.currentUser exists)
4. **Verify uid** - Log the userId being sent matches auth.currentUser.uid
5. **Check browser console** - Look for exact error details

---

## 📝 Rules Summary

### walletTransactions
```javascript
allow read: if user is signed in AND owns the transaction
allow create: if user is signed in AND userId matches current user ID  ✅ FIXED
allow update: if false (audit trail protection)
allow delete: if false (audit trail protection)
```

### notifications
```javascript
allow read: if user owns the notification
allow create: if user is signed in AND userId matches current user ID  ✅ FIXED
allow update: if user owns the notification
allow delete: if user owns the notification
```

### bills
```javascript
allow read: if user owns related order OR is admin
allow create: if authenticated AND orderId is provided  ✅ FIXED
allow update: if admin only
allow delete: if admin only
```

---

## 🚀 Deployment Checklist
- [ ] Copied all rules from local firestore.rules
- [ ] Pasted into Firebase Console Rules editor
- [ ] Clicked Publish
- [ ] Saw green checkmark ✅
- [ ] Restarted app
- [ ] Tested wallet operations
- [ ] No more permission errors ✅
