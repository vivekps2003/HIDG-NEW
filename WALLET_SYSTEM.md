# Wallet System Documentation

## Overview
The wallet system enables automatic money distribution after order completion. Agencies pay the total amount via their wallet, and the system automatically distributes funds to sellers, pickup agents, and admin.

## Key Features

### 1. **Wallet Balance Management**
- Every user has a `walletBalance` field in their Firestore user document
- Users can add money to their wallet (minimum ₹100)
- Users can withdraw money from their wallet (minimum ₹500)
- Real-time balance updates

### 2. **Transaction History**
- All wallet transactions are stored in `walletTransactions` collection
- Each transaction includes:
  - `userId`: User who performed the transaction
  - `amount`: Transaction amount (positive for credit, negative for debit)
  - `type`: 'credit' or 'debit'
  - `description`: Human-readable description
  - `orderId`: Related order ID (if applicable)
  - `createdAt`: Timestamp

### 3. **Automatic Payment Distribution**
When an agency pays for an order, the system automatically:
1. **Deducts** total amount from agency wallet
2. **Credits** seller wallet with net amount (after commissions)
3. **Credits** pickup agent wallet with commission (if applicable)
4. **Credits** admin wallet with platform commission
5. **Updates** order status to 'completed'
6. **Sends** notifications to all parties

## Commission Structure

### Admin Commission: ₹0.25 per kg
- Fixed rate per kilogram of scrap
- Example: 100 kg order = ₹25 admin commission

### Pickup Agent Commission: Variable
- Set by agency when assigning pickup agent
- Stored as `commissionPerKg` in order
- Example: ₹2/kg for 100 kg = ₹200 pickup commission

### Seller Net Amount: Calculation
```
Total Amount = Weight × Price per kg
Admin Commission = Weight × ₹0.25
Pickup Commission = Weight × commissionPerKg (if pickup agent assigned)
Seller Net Amount = Total Amount - Admin Commission - Pickup Commission
```

## Payment Flow

### Before Wallet System (Old Flow)
```
Order Status: pending → accepted → picked_up → weight_verified → verified → paid → completed
```

### With Wallet System (New Flow)
```
Order Status: pending → accepted → picked_up → weight_verified → verified → completed
```

**Key Change**: Payment directly completes the order. No separate 'paid' status needed.

## Implementation Files

### 1. **walletHelper.js**
Core wallet operations:
- `addToWallet(userId, amount, type, description, orderId)` - Add money to wallet
- `deductFromWallet(userId, amount, description, orderId)` - Deduct money from wallet
- `distributePayment(orderId, order)` - Automatic distribution after payment
- `getWalletBalance(userId)` - Get current wallet balance

### 2. **WalletScreen.js**
User interface for wallet:
- Display current balance
- Add money to wallet (demo mode - integrate payment gateway in production)
- Withdraw money to bank account
- View transaction history
- Navigate to order details from transactions

### 3. **WeightVerificationScreen.js** (Updated)
- Changed admin commission from 5% to ₹0.25/kg
- Calculates distribution amounts before verification
- Shows breakdown to agency before confirming

### 4. **PaymentScreen.js** (Updated)
- Removed manual payment methods (UPI, Card, Net Banking, Cash)
- Uses wallet-based payment only
- Calls `distributePayment()` to automatically distribute funds
- Shows distribution breakdown before payment
- Sends notifications to all parties after successful payment

### 5. **OrderTracking.js** (Updated)
- Removed 'paid' status from order flow
- Payment directly completes order
- Updated status steps array

### 6. **profile.js** (Updated)
- Added "My Wallet" link in profile menu
- Navigates to WalletScreen

### 7. **App.js** (Updated)
- Added WalletScreen route registration

## Database Schema

### User Document (Firestore)
```javascript
{
  uid: "user123",
  name: "John Doe",
  email: "john@example.com",
  role: "seller",
  walletBalance: 5000.00, // NEW FIELD
  // ... other fields
}
```

### Wallet Transaction Document (Firestore)
```javascript
{
  userId: "user123",
  amount: 1500.00, // Positive for credit, negative for debit
  type: "credit", // or "debit"
  description: "Payment received for Order #ABC123",
  orderId: "order_id_here", // Optional
  createdAt: Timestamp,
}
```

### Order Document (Firestore) - Updated Fields
```javascript
{
  // ... existing fields
  
  // Weight verification adds these:
  adminCommission: 25.00, // ₹0.25 × 100 kg
  sellerNetAmount: 4975.00, // After deducting commissions
  totalCommission: 200.00, // Pickup agent commission
  
  // Payment distribution adds these:
  paymentDistribution: {
    totalPaid: 5200.00,
    sellerAmount: 4975.00,
    pickupAgentAmount: 200.00,
    adminCommission: 25.00,
    distributionStatus: "completed",
    distributedAt: Timestamp,
  },
  
  status: "completed", // Updated after payment
  completedAt: Timestamp,
}
```

## Usage Examples

### Example 1: Seller Receives Payment
```
Order Details:
- Weight: 100 kg
- Price: ₹50/kg
- Total: ₹5000
- Pickup Commission: ₹2/kg = ₹200
- Admin Commission: ₹0.25/kg = ₹25

Distribution:
✓ Agency pays: ₹5000 (deducted from wallet)
✓ Seller receives: ₹4775 (₹5000 - ₹200 - ₹25)
✓ Pickup agent receives: ₹200
✓ Admin receives: ₹25
```

### Example 2: Order Without Pickup Agent
```
Order Details:
- Weight: 50 kg
- Price: ₹40/kg
- Total: ₹2000
- Pickup Commission: ₹0 (no pickup agent)
- Admin Commission: ₹0.25/kg = ₹12.50

Distribution:
✓ Agency pays: ₹2000 (deducted from wallet)
✓ Seller receives: ₹1987.50 (₹2000 - ₹12.50)
✓ Admin receives: ₹12.50
```

## Security Considerations

1. **Insufficient Balance Check**: System checks agency wallet balance before deducting
2. **Transaction Atomicity**: All wallet operations are wrapped in try-catch blocks
3. **Transaction Records**: Every wallet operation creates a transaction record for audit trail
4. **Error Handling**: If distribution fails, agency is not charged

## Future Enhancements

1. **Payment Gateway Integration**: Replace demo "Add Money" with real payment gateway (Razorpay, Stripe, etc.)
2. **Bank Account Verification**: Verify bank accounts before allowing withdrawals
3. **Withdrawal Processing**: Implement actual bank transfer for withdrawals
4. **Transaction Disputes**: Add dispute resolution system
5. **Wallet Limits**: Set maximum wallet balance limits for security
6. **Refund System**: Implement refund mechanism for cancelled orders
7. **Wallet Freeze**: Admin ability to freeze wallets for suspicious activity

## Testing Checklist

- [ ] User can view wallet balance
- [ ] User can add money to wallet (demo mode)
- [ ] User can withdraw money from wallet
- [ ] Transaction history displays correctly
- [ ] Agency can pay for order via wallet
- [ ] Payment fails if insufficient balance
- [ ] Seller receives correct net amount
- [ ] Pickup agent receives correct commission
- [ ] Admin receives correct commission (₹0.25/kg)
- [ ] Order status updates to 'completed' after payment
- [ ] All parties receive payment notifications
- [ ] Transaction records are created for all operations

## Support

For issues or questions about the wallet system, contact the development team.
