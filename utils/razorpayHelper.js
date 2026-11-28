// Razorpay Payment Integration Helper
import { APP_CONFIG } from '../config/appConfig';

export const initiateRazorpayPayment = async (options) => {
  const { amount, orderId, name, email, phone, onSuccess, onFailure } = options;
  const amountInPaise = Math.round(amount * 100);

  const razorpayOptions = {
    key: APP_CONFIG.RAZORPAY_KEY_ID,
    amount: amountInPaise,
    currency: APP_CONFIG.PAYMENT_CURRENCY,
    name: APP_CONFIG.APP_NAME,
    description: `Order #${orderId.slice(-6).toUpperCase()}`,
    order_id: orderId,
    prefill: { name, email, contact: phone },
    theme: { color: '#4F46E5' },
    handler: function (response) {
      if (onSuccess) onSuccess(response);
    },
    modal: {
      ondismiss: function () {
        if (onFailure) onFailure({ error: 'Payment cancelled by user' });
      },
    },
  };

  try {
    const RazorpayCheckout = require('react-native-razorpay').default;
    RazorpayCheckout.open(razorpayOptions).then(onSuccess).catch(onFailure);
  } catch (error) {
    console.error('Razorpay error:', error);
    if (onFailure) onFailure({ error: 'Failed to initialize payment' });
  }
};

export default { initiateRazorpayPayment };
