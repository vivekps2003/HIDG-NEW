// Order Cancellation Helper
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { canCancelOrder } from '../config/appConfig';
import { sendNotification, NotificationTemplates } from '../notificationHelper';

export const cancelOrder = async (order, cancelledBy, reason = '') => {
  // Check if order can be cancelled
  if (!canCancelOrder(order)) {
    throw new Error('Order cannot be cancelled at this stage');
  }

  try {
    // Update order status
    await updateDoc(doc(db, 'orders', order.id), {
      status: 'cancelled',
      cancelledAt: serverTimestamp(),
      cancelledBy: cancelledBy,
      cancellationReason: reason,
      updatedAt: serverTimestamp(),
    });

    // Send notifications
    if (order.agencyId && cancelledBy !== order.agencyId) {
      await sendNotification(
        order.agencyId,
        'order_cancelled',
        `Order #${order.id.slice(-6).toUpperCase()} was cancelled by ${order.sellerName || 'seller'}`,
        order.id
      );
    }

    if (order.sellerId && cancelledBy !== order.sellerId) {
      await sendNotification(
        order.sellerId,
        'order_cancelled',
        `Order #${order.id.slice(-6).toUpperCase()} was cancelled`,
        order.id
      );
    }

    if (order.pickupAgentId && cancelledBy !== order.pickupAgentId) {
      await sendNotification(
        order.pickupAgentId,
        'order_cancelled',
        `Pickup assignment #${order.id.slice(-6).toUpperCase()} was cancelled`,
        order.id
      );
    }

    return { success: true };
  } catch (error) {
    console.error('Cancel order error:', error);
    throw error;
  }
};

export default { cancelOrder };
