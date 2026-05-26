// hooks/useWebSocket.js — uses websocket service directly (no React context)
import { useEffect, useState } from 'react';
import websocketService from '../services/websocket';

export const useBookingTracking = (bookingId) => {
  const [trackingStatus, setTrackingStatus] = useState('pending');
  const [mechanicLocation, setMechanicLocation] = useState(null);
  const [isConnected, setIsConnected] = useState(websocketService.isConnected);

  useEffect(() => {
    const onConnected = () => setIsConnected(true);
    const onDisconnected = () => setIsConnected(false);
    const onBookingUpdate = (data) => {
      if (data?.bookingId?.toString() === bookingId?.toString()) {
        setTrackingStatus(data.status || 'updated');
      }
    };

    const handleLocationUpdate = (data) => {
      if (data?.bookingId?.toString() === bookingId?.toString()) {
        if (data.latitude != null && data.longitude != null) {
          setMechanicLocation({ latitude: data.latitude, longitude: data.longitude });
        }
      }
    };

    websocketService.on('connected', onConnected);
    websocketService.on('disconnected', onDisconnected);
    websocketService.on('booking_update', onBookingUpdate);
    websocketService.on('location_update', handleLocationUpdate);

    // Subscribe to dynamic STOMP location topics
    let unsubscribeLocation = null;
    if (websocketService.isConnected && bookingId) {
      unsubscribeLocation = websocketService.subscribeToLocation(bookingId, (loc) => {
        setMechanicLocation({ latitude: loc.latitude, longitude: loc.longitude });
      });
    }

    // Handle reconnect logic to resubscribe to location topics
    const onReconnect = () => {
      if (unsubscribeLocation) unsubscribeLocation();
      if (bookingId) {
        unsubscribeLocation = websocketService.subscribeToLocation(bookingId, (loc) => {
          setMechanicLocation({ latitude: loc.latitude, longitude: loc.longitude });
        });
      }
    };
    websocketService.on('connected', onReconnect);

    return () => {
      websocketService.off('connected', onConnected);
      websocketService.off('disconnected', onDisconnected);
      websocketService.off('booking_update', onBookingUpdate);
      websocketService.off('location_update', handleLocationUpdate);
      websocketService.off('connected', onReconnect);
      if (unsubscribeLocation) unsubscribeLocation();
    };
  }, [bookingId]);

  return { mechanicLocation, trackingStatus, isConnected };
};

export const useWsNotifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    const notifs = await websocketService.getNotifications();
    setNotifications(notifs);
    setUnreadCount(notifs.filter((n) => !n.read).length);
    setLoading(false);
  };

  useEffect(() => {
    loadNotifications();
    const refresh = () => loadNotifications();
    websocketService.on('new_notification', refresh);
    websocketService.on('notifications_updated', refresh);
    return () => {
      websocketService.off('new_notification', refresh);
      websocketService.off('notifications_updated', refresh);
    };
  }, []);

  return {
    notifications,
    unreadCount,
    loading,
    markAsRead: (id) => websocketService.markAsRead(id),
    markAllAsRead: () => websocketService.markAllAsRead(),
    refresh: loadNotifications,
  };
};
