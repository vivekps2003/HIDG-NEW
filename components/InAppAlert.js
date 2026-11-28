import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { auth, db } from '../firebase';
import {
  collection, query, where, orderBy, limit, onSnapshot, doc, updateDoc,
} from 'firebase/firestore';

// Map notification type → icon + color
const TYPE_CONFIG = {
  new_order:            { icon: 'receipt-outline',         color: '#F59E0B', bg: '#FFFBEB', border: '#FDE68A' },
  order_accepted:       { icon: 'checkmark-circle-outline', color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
  order_rejected:       { icon: 'close-circle-outline',    color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
  order_update:         { icon: 'cube-outline',            color: '#0891B2', bg: '#ECFEFF', border: '#A5F3FC' },
  pickup_assigned:      { icon: 'bicycle-outline',         color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE' },
  pickup_started:       { icon: 'navigate-outline',        color: '#0891B2', bg: '#ECFEFF', border: '#A5F3FC' },
  pickup_completed:     { icon: 'cube-outline',            color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
  weight_verified:      { icon: 'scale-outline',           color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE' },
  payment_distributed:  { icon: 'wallet-outline',          color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
  payment_received:     { icon: 'cash-outline',            color: '#0891B2', bg: '#ECFEFF', border: '#A5F3FC' },
  order_completed:      { icon: 'ribbon-outline',          color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
  weight_accepted:      { icon: 'checkmark-done-outline',  color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
};

const DEFAULT_CONFIG = { icon: 'notifications-outline', color: '#6B7280', bg: '#F9FAFB', border: '#E5E7EB' };

// Decide where to navigate on tap
function resolveNavTarget(notification) {
  const { type, orderId } = notification;
  if (type === 'new_order') return { screen: 'UnifiedTabs', params: undefined };
  if (orderId) return { screen: 'NotificationsScreen', params: undefined };
  return { screen: 'NotificationsScreen', params: undefined };
}

export default function InAppAlert() {
  const navigation = useNavigation();
  const [alert, setAlert] = useState(null); // { id, type, message, orderId }
  const slideAnim = useRef(new Animated.Value(-120)).current;
  const timerRef = useRef(null);
  const shownIds = useRef(new Set());
  const isFirstLoad = useRef(true);

  const dismiss = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: -120, duration: 250, useNativeDriver: true,
    }).start(() => setAlert(null));
    if (timerRef.current) clearTimeout(timerRef.current);
  }, [slideAnim]);

  const show = useCallback((notif) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setAlert(notif);
    slideAnim.setValue(-120);
    Animated.spring(slideAnim, {
      toValue: 0, useNativeDriver: true, tension: 80, friction: 10,
    }).start();
    timerRef.current = setTimeout(dismiss, 4500);
  }, [slideAnim, dismiss]);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      where('read', '==', false),
      orderBy('createdAt', 'desc'),
      limit(1)
    );

    const unsub = onSnapshot(q, snap => {
      // Skip the very first snapshot (existing unread on mount)
      if (isFirstLoad.current) {
        snap.docs.forEach(d => shownIds.current.add(d.id));
        isFirstLoad.current = false;
        return;
      }
      if (snap.empty) return;
      const d = snap.docs[0];
      if (shownIds.current.has(d.id)) return;
      shownIds.current.add(d.id);
      show({ id: d.id, ...d.data() });
    });

    return () => { unsub(); if (timerRef.current) clearTimeout(timerRef.current); };
  }, [show]);

  const handleTap = async () => {
    if (!alert) return;
    // Mark as read
    try { await updateDoc(doc(db, 'notifications', alert.id), { read: true }); } catch (_) {}
    const { screen } = resolveNavTarget(alert);
    dismiss();
    navigation.navigate(screen);
  };

  if (!alert) return null;

  const cfg = TYPE_CONFIG[alert.type] || DEFAULT_CONFIG;

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: cfg.bg, borderColor: cfg.border, transform: [{ translateY: slideAnim }] },
      ]}
      pointerEvents="box-none"
    >
      <TouchableOpacity style={styles.inner} onPress={handleTap} activeOpacity={0.85}>
        <View style={[styles.iconWrap, { backgroundColor: cfg.color + '22' }]}>
          <Ionicons name={cfg.icon} size={22} color={cfg.color} />
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.title} numberOfLines={1}>New Notification</Text>
          <Text style={styles.message} numberOfLines={2}>{alert.message}</Text>
        </View>
        <TouchableOpacity onPress={dismiss} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="close" size={18} color="#6B7280" />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 54 : 40,
    left: 12,
    right: 12,
    zIndex: 9999,
    borderRadius: 16,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 10,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textWrap: { flex: 1 },
  title: { fontSize: 12, fontWeight: '700', color: '#374151', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  message: { fontSize: 13, color: '#1F2937', fontWeight: '500', lineHeight: 18 },
  closeBtn: { padding: 4, flexShrink: 0 },
});
