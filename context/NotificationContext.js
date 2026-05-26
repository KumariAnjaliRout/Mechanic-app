// context/NotificationContext.js
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import websocketService from '../services/websocket';

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const [notifications, setNotifications] = useState([]);

  // ─── Load from storage ─────────────────────────────────────────────────────

  const reloadFromStorage = useCallback(async () => {
    const saved = await websocketService.getNotifications();
    setNotifications(saved);
  }, []);

  // ─── Boot: load saved notifications + wire storage-update events ───────────
  //
  // IMPORTANT: NotificationContext does NOT handle booking_accepted here.
  // booking.js already handles that event with full UI logic (Alert, status
  // change, mechanic movement). Handling it here too causes:
  //   - Double Alert popups
  //   - router.push('/tracking') firing while user is already on /booking
  //   - Race condition between two listeners updating the same booking state
  //
  // This context only handles storage sync so the notifications list
  // stays up to date across all screens.

  useEffect(() => {
    reloadFromStorage();

    // new_notification fires when websocketService.addNotification() is called
    // from anywhere (booking.js handlers, websocket.js domain handlers, etc.)
    const handleNew = () => reloadFromStorage();

    // notifications_updated fires after AsyncStorage is written
    const handleUpdated = (list) => setNotifications(list);

    websocketService.on('new_notification', handleNew);
    websocketService.on('notifications_updated', handleUpdated);

    return () => {
      websocketService.off('new_notification', handleNew);
      websocketService.off('notifications_updated', handleUpdated);
    };
  }, [reloadFromStorage]);

  // ─── Public API ────────────────────────────────────────────────────────────

  const addNotification = useCallback(
    async ({ title, message, type = 'info', data }) => {
      await websocketService.addNotification({ title, message, type, data });
      await reloadFromStorage();
    },
    [reloadFromStorage]
  );

  const markAsRead = useCallback(
    async (id) => {
      await websocketService.markAsRead(id);
      await reloadFromStorage();
    },
    [reloadFromStorage]
  );

  const markAllAsRead = useCallback(async () => {
    await websocketService.markAllAsRead();
    await reloadFromStorage();
  }, [reloadFromStorage]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        addNotification,
        markAsRead,
        markAllAsRead,
        unreadCount,
        reloadFromStorage,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within a <NotificationProvider>');
  }
  return ctx;
};