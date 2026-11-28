// App Configuration
// Centralized configuration for the entire app

export const APP_CONFIG = {
  // App Info
  APP_NAME: 'HID-G',
  APP_VERSION: '1.0.0',

  // Environment
  IS_PRODUCTION: true,
  ENABLE_DEBUG_SCREENS: false,

  // Platform Fee — charged to agency wallet when they ACCEPT an order
  // Admin can override this via Firestore config/platformFee
  PLATFORM_FEE_DEFAULT: 20,        // ₹20 flat per transaction
  PLATFORM_FEE_TYPE: 'flat',       // 'flat' or 'percentage'

  // Commission & Fees
  ADMIN_COMMISSION_RATE: 0.05, // 5% admin commission (legacy, kept for reference)
  MIN_ORDER_AMOUNT: 50,
  
  // Payment
  RAZORPAY_KEY_ID: 'rzp_test_YOUR_KEY_HERE',
  PAYMENT_CURRENCY: 'INR',
  
  // Push Notifications
  FCM_SERVER_KEY: 'YOUR_FCM_SERVER_KEY_HERE',
  
  // Order Settings
  ORDER_CANCELLATION_ALLOWED_STATUSES: ['pending', 'accepted'],
  ORDER_CANCELLATION_TIME_LIMIT: 30, // minutes
  
  // Contact Info
  SUPPORT_EMAIL: 'support@hidg.com',
  SUPPORT_PHONE: '+919876543210',
  SUPPORT_WHATSAPP: '919876543210',
  
  // Validation Rules
  VALIDATION: {
    MIN_PHONE_LENGTH: 10,
    MAX_PHONE_LENGTH: 10,
    MIN_PASSWORD_LENGTH: 6,
    MIN_NAME_LENGTH: 2,
    MAX_NAME_LENGTH: 50,
    MIN_ORDER_WEIGHT: 0.1,
    MAX_ORDER_WEIGHT: 10000,
  },
};

export const getAdminCommission = (amount) => {
  return amount * APP_CONFIG.ADMIN_COMMISSION_RATE;
};

export const canCancelOrder = (order) => {
  if (!order) return false;
  if (!APP_CONFIG.ORDER_CANCELLATION_ALLOWED_STATUSES.includes(order.status)) return false;
  
  if (order.createdAt?.toMillis) {
    const minutesPassed = (Date.now() - order.createdAt.toMillis()) / (1000 * 60);
    if (minutesPassed > APP_CONFIG.ORDER_CANCELLATION_TIME_LIMIT) return false;
  }
  
  return true;
};

export const validatePhone = (phone) => {
  if (!phone) return { valid: false, error: 'Phone number is required' };
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length !== APP_CONFIG.VALIDATION.MIN_PHONE_LENGTH) {
    return { valid: false, error: `Phone must be ${APP_CONFIG.VALIDATION.MIN_PHONE_LENGTH} digits` };
  }
  return { valid: true, cleaned };
};

export const validateEmail = (email) => {
  if (!email) return { valid: false, error: 'Email is required' };
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) return { valid: false, error: 'Invalid email format' };
  return { valid: true };
};

export const validatePassword = (password) => {
  if (!password) return { valid: false, error: 'Password is required' };
  if (password.length < APP_CONFIG.VALIDATION.MIN_PASSWORD_LENGTH) {
    return { valid: false, error: `Password must be at least ${APP_CONFIG.VALIDATION.MIN_PASSWORD_LENGTH} characters` };
  }
  return { valid: true };
};

export const validateName = (name) => {
  if (!name) return { valid: false, error: 'Name is required' };
  const trimmed = name.trim();
  if (trimmed.length < APP_CONFIG.VALIDATION.MIN_NAME_LENGTH) {
    return { valid: false, error: `Name must be at least ${APP_CONFIG.VALIDATION.MIN_NAME_LENGTH} characters` };
  }
  return { valid: true, trimmed };
};

export const validateWeight = (weight) => {
  if (!weight && weight !== 0) return { valid: false, error: 'Weight is required' };
  const numWeight = parseFloat(weight);
  if (isNaN(numWeight)) return { valid: false, error: 'Weight must be a number' };
  if (numWeight < APP_CONFIG.VALIDATION.MIN_ORDER_WEIGHT) {
    return { valid: false, error: `Weight must be at least ${APP_CONFIG.VALIDATION.MIN_ORDER_WEIGHT} kg` };
  }
  return { valid: true, value: numWeight };
};

export default APP_CONFIG;
