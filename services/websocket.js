import AsyncStorage from '@react-native-async-storage/async-storage';
import { Client } from '@stomp/stompjs';
import { getWsUrl } from '../utils/serverHost';

class WebSocketService {
  constructor() {
    this.client = null;
    this.listeners = new Map();
    this.userId = null;
    this.token = null;
    this.isConnected = false;
    this.subscriptions = new Map();
    this.pendingMessages = [];
    this.connectionWaiters = [];
    this.connecting = false;
  }

  // ─── Connection ────────────────────────────────────────────────────────────

  async connect(userIdParam) {
    const incomingId = userIdParam?.toString();

    if (this.isConnected && this.userId === incomingId) {
      console.log('[WS] Already connected for userId:', incomingId);
      return;
    }

    if (this.connecting) {
      console.log('[WS] Connection already in progress, skipping duplicate call');
      return;
    }

    this.connecting = true;

    try {
      const token = await AsyncStorage.getItem('authToken');
      const userData = await AsyncStorage.getItem('userData');
      const user = userData ? JSON.parse(userData) : null;

      this.userId = incomingId || user?.id?.toString();
      this.token = token;

      if (!this.userId) {
        console.log('[WS] No user ID found — cannot connect');
        this.emit('error', { message: 'No user ID' });
        return;
      }

      if (this.client) {
        try {
          this.subscriptions.forEach((sub) => {
            try { sub.unsubscribe(); } catch (_) {}
          });
          this.subscriptions.clear();
          this.client.deactivate();
        } catch (e) {
          console.log('[WS] Error deactivating old client:', e);
        }
        this.client = null;
        this.isConnected = false;
      }

      const brokerURL = getWsUrl();
      console.log(`[WS] Connecting → ${brokerURL}  userId=${this.userId}`);

      this.client = new Client({
        webSocketFactory: () => new WebSocket(brokerURL),
        connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
        reconnectDelay: 5000,
        heartbeatIncoming: 4000,
        heartbeatOutgoing: 4000,
        connectionTimeout: 20000,

        debug: (str) => {
          if (/error|ERROR|Connected|CONNECTED|disconnect|>>> CONNECT|<<< CONNECTED/i.test(str)) {
            console.log('[STOMP]', str);
          }
        },

        onConnect: (frame) => {
          console.log('[WS] ✅ STOMP connected, session:', frame?.headers?.session || 'n/a');
          this.isConnected = true;
          this.emit('connected', { status: 'connected' });
          this.subscribeToUserTopics();
          this.flushPendingMessages();
          this.resolveConnectionWaiters(true);
        },

        onStompError: (frame) => {
          console.log('[WS] STOMP error:', frame.headers?.message || frame.body);
          this.isConnected = false;
          this.resolveConnectionWaiters(false);
          this.emit('error', { message: frame.headers?.message || 'STOMP error' });
        },

        onWebSocketError: (error) => {
          console.log('[WS] WebSocket error:', error);
          this.isConnected = false;
          this.resolveConnectionWaiters(false);
          this.emit('error', { error });
        },

        onWebSocketClose: () => {
          console.log('[WS] WebSocket closed');
          this.isConnected = false;
          this.subscriptions.clear();
          this.resolveConnectionWaiters(false);
          this.emit('disconnected', {});
        },
      });

      this.client.activate();

    } catch (error) {
      console.log('[WS] connect() threw:', error);
      this.emit('error', { error });
    } finally {
      this.connecting = false;
    }
  }

  // ─── Subscriptions ─────────────────────────────────────────────────────────

  subscribeToUserTopics() {
    if (!this.client || !this.isConnected) {
      console.log('[WS] Cannot subscribe — not connected');
      return;
    }

    const uid = this.userId;

    if (!uid || uid === 'undefined' || uid === 'null') {
      console.log('[WS] Cannot subscribe — userId is invalid:', uid);
      this.emit('error', { message: 'Invalid userId for subscription' });
      return;
    }

    console.log('[WS] Subscribing to topics for userId:', uid);

    const subscribe = (topic, handler) => {
      try {
        if (this.subscriptions.has(topic)) {
          try { this.subscriptions.get(topic).unsubscribe(); } catch (_) {}
          this.subscriptions.delete(topic);
        }

        const sub = this.client.subscribe(topic, (message) => {
          try {
            const data = JSON.parse(message.body);
            console.log(`[WS] received on ${topic}:`, data);
            handler(data);
          } catch (e) {
            console.log(`[WS] JSON parse error on ${topic}:`, e);
          }
        });

        this.subscriptions.set(topic, sub);
        console.log(`[WS] ✅ Subscribed: ${topic}`);
      } catch (e) {
        console.log(`[WS] Failed to subscribe to ${topic}:`, e);
      }
    };

    subscribe(`/topic/user/booking/${uid}`,      (d) => this.handleBookingUpdate(d));
    subscribe(`/topic/user/billGenerate/${uid}`, (d) => this.handleBillGenerated(d));
    subscribe(`/topic/user/complete/${uid}`,     (d) => this.handleServiceCompleted(d));
  }

  subscribeToLocation(bookingId, onLocationUpdate) {
    if (!this.client || !this.isConnected) {
      console.log('[WS] Cannot subscribe to location — STOMP not connected');
      return null;
    }

    const topics = [
      `/topic/booking/location/${bookingId}`,
      `/topic/mechanic/location/${bookingId}`,
      `/topic/mechanic/location/${this.userId}`,
    ];

    const subs = [];

    topics.forEach((topic) => {
      try {
        console.log(`[WS] Subscribing to location topic: ${topic}`);
        const sub = this.client.subscribe(topic, (message) => {
          try {
            const data = JSON.parse(message.body);
            console.log(`[WS] Received location on ${topic}:`, data);

            const lat = data.latitude ?? data.lat;
            const lon = data.longitude ?? data.lon ?? data.lng;

            if (lat != null && lon != null) {
              onLocationUpdate({
                bookingId: data.bookingId ?? bookingId,
                latitude: Number(lat),
                longitude: Number(lon),
              });
            }
          } catch (e) {
            console.log(`[WS] Error parsing location message on ${topic}:`, e);
          }
        });
        subs.push(sub);
      } catch (e) {
        console.log(`[WS] Failed to subscribe to ${topic}:`, e);
      }
    });

    return () => {
      console.log(`[WS] Unsubscribing from location topics for booking ${bookingId}`);
      subs.forEach((sub) => {
        try { sub.unsubscribe(); } catch (_) {}
      });
    };
  }

  // ─── Domain handlers ───────────────────────────────────────────────────────

 handleBookingUpdate(data) {
  console.log('[WS] Booking update payload:', JSON.stringify(data, null, 2));

  const status = String(data?.status || '').toUpperCase();

  console.log('[WS] Booking status from backend:', status);

  switch (status) {

    // ───────────────── ACCEPTED ─────────────────
    case 'ACCEPTED': {

      // Optional location update
      const lat = data?.latitude ?? data?.lat;
      const lon = data?.longitude ?? data?.lon ?? data?.lng;

      if (lat != null && lon != null) {
        console.log('[WS] Emitting location_update:', lat, lon);

        this.emit('location_update', {
          bookingId: data.bookingId,
          latitude: Number(lat),
          longitude: Number(lon),
        });
      }

      this.emit('booking_accepted', data);

      this.addNotification({
        title: 'Booking Accepted!',
        message: 'Your mechanic has accepted the booking request.',
        type: 'success',
        data,
      });

      break;
    }

    // ───────────────── REJECTED ─────────────────
    case 'REJECTED': {

      this.emit('booking_rejected', data);

      this.addNotification({
        title: 'Booking Rejected',
        message:
          data?.message ||
          'The mechanic rejected your booking request.',
        type: 'error',
        data,
      });

      break;
    }

    // ───────────────── IN_PROGRESS ─────────────────
    case 'IN_PROGRESS': {

      this.emit('booking_in_progress', data);

      this.addNotification({
        title: 'Service Started',
        message: 'Your mechanic has started the service.',
        type: 'info',
        data,
      });

      break;
    }

    // ───────────────── COMPLETED ─────────────────
    case 'COMPLETED': {

      this.emit('booking_completed', data);

      this.addNotification({
        title: 'Service Completed',
        message:
          data?.problem ||
          'Your service has been completed successfully.',
        type: 'success',
        data,
      });

      break;
    }

    // ───────────────── PENDING ─────────────────
    case 'PENDING': {
      console.log('[WS] Booking still pending...');
      break;
    }

    // ───────────────── UNKNOWN ─────────────────
    default: {
      console.log('[WS] Unknown booking status:', status);
    }
  }
}

  handleBillGenerated(data) {
    console.log('[WS] Bill generated payload:', data);
    this.emit('bill_generated', data);
    this.addNotification({
      title: 'Bill Generated',
      message: `Total amount: Rs. ${data.totalAmount ?? 0}`,
      type: 'info',
      data,
    });
  }

  handleServiceCompleted(data) {
    console.log('[WS] Service completed payload:', data);
    this.emit('service_completed', data);
    this.addNotification({
      title: 'Service Completed!',
      message: data.problem || 'Your service has been successfully completed.',
      type: 'success',
      data,
    });
  }

  // ─── Notifications ─────────────────────────────────────────────────────────

  addNotification(notification) {
    const newNotification = {
      id: Date.now().toString(),
      ...notification,
      time: new Date().toISOString(),
      read: false,
    };
    this.saveNotification(newNotification);
    this.emit('new_notification', newNotification);
  }

  async saveNotification(notification) {
    try {
      const existing = await AsyncStorage.getItem('notifications');
      let notifications = existing ? JSON.parse(existing) : [];
      notifications = [notification, ...notifications].slice(0, 50);
      await AsyncStorage.setItem('notifications', JSON.stringify(notifications));
      this.emit('notifications_updated', notifications);
    } catch (error) {
      console.log('[WS] Error saving notification:', error);
    }
  }

  async getNotifications() {
    try {
      const raw = await AsyncStorage.getItem('notifications');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async markAsRead(notificationId) {
    try {
      const notifications = await this.getNotifications();
      const updated = notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n
      );
      await AsyncStorage.setItem('notifications', JSON.stringify(updated));
      this.emit('notifications_updated', updated);
    } catch (error) {
      console.log('[WS] Error marking as read:', error);
    }
  }

  async markAllAsRead() {
    try {
      const notifications = await this.getNotifications();
      const updated = notifications.map((n) => ({ ...n, read: true }));
      await AsyncStorage.setItem('notifications', JSON.stringify(updated));
      this.emit('notifications_updated', updated);
    } catch (error) {
      console.log('[WS] Error marking all as read:', error);
    }
  }

  async getUnreadCount() {
    const notifications = await this.getNotifications();
    return notifications.filter((n) => !n.read).length;
  }

  // ─── Messaging ─────────────────────────────────────────────────────────────

  resolveConnectionWaiters(success) {
    const waiters = this.connectionWaiters.splice(0);
    waiters.forEach(({ resolve, reject, timer }) => {
      clearTimeout(timer);
      if (success) resolve(true);
      else reject(new Error('WebSocket not connected'));
    });
  }

  waitForConnection(timeoutMs = 8000) {
    if (this.client && this.isConnected) return Promise.resolve(true);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.connectionWaiters.findIndex((w) => w.timer === timer);
        if (idx !== -1) this.connectionWaiters.splice(idx, 1);
        reject(new Error('WebSocket connection timeout'));
      }, timeoutMs);
      this.connectionWaiters.push({ resolve, reject, timer });
      if (!this.client) {
        this.connect(this.userId).catch(reject);
      }
    });
  }

  sendMessage(destination, body, { queueIfDisconnected = true } = {}) {
    if (this.client && this.isConnected) {
      this.client.publish({ destination, body: JSON.stringify(body) });
      console.log('[WS] Sent to', destination, body);
      return true;
    }
    if (queueIfDisconnected) {
      this.pendingMessages.push({ destination, body });
      console.log('[WS] Queued message (not connected yet):', destination);
      return false;
    }
    console.log('[WS] Cannot send — not connected');
    return false;
  }

  flushPendingMessages() {
    if (!this.client || !this.isConnected || this.pendingMessages.length === 0) return;
    const queued = [...this.pendingMessages];
    this.pendingMessages = [];
    queued.forEach(({ destination, body }) => {
      this.client.publish({ destination, body: JSON.stringify(body) });
      console.log('[WS] Flushed queued message to', destination, body);
    });
  }

  // ─── Lifecycle ─────────────────────────────────────────────────────────────

  async forceReconnect(userIdParam) {
    console.log('[WS] Force reconnect requested');
    this.disconnect();
    await new Promise((r) => setTimeout(r, 300));
    await this.connect(userIdParam || this.userId);
  }

  disconnect() {
    if (this.client) {
      this.subscriptions.forEach((sub) => {
        try { sub.unsubscribe(); } catch (_) {}
      });
      this.subscriptions.clear();
      this.client.deactivate();
      this.client = null;
    }
    this.isConnected = false;
    this.pendingMessages = [];
    this.resolveConnectionWaiters(false);
  }

  // ─── Event emitter ─────────────────────────────────────────────────────────

  on(event, callback) {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push(callback);
  }

  off(event, callback) {
    if (!this.listeners.has(event)) return;
    const cbs = this.listeners.get(event);
    const idx = cbs.indexOf(callback);
    if (idx !== -1) cbs.splice(idx, 1);
  }

  emit(event, data) {
    if (!this.listeners.has(event)) return;
    this.listeners.get(event).forEach((cb) => {
      try { cb(data); } catch (e) {
        console.log(`[WS] Error in '${event}' listener:`, e);
      }
    });
  }
}

const websocketService = new WebSocketService();
export default websocketService;