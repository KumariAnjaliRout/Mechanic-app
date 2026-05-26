// utils/socketScreen.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import websocketService from '../services/websocket';

/**
 * Call this ONCE from home.js to connect with the real userId.
 * Reads userId from AsyncStorage so it always passes a valid ID.
 */
export async function connectCustomerSocket() {
  try {
    const userDataRaw = await AsyncStorage.getItem('userData');
    const user = userDataRaw ? JSON.parse(userDataRaw) : null;
    const userId = user?.id?.toString();

    if (!userId || userId === 'undefined' || userId === 'null') {
      console.log('[Socket] No userId in storage — cannot connect');
      return;
    }

    console.log('[Socket] Connecting customer socket with userId:', userId);
    await websocketService.connect(userId);
  } catch (e) {
    console.log('[Socket] connectCustomerSocket error:', e);
  }
}

/**
 * Bind WebSocket status and notification events to screen state setters.
 * Call this in useEffect on any screen that wants live updates.
 * Returns a cleanup function — use it as the useEffect return.
 *
 * Usage:
 *   useEffect(() => {
 *     return bindSocketStatus({ setConnectionStatus, setIsConnected, setUnreadCount, setLatestNotification });
 *   }, []);
 */
export function bindSocketStatus({
  setConnectionStatus,
  setIsConnected,
  setUnreadCount,
  setLatestNotification,
} = {}) {
  const onConnected = () => {
    setConnectionStatus?.('connected');
    setIsConnected?.(true);
  };

  const onDisconnected = () => {
    setConnectionStatus?.('disconnected');
    setIsConnected?.(false);
  };

  const onError = () => {
    setConnectionStatus?.('error');
    setIsConnected?.(false);
  };

  const onNewNotification = async (notification) => {
    setLatestNotification?.(notification);
    if (setUnreadCount) {
      const count = await websocketService.getUnreadCount();
      setUnreadCount(count);
    }
  };

  const onNotificationsUpdated = async (notifications) => {
    if (setUnreadCount) {
      const count = notifications.filter((n) => !n.read).length;
      setUnreadCount(count);
    }
  };

  websocketService.on('connected', onConnected);
  websocketService.on('disconnected', onDisconnected);
  websocketService.on('error', onError);
  websocketService.on('new_notification', onNewNotification);
  websocketService.on('notifications_updated', onNotificationsUpdated);

  // Sync current state immediately
  if (websocketService.isConnected) {
    setConnectionStatus?.('connected');
    setIsConnected?.(true);
  }

  // Load current unread count immediately
  if (setUnreadCount) {
    websocketService.getUnreadCount().then(setUnreadCount);
  }

  return () => {
    websocketService.off('connected', onConnected);
    websocketService.off('disconnected', onDisconnected);
    websocketService.off('error', onError);
    websocketService.off('new_notification', onNewNotification);
    websocketService.off('notifications_updated', onNotificationsUpdated);
  };
}