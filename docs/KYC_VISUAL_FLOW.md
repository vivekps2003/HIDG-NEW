# KYC Verification System - Visual Flow

## 🔄 Complete KYC Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER REGISTRATION                         │
│                                                                  │
│  User Type: Seller / Agency / Pickup Agent / Scrap Center      │
│                                                                  │
│  ✅ Registration Complete                                        │
│  📝 kycStatus: 'not_submitted'                                  │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                      USER HOME SCREEN                            │
│                                                                  │
│  ⚠️  KYC Banner Displayed (Yellow)                              │
│  "Complete KYC Verification"                                     │
│  [Complete Now] button                                           │
│                                                                  │
│  ❌ Critical actions blocked:                                    │
│     - Create orders                                              │
│     - Accept orders                                              │
│     - Accept pickups                                             │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                   KYC SUBMISSION SCREEN                          │
│                                                                  │
│  📋 User fills form:                                            │
│     • Full Name                                                  │
│     • Document Type (Aadhaar/PAN/DL)                            │
│     • Document Number                                            │
│     • Complete Address                                           │
│     • City, State, Pincode                                       │
│                                                                  │
│  📸 Upload documents:                                            │
│     • Document Front Image                                       │
│     • Document Back Image (if Aadhaar)                          │
│     • Selfie with Document                                       │
│                                                                  │
│  [Submit KYC] button                                             │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    FIREBASE STORAGE                              │
│                                                                  │
│  📁 kyc/{userId}/                                               │
│     ├── document_front.jpg                                       │
│     ├── document_back.jpg                                        │
│     └── selfie.jpg                                               │
│                                                                  │
│  📝 Firestore users/{userId}:                                   │
│     kycStatus: 'pending'                                         │
│     kycSubmittedAt: Timestamp                                    │
│     kycData: { ... }                                             │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                      USER HOME SCREEN                            │
│                                                                  │
│  ℹ️  KYC Banner Updated (Blue)                                  │
│  "KYC Under Review"                                              │
│  "Your documents are being verified by admin"                    │
│  [View Status] button                                            │
│                                                                  │
│  ❌ Critical actions still blocked                               │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    ADMIN KYC REVIEW PANEL                        │
│                                                                  │
│  👤 Admin Dashboard → KYC Review Tab                            │
│                                                                  │
│  🔔 Pending Badge: "5 pending review"                           │
│                                                                  │
│  🔽 Filter Dropdown:                                             │
│     • All                                                        │
│     • Pending ✓                                                  │
│     • Approved                                                   │
│     • Rejected                                                   │
│                                                                  │
│  📋 KYC Submission Card:                                        │
│     • User name & email                                          │
│     • Entity type badge                                          │
│     • Document details                                           │
│     • Uploaded documents (tap to view)                           │
│     • [Reject] [Approve KYC] buttons                            │
└─────────────────────────────────────────────────────────────────┘
                              ↓
                    ┌─────────┴─────────┐
                    ↓                   ↓
        ┌───────────────────┐  ┌───────────────────┐
        │   ADMIN APPROVES  │  │   ADMIN REJECTS   │
        │                   │  │                   │
        │  ✅ kycStatus:    │  │  ❌ kycStatus:    │
        │     'approved'    │  │     'rejected'    │
        │                   │  │                   │
        │  📝 kycReviewedAt │  │  📝 Rejection     │
        │     Timestamp     │  │     reason added  │
        └───────────────────┘  └───────────────────┘
                    ↓                   ↓
        ┌───────────────────┐  ┌───────────────────┐
        │  USER HOME SCREEN │  │  USER HOME SCREEN │
        │                   │  │                   │
        │  ✅ No KYC Banner │  │  ⚠️  KYC Banner   │
        │     (Hidden)      │  │     (Red)         │
        │                   │  │                   │
        │  ✅ Full Access:  │  │  "KYC Rejected"   │
        │     • Create      │  │  "Please resubmit"│
        │       orders      │  │                   │
        │     • Accept      │  │  [Resubmit] btn   │
        │       orders      │  │                   │
        │     • Accept      │  │  ❌ Actions still │
        │       pickups     │  │     blocked       │
        │     • All features│  │                   │
        └───────────────────┘  └───────────────────┘
                                        ↓
                            ┌───────────────────────┐
                            │  User clicks          │
                            │  [Resubmit]           │
                            │                       │
                            │  → Back to KYC        │
                            │    Submission Screen  │
                            └───────────────────────┘
```

## 📱 Screen-by-Screen Flow

### 1. Registration Screen
```
┌─────────────────────────┐
│  Create Account         │
│                         │
│  [Personal Info]        │
│  [Account Type]         │
│  [Organization Details] │
│                         │
│  [Create Account] ──────┼──→ kycStatus: 'not_submitted'
└─────────────────────────┘
```

### 2. Home Screen (Not Submitted)
```
┌─────────────────────────────────────┐
│  ⚠️  Complete KYC Verification      │
│  Verify your identity to unlock     │
│  all features                       │
│  [Complete Now →]                   │
└─────────────────────────────────────┘
│  Dashboard Content                  │
│  (Limited access)                   │
└─────────────────────────────────────┘
```

### 3. Create Order Screen (Blocked)
```
┌─────────────────────────────────────┐
│  🛡️  KYC Verification Required      │
│                                     │
│  Complete KYC verification to       │
│  create orders                      │
│                                     │
│  [Complete KYC]                     │
└─────────────────────────────────────┘
```

### 4. KYC Submission Screen
```
┌─────────────────────────────────────┐
│  KYC Verification                   │
│  Complete KYC to access all features│
├─────────────────────────────────────┤
│  Full Name: [____________]          │
│  Document Type: [Aadhaar ▼]        │
│  Document Number: [____________]    │
│  Address: [____________________]    │
│  City: [____________]               │
│  State: [____________]              │
│  Pincode: [______]                  │
│                                     │
│  Document Front: [📷 Upload]       │
│  Document Back: [📷 Upload]        │
│  Selfie: [📷 Upload]               │
│                                     │
│  [Submit KYC]                       │
└─────────────────────────────────────┘
```

### 5. Home Screen (Pending)
```
┌─────────────────────────────────────┐
│  ℹ️  KYC Under Review               │
│  Your documents are being verified  │
│  by admin                           │
│  [View Status →]                    │
└─────────────────────────────────────┘
│  Dashboard Content                  │
│  (Still limited access)             │
└─────────────────────────────────────┘
```

### 6. Admin KYC Review
```
┌─────────────────────────────────────┐
│  KYC Review          🔔 5 pending   │
│  5 pending review                   │
├─────────────────────────────────────┤
│  [🔽 Pending ▼]                     │
├─────────────────────────────────────┤
│  ┌───────────────────────────────┐ │
│  │ 🛡️  John's Shop               │ │
│  │ john@example.com              │ │
│  │ [Shop] [PENDING]              │ │
│  │                               │ │
│  │ Document: Aadhaar             │ │
│  │ Number: XXXX XXXX 1234        │ │
│  │ City: Mumbai, Maharashtra     │ │
│  │                               │ │
│  │ Documents:                    │ │
│  │ ✅ Front [View]               │ │
│  │ ✅ Back [View]                │ │
│  │ ✅ Selfie [View]              │ │
│  │                               │ │
│  │ [Reject] [Approve KYC]        │ │
│  └───────────────────────────────┘ │
└─────────────────────────────────────┘
```

### 7. Home Screen (Approved)
```
┌─────────────────────────────────────┐
│  Dashboard                          │
│  Welcome back, John! ✅             │
├─────────────────────────────────────┤
│  [Create Order]                     │
│  [View Agencies]                    │
│  [My Orders]                        │
│  [Profile]                          │
│                                     │
│  ✅ Full access granted             │
└─────────────────────────────────────┘
```

### 8. Home Screen (Rejected)
```
┌─────────────────────────────────────┐
│  ⚠️  KYC Rejected                   │
│  Please resubmit with correct       │
│  documents                          │
│  [Resubmit →]                       │
└─────────────────────────────────────┘
│  Dashboard Content                  │
│  (Limited access)                   │
└─────────────────────────────────────┘
```

## 🎨 Status Color Coding

```
┌──────────────┬──────────┬────────────┬──────────────┐
│ Status       │ Color    │ Icon       │ Action       │
├──────────────┼──────────┼────────────┼──────────────┤
│ not_submitted│ Yellow   │ 🛡️ Shield  │ Complete Now │
│ pending      │ Blue     │ ⏰ Clock   │ View Status  │
│ approved     │ Green    │ ✅ Check   │ (Hidden)     │
│ rejected     │ Red      │ ⚠️ Alert   │ Resubmit     │
└──────────────┴──────────┴────────────┴──────────────┘
```

## 🔐 Access Control Matrix

```
┌─────────────────┬──────────┬─────────┬──────────┬──────────┐
│ Action          │ Not Sub. │ Pending │ Approved │ Rejected │
├─────────────────┼──────────┼─────────┼──────────┼──────────┤
│ View Agencies   │    ✅    │   ✅    │    ✅    │    ✅    │
│ View Rates      │    ✅    │   ✅    │    ✅    │    ✅    │
│ Create Orders   │    ❌    │   ❌    │    ✅    │    ❌    │
│ Accept Orders   │    ❌    │   ❌    │    ✅    │    ❌    │
│ Accept Pickups  │    ❌    │   ❌    │    ✅    │    ❌    │
│ Set Rates       │    ❌    │   ❌    │    ✅    │    ❌    │
│ View Profile    │    ✅    │   ✅    │    ✅    │    ✅    │
└─────────────────┴──────────┴─────────┴──────────┴──────────┘
```

## 📊 Admin Filter States

```
Filter Dropdown:
┌─────────────────────┐
│ Filter by Status    │
├─────────────────────┤
│ All                 │
│ Pending         ✓   │
│ Approved            │
│ Rejected            │
└─────────────────────┘

Results:
┌─────────────────────┐
│ 5 pending KYCs      │
│ shown               │
└─────────────────────┘
```

---

**This visual guide shows the complete user journey through the KYC verification system.**
