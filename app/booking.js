// app/booking.js
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useNotifications } from "../context/NotificationContext";
import websocketService from "../services/websocket";
import { useFocusEffect } from "@react-navigation/native";
import {
  clearPendingBookingWatch,
  extractBookingIdFromResponse,
  fetchLatestUserBooking,
  findBookingForAcceptancePoll,
  savePendingBookingWatch,
} from "../utils/bookingStatus";
import { getApiBaseUrl } from "../utils/serverHost";
import { bindSocketStatus } from "../utils/socketScreen";

let MapView, Marker;
if (Platform.OS !== "web") {
  const Maps = require("react-native-maps");
  MapView = Maps.default;
  Marker = Maps.Marker;
}

const { width, height } = Dimensions.get("window");

export default function BookingScreen() {
  const router = useRouter();
  const { mechanic } = useLocalSearchParams();
  const mechanicData = mechanic ? JSON.parse(mechanic) : null;
  const mapRef = useRef(null);
  const movementInterval = useRef(null);

  const [connectionStatus, setConnectionStatus] = useState("connecting");
  const [isConnected, setIsConnected] = useState(false);

  const { addNotification } = useNotifications();

  useEffect(() => {
    return bindSocketStatus({ setConnectionStatus, setIsConnected });
  }, []);

  const [loading, setLoading] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [mechanicLocation, setMechanicLocation] = useState(null);
  const [distance, setDistance] = useState(null);
  const [bookingStatus, setBookingStatus] = useState("confirming");
  const [userAddress, setUserAddress] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [mechanicAmount, setMechanicAmount] = useState("");
  const [showAmountInput, setShowAmountInput] = useState(false);
  const [eta, setEta] = useState(null);
  const [localNotifications, setLocalNotifications] = useState([]);
  const [showNotificationBadge, setShowNotificationBadge] = useState(false);
  const [problem, setProblem] = useState("General Service");
  const [bookingId, setBookingId] = useState(null);
  const [currentBookingStatus, setCurrentBookingStatus] = useState("PENDING");
  const [isMechanicMoving, setIsMechanicMoving] = useState(false);
  const [billDataForPayment, setBillDataForPayment] = useState(null);
  const [hasReceivedRealLocation, setHasReceivedRealLocation] = useState(false);

  const userLocationRef = useRef(null);
  const mechanicLocationRef = useRef(null);
  const bookingStatusRef = useRef(bookingStatus);
  const isMechanicMovingRef = useRef(isMechanicMoving);
  const bookingIdRef = useRef(bookingId);
  const hasReceivedRealLocationRef = useRef(false);

  useEffect(() => { userLocationRef.current = userLocation; }, [userLocation]);
  useEffect(() => { mechanicLocationRef.current = mechanicLocation; }, [mechanicLocation]);
  useEffect(() => { bookingStatusRef.current = bookingStatus; }, [bookingStatus]);
  useEffect(() => { isMechanicMovingRef.current = isMechanicMoving; }, [isMechanicMoving]);
  useEffect(() => { bookingIdRef.current = bookingId; }, [bookingId]);
  useEffect(() => { hasReceivedRealLocationRef.current = hasReceivedRealLocation; }, [hasReceivedRealLocation]);

  const aboutImages = [
    "https://images.unsplash.com/photo-1487754180451-c456f719a1fc?q=80&w=2070",
    "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?q=80&w=2083",
    "https://images.unsplash.com/photo-1580273916550-e323be2ae537?q=80&w=2064",
  ];

  useEffect(() => {
    getCurrentLocation();
    generateOrderNumber();
    return () => {
      if (movementInterval.current) {
        clearInterval(movementInterval.current);
      }
    };
  }, []);

  const generateOrderNumber = () => {
    const num = Math.floor(100000 + Math.random() * 900000);
    setOrderNumber(`MECH${num}`);
  };

  const startMechanicMovement = () => {
    if (isMechanicMovingRef.current) return;
    if (hasReceivedRealLocationRef.current) {
      setIsMechanicMoving(true);
      return;
    }
    setIsMechanicMoving(true);

    let step = 0;
    movementInterval.current = setInterval(() => {
      if (hasReceivedRealLocationRef.current) {
        if (movementInterval.current) {
          clearInterval(movementInterval.current);
          movementInterval.current = null;
        }
        return;
      }

      const currentUserLoc = userLocationRef.current;
      const currentMechLoc = mechanicLocationRef.current;

      if (currentMechLoc && currentUserLoc) {
        const newLat = currentMechLoc.latitude + (currentUserLoc.latitude - currentMechLoc.latitude) * 0.15;
        const newLng = currentMechLoc.longitude + (currentUserLoc.longitude - currentMechLoc.longitude) * 0.15;

        const newLoc = { latitude: newLat, longitude: newLng };
        setMechanicLocation(newLoc);
        const newDistanceStr = calculateDistance(
          currentUserLoc.latitude,
          currentUserLoc.longitude,
          newLat,
          newLng
        );
        const newDistance = parseFloat(newDistanceStr);
        const newEta = Math.max(0, Math.ceil(newDistance * 2));
        setEta(newEta);

        if (newDistance < 0.1) {
          clearInterval(movementInterval.current);
          movementInterval.current = null;
          setIsMechanicMoving(false);
        }
        step++;
        if (step > 25) {
          clearInterval(movementInterval.current);
          movementInterval.current = null;
          setIsMechanicMoving(false);
        }
      }
    }, 2500);
  };

  // ─── Manual poll (check button) ────────────────────────────────────────────

  const checkAcceptanceNow = async () => {
    const token = await AsyncStorage.getItem("authToken");
    const userDataRaw = await AsyncStorage.getItem("userData");
    const user = userDataRaw ? JSON.parse(userDataRaw) : null;
    const data = await findBookingForAcceptancePoll(
      {
        customerId: user?.id,
        mechanicId: mechanicData?.id,
        bookingId: bookingIdRef.current,
      },
      token
    );

    if (!data) {
      Alert.alert(
        "Still waiting",
        "Could not reach booking status API. Stay on this screen — we check every few seconds automatically."
      );
      return;
    }

    const status = String(data?.status || data?.bookingStatus || '').toUpperCase();

    if (status === 'ACCEPTED') {
      const msg = `Your booking has been accepted. ${mechanicData?.name || "Mechanic"} is on the way!`;
      addLocalNotification({ title: "Booking Accepted!", message: msg, type: "success" });
      Alert.alert("Booking Accepted!", msg, [{ text: "OK" }]);
      await clearPendingBookingWatch();
      setBookingStatus("enroute");
      setCurrentBookingStatus("ACCEPTED");
      startMechanicMovement();
    } else if (['DECLINED', 'REJECTED', 'CANCELLED', 'DECLINE', 'REJECT'].includes(status)) {
      const msg = "The mechanic has declined your booking request. Please try again or select another mechanic.";
      addLocalNotification({ title: "Booking Declined", message: msg, type: "error" });
      Alert.alert("Booking Declined", msg, [{ text: "OK" }]);
      await clearPendingBookingWatch();
      setBookingStatus("confirming");
      setCurrentBookingStatus("PENDING");
      setLoading(false);
    } else {
      Alert.alert("Still waiting", `Current status: ${status || "pending"}`);
    }
  };

  // ─── WebSocket listeners ───────────────────────────────────────────────────

  useEffect(() => {
    // Only handles ACCEPTED (websocket.js guarantees this event is never fired for other statuses)
    const handleBookingAccepted = (data) => {
      // Guard: ignore if already in enroute/arrived state (duplicate event protection)
      if (bookingStatusRef.current === "enroute" || bookingStatusRef.current === "arrived") {
        console.log("[BookingScreen] Ignoring duplicate booking_accepted — already enroute/arrived");
        return;
      }

      const msg =
        data?.message ||
        `Your booking has been accepted. ${mechanicData?.name || "Mechanic"} is on the way!`;

      addLocalNotification({ title: "Booking Accepted!", message: msg, type: "success" });
      Alert.alert("Booking Accepted!", msg, [{ text: "OK" }]);

      clearPendingBookingWatch();
      setBookingStatus("enroute");
      setCurrentBookingStatus("ACCEPTED");
      startMechanicMovement();
    };

    // Dedicated decline handler — completely separate from acceptance flow
    const handleBookingDeclined = async (data) => {
      console.log("[BookingScreen] Booking declined event received:", data);

      const msg =
        data?.message ||
        "The mechanic has declined your booking request. Please try again or select another mechanic.";

      addLocalNotification({ title: "Booking Declined", message: msg, type: "error" });
      Alert.alert("Booking Declined", msg, [{ text: "OK" }]);

      await clearPendingBookingWatch();
      setBookingStatus("confirming");
      setCurrentBookingStatus("PENDING");
      setLoading(false);
    };

    const handleBillGenerated = (data) => {
      console.log("💰 [BookingScreen] Bill generated event received:", JSON.stringify(data, null, 2));
      const amt = data.totalAmount ?? data.amount;
      if (amt !== undefined && amt !== null) {
        setMechanicAmount(amt.toString());
        setShowAmountInput(true);
        setBillDataForPayment(data);
        addLocalNotification({
          title: "Bill Generated",
          message: `Total amount: ₹${amt}`,
          type: "info",
        });
        console.log("💰 Successfully processed bill data, amount set to:", amt);
      } else {
        console.warn("⚠️ Received bill_generated event but no totalAmount/amount field:", data);
      }
      setCurrentBookingStatus("BILL_GENERATED");
    };

    const handleServiceCompleted = (data) => {
      console.log("✅ Service completed received:", data);
      addLocalNotification({
        title: "Service Completed!",
        message: data.problem || "Your service is successfully completed!",
        type: "success",
      });
      setCurrentBookingStatus("COMPLETED");
    };

    const handleMechanicArrived = (data) => {
      console.log("📍 Mechanic arrived received:", data);
      addLocalNotification({
        title: "Mechanic Arrived!",
        message: `${mechanicData?.name} has arrived at your location`,
        type: "success",
      });
      setBookingStatus("arrived");
      if (movementInterval.current) {
        clearInterval(movementInterval.current);
        movementInterval.current = null;
      }
    };

    const handleLocationUpdate = (data) => {
      console.log("📍 Global location update received:", data);
      if (data?.bookingId?.toString() === bookingIdRef.current?.toString()) {
        const lat = data.latitude ?? data.lat;
        const lon = data.longitude ?? data.lon ?? data.lng;
        if (lat != null && lon != null) {
          setMechanicLocation({ latitude: Number(lat), longitude: Number(lon) });
          setHasReceivedRealLocation(true);
          setIsMechanicMoving(true);

          if (movementInterval.current) {
            clearInterval(movementInterval.current);
            movementInterval.current = null;
          }

          if (userLocationRef.current) {
            const dist = calculateDistance(
              userLocationRef.current.latitude,
              userLocationRef.current.longitude,
              Number(lat),
              Number(lon)
            );
            setEta(Math.max(0, Math.ceil(parseFloat(dist) * 2)));
          }
        }
      }
    };

    websocketService.on("booking_accepted",  handleBookingAccepted);
    websocketService.on("booking_declined",  handleBookingDeclined); // ← new dedicated listener
    websocketService.on("bill_generated",    handleBillGenerated);
    websocketService.on("service_completed", handleServiceCompleted);
    websocketService.on("mechanic_arrived",  handleMechanicArrived);
    websocketService.on("location_update",   handleLocationUpdate);

    return () => {
      websocketService.off("booking_accepted",  handleBookingAccepted);
      websocketService.off("booking_declined",  handleBookingDeclined);
      websocketService.off("bill_generated",    handleBillGenerated);
      websocketService.off("service_completed", handleServiceCompleted);
      websocketService.off("mechanic_arrived",  handleMechanicArrived);
      websocketService.off("location_update",   handleLocationUpdate);
    };
  }, [mechanicData]);

  // Subscribe to dynamic STOMP location topics when enroute/arrived and connected
  useEffect(() => {
    if (!bookingId || !isConnected || (bookingStatus !== "enroute" && bookingStatus !== "arrived")) return;

    console.log("[Booking] Subscribing to dynamic location topics for booking:", bookingId);

    const handleLocation = (loc) => {
      console.log("📍 Dynamic topic mechanic location update:", loc);
      const lat = loc.latitude;
      const lon = loc.longitude;
      if (lat != null && lon != null) {
        setMechanicLocation({ latitude: Number(lat), longitude: Number(lon) });
        setHasReceivedRealLocation(true);
        setIsMechanicMoving(true);

        if (movementInterval.current) {
          clearInterval(movementInterval.current);
          movementInterval.current = null;
        }

        if (userLocationRef.current) {
          const dist = calculateDistance(
            userLocationRef.current.latitude,
            userLocationRef.current.longitude,
            Number(lat),
            Number(lon)
          );
          setEta(Math.max(0, Math.ceil(parseFloat(dist) * 2)));
        }
      }
    };

    const unsubscribe = websocketService.subscribeToLocation(bookingId, handleLocation);

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [bookingId, bookingStatus, isConnected]);

  // ─── Location ──────────────────────────────────────────────────────────────

  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied", "Allow location to book mechanic");
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      if (reverseGeocode.length > 0) {
        const addr = reverseGeocode[0];
        setUserAddress(`${addr.street || ""}, ${addr.city || addr.region || ""}`);
      }

      const userLoc = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      };
      setUserLocation(userLoc);

      if (mechanicData) {
        let mechanicLat, mechanicLng;

        if (
          mechanicData.latitude && mechanicData.longitude &&
          mechanicData.latitude !== 0 && mechanicData.longitude !== 0
        ) {
          mechanicLat = mechanicData.latitude;
          mechanicLng = mechanicData.longitude;
        } else {
          const angle = Math.random() * Math.PI * 2;
          const dist = 1 + Math.random() * 2;
          const earthRadius = 6371;
          const angular = dist / earthRadius;
          mechanicLat = userLoc.latitude + (angular * Math.cos(angle)) * (180 / Math.PI);
          mechanicLng = userLoc.longitude + (angular * Math.sin(angle)) * (180 / Math.PI) / Math.cos(userLoc.latitude * Math.PI / 180);
        }

        setMechanicLocation({ latitude: mechanicLat, longitude: mechanicLng });
        calculateDistance(userLoc.latitude, userLoc.longitude, mechanicLat, mechanicLng);
      }
    } catch (error) {
      console.log("Location error:", error);
    }
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const dist = (R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1);
    setDistance(dist);
    setEta(Math.ceil(dist * 2));
    return dist;
  };

  const addLocalNotification = (notification) => {
    const newNotif = {
      id: Date.now().toString(),
      ...notification,
      time: new Date().toISOString(),
    };
    setLocalNotifications((prev) => [newNotif, ...prev].slice(0, 10));
    setShowNotificationBadge(true);
    setTimeout(() => setShowNotificationBadge(false), 5000);
    addNotification(notification);
  };

  // ─── Booking submission ────────────────────────────────────────────────────

  const handleBooking = async () => {
    if (!userLocation) {
      Alert.alert("Error", "Could not get your location. Please try again.");
      return;
    }

    setLoading(true);
    try {
      const token = await AsyncStorage.getItem("authToken");
      const userDataRaw = await AsyncStorage.getItem("userData");
      const userData = userDataRaw ? JSON.parse(userDataRaw) : null;
      const customerId = userData?.id ? Number(userData.id) : null;

      const bookingPayload = {
        mechanicId: Number(mechanicData.id),
        problem: problem || "General Service",
        lat: Number(userLocation.latitude),
        lon: Number(userLocation.longitude),
      };

      console.log("📤 BookingRequestDTO:", bookingPayload);

      const response = await fetch(`${getApiBaseUrl()}/api/booking/mechanic`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token || ""}`,
        },
        body: JSON.stringify(bookingPayload),
      });

      const responseText = await response.text();
      console.log("📥 Booking response status:", response.status);
      console.log("📥 Booking response text:", responseText);

      let data = {};
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        data = { message: responseText };
      }

      if (response.ok) {
        let newBookingId = extractBookingIdFromResponse(data, responseText);
        if (!newBookingId && customerId) {
          const latest = await fetchLatestUserBooking(customerId, token);
          newBookingId = latest?.bookingId ?? latest?.id ?? null;
          console.log("[Booking] Resolved id from latest booking:", newBookingId);
        }
        setBookingId(newBookingId);

        await savePendingBookingWatch({
          customerId,
          mechanicId: Number(mechanicData.id),
          bookingId: newBookingId,
          startedAt: Date.now(),
        });

        console.log(`📡 Mechanic should receive on /topic/mechanic/${mechanicData.id} after REST OK`);

        setBookingStatus("waiting");
        addLocalNotification({
          title: "Booking Requested!",
          message: `Booking request sent to ${mechanicData?.name}. Waiting for mechanic to accept.`,
          type: "success",
        });
      } else {
        const errMsg = data.message || "Failed to create booking.";
        Alert.alert("Booking Failed", errMsg);
      }
    } catch (error) {
      console.log("Booking error:", error);
      Alert.alert("Error", "Could not connect to server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ─── Payment ───────────────────────────────────────────────────────────────

  const handleServiceDone = async () => {
    Alert.alert(
      "Service Completed",
      "Has the mechanic completed the service?",
      [
        { text: "Not Yet", style: "cancel" },
        {
          text: "Yes, Complete",
          onPress: async () => {
            if (billDataForPayment) {
              router.push({
                pathname: "/payment",
                params: {
                  billData: JSON.stringify(billDataForPayment),
                  mechanicName: mechanicData?.name || "Mechanic",
                },
              });
            } else {
              const amt = mechanicAmount || "0";
              router.push({
                pathname: "/payment",
                params: {
                  amount: amt,
                  mechanicName: mechanicData?.name || "Mechanic",
                },
              });
            }
          },
        },
      ]
    );
  };

  const handleProceedToPayment = () => {
    const amt = mechanicAmount || (billDataForPayment?.totalAmount ? billDataForPayment.totalAmount.toString() : "");
    if (!amt || parseInt(amt) <= 0) {
      Alert.alert("Error", "Please enter a valid amount");
      return;
    }

    if (billDataForPayment) {
      router.push({
        pathname: "/payment",
        params: {
          billData: JSON.stringify(billDataForPayment),
          mechanicName: mechanicData?.name || "Mechanic",
        },
      });
    } else {
      router.push({
        pathname: "/payment",
        params: {
          amount: amt,
          mechanicName: mechanicData?.name || "Mechanic",
        },
      });
    }
  };

  // ─── UI helpers ────────────────────────────────────────────────────────────

  const getConnectionColor = () => {
    switch (connectionStatus) {
      case "connected": return "#4caf50";
      case "connecting": return "#ff9800";
      case "error": return "#f44336";
      default: return "#999";
    }
  };

  const getConnectionIcon = () => {
    switch (connectionStatus) {
      case "connected": return "wifi";
      case "connecting": return "sync-outline";
      case "error": return "alert-circle";
      default: return "wifi-outline";
    }
  };

  if (!mechanicData) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>No mechanic selected</Text>
        <TouchableOpacity style={styles.backButtonNav} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={styles.container}>
      {/* Notification Bell */}
      <TouchableOpacity style={styles.notificationBell} onPress={() => {
        if (bookingStatus === "waiting") {
          Alert.alert("Please wait", "Your request is pending mechanic response.");
        } else {
          router.push("/notifications");
        }
      }}>
        <Ionicons name="notifications-outline" size={24} color="#333" />
        {showNotificationBadge && <View style={styles.notificationBadge} />}
        {localNotifications.length > 0 && (
          <View style={styles.notificationCount}>
            <Text style={styles.notificationCountText}>{localNotifications.length}</Text>
          </View>
        )}
      </TouchableOpacity>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {bookingStatus === "confirming" ? "Book Mechanic" :
             bookingStatus === "waiting"    ? "Pending Acceptance" :
             bookingStatus === "enroute"    ? "On The Way" :
             bookingStatus === "arrived"    ? "Repair Time" : "Payment"}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Status Badge */}
        {currentBookingStatus !== "PENDING" && (
          <View style={styles.statusBadgeContainer}>
            <View style={[
              styles.statusBadgeWrapper,
              currentBookingStatus === "ACCEPTED"       && styles.statusAccepted,
              currentBookingStatus === "BILL_GENERATED" && styles.statusBillGenerated,
              currentBookingStatus === "COMPLETED"      && styles.statusCompleted,
            ]}>
              <Text style={styles.statusBadgeText}>
                {currentBookingStatus === "ACCEPTED"       ? "✓ Booking Accepted"  :
                 currentBookingStatus === "BILL_GENERATED" ? "💰 Bill Generated"   :
                 currentBookingStatus === "COMPLETED"      ? "✅ Service Completed" : currentBookingStatus}
              </Text>
            </View>
          </View>
        )}

        {/* Live Updates */}
        {localNotifications.length > 0 && (
          <View style={styles.notificationsList}>
            <Text style={styles.notificationsTitle}>Live Updates</Text>
            {localNotifications.slice(0, 3).map((notif) => (
              <View key={notif.id} style={styles.notificationItem}>
                <View style={[styles.notificationDot, {
                  backgroundColor:
                    notif.type === "success" ? "#4caf50" :
                    notif.type === "error"   ? "#f44336" : "#7b61ff",
                }]} />
                <View style={styles.notificationContent}>
                  <Text style={styles.notificationMsgTitle}>{notif.title}</Text>
                  <Text style={styles.notificationMsg}>{notif.message}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Map */}
        {(bookingStatus === "enroute" || bookingStatus === "arrived") && userLocation && mechanicLocation && (
          Platform.OS === "web" ? (
            <View style={[styles.mapContainer, {
              justifyContent: "center", alignItems: "center", backgroundColor: "#eaeaea",
              height: 220, borderRadius: 20, marginHorizontal: 20, marginBottom: 20,
              borderWidth: 1, borderColor: "#e0e0e0",
            }]}>
              <Ionicons name="map-outline" size={40} color="#7b61ff" style={{ marginBottom: 10 }} />
              <Text style={{ fontSize: 16, fontWeight: "bold", color: "#333" }}>Map View (Simulated)</Text>
              <Text style={{ fontSize: 13, color: "#666", marginTop: 4 }}>
                {distance} km away • ETA {eta || "—"} mins
              </Text>
            </View>
          ) : (
            <View style={styles.mapContainer}>
              {MapView && (
                <MapView
                  ref={mapRef}
                  style={styles.map}
                  initialRegion={{
                    latitude: (userLocation.latitude + mechanicLocation.latitude) / 2,
                    longitude: (userLocation.longitude + mechanicLocation.longitude) / 2,
                    latitudeDelta: Math.abs(userLocation.latitude - mechanicLocation.latitude) + 0.02,
                    longitudeDelta: Math.abs(userLocation.longitude - mechanicLocation.longitude) + 0.02,
                  }}
                  showsUserLocation={false}
                >
                  {Marker && (
                    <Marker coordinate={userLocation}>
                      <View style={styles.userMarker}>
                        <View style={styles.userMarkerPulse} />
                        <View style={styles.userMarkerDot} />
                      </View>
                    </Marker>
                  )}
                  {Marker && (
                    <Marker coordinate={mechanicLocation}>
                      <View style={styles.mechanicMarkerWrapper}>
                        <View style={styles.pinShadow} />
                        <View style={styles.pinBody}>
                          <View style={styles.pinHead}>
                            <Ionicons
                              name={bookingStatus === "enroute" ? "bicycle" : "construct-outline"}
                              size={24}
                              color="#fff"
                            />
                          </View>
                          <View style={styles.pinPoint} />
                        </View>
                        <View style={styles.pinLabel}>
                          <Text style={styles.pinLabelText} numberOfLines={1}>{mechanicData.name}</Text>
                        </View>
                      </View>
                    </Marker>
                  )}
                </MapView>
              )}
              <View style={styles.distanceCard}>
                <Ionicons name="navigate-circle" size={20} color="#ff6b35" />
                <Text style={styles.distanceText}>{distance} km away</Text>
              </View>
            </View>
          )
        )}

        {/* ── Confirming ── */}
        {bookingStatus === "confirming" && (
          <>
            <View style={styles.problemCard}>
              <View style={styles.problemHeader}>
                <Ionicons name="build-outline" size={20} color="#7b61ff" />
                <Text style={styles.problemTitle}>Describe Your Problem</Text>
              </View>
              <TextInput
                style={styles.problemInput}
                placeholder="e.g. Car won't start, flat tyre, engine noise..."
                placeholderTextColor="#bbb"
                value={problem}
                onChangeText={setProblem}
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.mechanicCard}>
              <View style={styles.mechanicHeader}>
                <View style={styles.mechanicAvatar}>
                  <Ionicons name="person" size={40} color="#7b61ff" />
                </View>
                <View style={styles.mechanicDetails}>
                  <Text style={styles.mechanicName}>{mechanicData.name}</Text>
                  <View style={styles.infoRow}>
                    <Ionicons name="call-outline" size={16} color="#7b61ff" />
                    <Text style={styles.infoText}>{mechanicData.phoneNo}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Ionicons name="mail-outline" size={16} color="#7b61ff" />
                    <Text style={styles.infoText}>{mechanicData.email}</Text>
                  </View>
                </View>
              </View>
            </View>

            {userLocation && (
              <View style={styles.locationCard}>
                <View style={styles.locationHeader}>
                  <Ionicons name="location-outline" size={22} color="#7b61ff" />
                  <Text style={styles.locationTitle}>Your Location</Text>
                </View>
                <Text style={styles.locationAddress}>{userAddress || "Fetching location..."}</Text>
                {distance && (
                  <View style={styles.distanceRow}>
                    <Ionicons name="time-outline" size={18} color="#ff6b35" />
                    <Text style={styles.distanceLabel}>
                      Estimated arrival: {Math.ceil(distance * 2)} minutes
                    </Text>
                  </View>
                )}
              </View>
            )}

            <View style={styles.aboutSection}>
              <Text style={styles.aboutTitle}>Why Choose MechCare?</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.aboutImagesScroll} contentContainerStyle={styles.aboutImagesContent}>
                {aboutImages.map((img, index) => (
                  <Image key={index} source={{ uri: img }} style={styles.aboutImage} />
                ))}
              </ScrollView>
              <View style={styles.aboutPoints}>
                {[
                  "Certified & Experienced Mechanics",
                  "Transparent Pricing & Quality Service",
                  "24/7 Emergency Support Available",
                  "Real-time Tracking of Mechanic",
                ].map((point, i) => (
                  <View key={i} style={styles.aboutPoint}>
                    <Ionicons name="checkmark-circle" size={20} color="#4caf50" />
                    <Text style={styles.aboutPointText}>{point}</Text>
                  </View>
                ))}
              </View>
            </View>
          </>
        )}

        {/* ── Waiting ── */}
        {bookingStatus === "waiting" && (
          <View style={styles.waitingContainer}>
            <LinearGradient colors={["#ff9800", "#ffb74d"]} style={styles.waitingCard}>
              <ActivityIndicator size="large" color="#fff" style={{ marginBottom: 15 }} />
              <Text style={styles.waitingTitle}>Waiting for Acceptance</Text>
              <Text style={styles.waitingSubtitle}>
                Request has been sent to {mechanicData?.name}. Please wait while they accept your booking.
              </Text>
              <TouchableOpacity style={styles.checkStatusBtn} onPress={checkAcceptanceNow}>
                <Text style={styles.checkStatusBtnText}>Check if accepted</Text>
              </TouchableOpacity>
            </LinearGradient>

            <View style={styles.orderInfo}>
              {[
                { label: "Order ID",  value: orderNumber },
                { label: "Mechanic",  value: mechanicData?.name || "Mechanic" },
                { label: "Phone",     value: mechanicData?.phoneNo || "N/A" },
                { label: "Problem",   value: problem },
                { label: "Status",    value: "WAITING FOR ACCEPTANCE" },
              ].map((row, i) => (
                <View key={i} style={styles.orderRow}>
                  <Text style={styles.orderLabel}>{row.label}</Text>
                  <Text style={styles.orderValue}>{row.value}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ── En-route ── */}
        {bookingStatus === "enroute" && (
          <View style={styles.enrouteContainer}>
            <LinearGradient colors={["#7b61ff", "#9b7bff"]} style={styles.enrouteCard}>
              <Ionicons name="bicycle" size={50} color="#fff" />
              <Text style={styles.enrouteTitle}>Your mechanic is on the way!</Text>
              <Text style={styles.enrouteSubtitle}>{mechanicData.name} is coming to your location</Text>
              <View style={styles.etaContainer}>
                <Ionicons name="time-outline" size={20} color="#fff" />
                <Text style={styles.etaText}>ETA: {eta || "—"} minutes</Text>
              </View>
            </LinearGradient>

            <View style={styles.tipsCard}>
              <Text style={styles.tipsTitle}>💡 Quick Tips</Text>
              {[
                "Keep your phone handy for updates",
                "Have your vehicle documents ready",
                "Clear the parking area for easy access",
              ].map((tip, i) => (
                <View key={i} style={styles.tipItem}>
                  <Ionicons name="checkmark-circle" size={18} color="#4caf50" />
                  <Text style={styles.tipText}>{tip}</Text>
                </View>
              ))}
            </View>

            <View style={styles.orderInfo}>
              {[
                { label: "Order ID", value: orderNumber },
                { label: "Mechanic", value: mechanicData.name },
                { label: "Phone",    value: mechanicData.phoneNo },
                { label: "Problem",  value: problem },
                { label: "Status",   value: currentBookingStatus },
              ].map((row, i) => (
                <View key={i} style={styles.orderRow}>
                  <Text style={styles.orderLabel}>{row.label}</Text>
                  <Text style={styles.orderValue}>{row.value}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity style={styles.serviceDoneButton} onPress={handleServiceDone}>
              <LinearGradient colors={["#4caf50", "#66bb6a"]} style={styles.serviceDoneGradient}>
                <Ionicons name="checkmark-circle" size={24} color="#fff" />
                <Text style={styles.serviceDoneText}>Service Done</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Arrived ── */}
        {bookingStatus === "arrived" && (
          <View style={styles.arrivedContainer}>
            <LinearGradient colors={["#4caf50", "#66bb6a"]} style={styles.arrivedCard}>
              <Ionicons name="checkmark-circle" size={60} color="#fff" />
              <Text style={styles.arrivedTitle}>Mechanic Has Arrived!</Text>
              <Text style={styles.arrivedSubtitle}>{mechanicData.name} is now at your location</Text>
              <Text style={styles.arrivedText}>The mechanic will now inspect and repair your vehicle.</Text>
            </LinearGradient>

            <TouchableOpacity style={styles.completeRepairButton} onPress={handleServiceDone}>
              <LinearGradient colors={["#7b61ff", "#9b7bff"]} style={styles.completeRepairGradient}>
                <Text style={styles.completeRepairText}>Complete Repair</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Confirm booking button */}
      {bookingStatus === "confirming" && (
        <TouchableOpacity style={styles.bookButton} onPress={handleBooking} disabled={loading}>
          <LinearGradient colors={["#7b61ff", "#9b7bff"]} style={styles.bookGradient}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.bookButtonText}>Confirm Booking</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9f9f9" },

  notificationBell: {
    position: "absolute", top: Platform.OS === "ios" ? 60 : 50, right: 20, zIndex: 100,
    backgroundColor: "#fff", width: 40, height: 40, borderRadius: 20,
    justifyContent: "center", alignItems: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3,
  },
  notificationBadge: {
    position: "absolute", top: 8, right: 8, width: 10, height: 10, borderRadius: 5, backgroundColor: "#f44336",
  },
  notificationCount: {
    position: "absolute", top: -5, right: -5, backgroundColor: "#f44336",
    borderRadius: 12, minWidth: 18, height: 18, justifyContent: "center", alignItems: "center", paddingHorizontal: 4,
  },
  notificationCountText: { color: "#fff", fontSize: 10, fontWeight: "bold" },

  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: 20, paddingTop: Platform.OS === "ios" ? 60 : 40, paddingBottom: 20, backgroundColor: "#fff",
  },
  backButton: { padding: 5 },
  headerTitle: { fontSize: 20, fontWeight: "bold", color: "#333" },

  statusBadgeContainer: { alignItems: "center", marginTop: 10 },
  statusBadgeWrapper: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  statusAccepted: { backgroundColor: "#4caf50" },
  statusBillGenerated: { backgroundColor: "#ff9800" },
  statusCompleted: { backgroundColor: "#2196f3" },
  statusBadgeText: { color: "#fff", fontSize: 12, fontWeight: "bold" },

  notificationsList: {
    backgroundColor: "#fff", marginHorizontal: 20, marginTop: 10, marginBottom: 5, padding: 12, borderRadius: 12,
  },
  notificationsTitle: { fontSize: 14, fontWeight: "bold", color: "#333", marginBottom: 8 },
  notificationItem: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  notificationDot: { width: 8, height: 8, borderRadius: 4 },
  notificationContent: { flex: 1 },
  notificationMsgTitle: { fontSize: 12, fontWeight: "600", color: "#333" },
  notificationMsg: { fontSize: 11, color: "#666" },

  mapContainer: {
    height: height * 0.42, marginHorizontal: 20, marginTop: 10, borderRadius: 20,
    overflow: "hidden", marginBottom: 15, position: "relative",
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 5,
  },
  map: { flex: 1 },

  userMarker: { alignItems: "center", justifyContent: "center" },
  userMarkerPulse: { position: "absolute", width: 40, height: 40, borderRadius: 20, backgroundColor: "#4285F4", opacity: 0.3 },
  userMarkerDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: "#4285F4", borderWidth: 2, borderColor: "#fff" },

  mechanicMarkerWrapper: { alignItems: "center" },
  pinShadow: { position: "absolute", bottom: -2, width: 20, height: 6, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.2)" },
  pinBody: { alignItems: "center" },
  pinHead: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: "#FF6B35",
    justifyContent: "center", alignItems: "center", borderWidth: 2.5, borderColor: "#fff",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 3, elevation: 5, zIndex: 2,
  },
  pinPoint: {
    width: 0, height: 0, backgroundColor: "transparent", borderStyle: "solid",
    borderLeftWidth: 10, borderRightWidth: 10, borderTopWidth: 14,
    borderLeftColor: "transparent", borderRightColor: "transparent", borderTopColor: "#FF6B35",
    marginTop: -1, zIndex: 1,
  },
  pinLabel: { backgroundColor: "rgba(0,0,0,0.8)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginTop: 8, maxWidth: 140 },
  pinLabelText: { color: "#fff", fontSize: 12, fontWeight: "600", textAlign: "center" },

  distanceCard: {
    position: "absolute", top: 12, right: 12, flexDirection: "row", alignItems: "center",
    backgroundColor: "#fff", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, gap: 6,
  },
  distanceText: { fontSize: 12, fontWeight: "600", color: "#ff6b35" },

  problemCard: { backgroundColor: "#fff", marginHorizontal: 20, marginTop: 10, marginBottom: 5, padding: 16, borderRadius: 16 },
  problemHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  problemTitle: { fontSize: 15, fontWeight: "700", color: "#333" },
  problemInput: {
    borderWidth: 1.5, borderColor: "#e0e0e0", borderRadius: 12,
    padding: 12, fontSize: 14, color: "#333", minHeight: 70, textAlignVertical: "top",
  },

  mechanicCard: { backgroundColor: "#fff", margin: 20, padding: 20, borderRadius: 20 },
  mechanicHeader: { flexDirection: "row", alignItems: "center" },
  mechanicAvatar: { width: 70, height: 70, borderRadius: 35, backgroundColor: "#f3e7ff", justifyContent: "center", alignItems: "center", marginRight: 15 },
  mechanicDetails: { flex: 1 },
  mechanicName: { fontSize: 18, fontWeight: "bold", color: "#333" },
  infoRow: { flexDirection: "row", alignItems: "center", marginTop: 6, gap: 8 },
  infoText: { fontSize: 13, color: "#666" },

  locationCard: { backgroundColor: "#fff", marginHorizontal: 20, marginBottom: 20, padding: 16, borderRadius: 16 },
  locationHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  locationTitle: { fontSize: 16, fontWeight: "bold", color: "#333" },
  locationAddress: { fontSize: 13, color: "#666", marginBottom: 12, lineHeight: 18 },
  distanceRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#f0f0f0" },
  distanceLabel: { fontSize: 13, color: "#ff6b35", fontWeight: "500" },

  aboutSection: { backgroundColor: "#fff", marginHorizontal: 20, marginBottom: 20, padding: 20, borderRadius: 20 },
  aboutTitle: { fontSize: 18, fontWeight: "bold", color: "#333", marginBottom: 15, textAlign: "center" },
  aboutImagesScroll: { marginBottom: 15 },
  aboutImagesContent: { gap: 12 },
  aboutImage: { width: width - 100, height: 120, borderRadius: 16 },
  aboutPoints: { gap: 12, marginTop: 10 },
  aboutPoint: { flexDirection: "row", alignItems: "center", gap: 10 },
  aboutPointText: { fontSize: 13, color: "#555" },

  waitingContainer: { paddingHorizontal: 20, paddingBottom: 20 },
  waitingCard: { padding: 25, borderRadius: 20, alignItems: "center", marginBottom: 20 },
  waitingTitle: { fontSize: 20, fontWeight: "bold", color: "#fff", marginTop: 15, textAlign: "center" },
  waitingSubtitle: { fontSize: 14, color: "#f0f0f0", marginTop: 8, textAlign: "center" },
  checkStatusBtn: {
    marginTop: 16, backgroundColor: "rgba(255,255,255,0.25)",
    paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20,
  },
  checkStatusBtnText: { color: "#fff", fontWeight: "600", fontSize: 14 },

  enrouteContainer: { paddingHorizontal: 20, paddingBottom: 20 },
  enrouteCard: { padding: 25, borderRadius: 20, alignItems: "center", marginBottom: 20 },
  enrouteTitle: { fontSize: 20, fontWeight: "bold", color: "#fff", marginTop: 15, textAlign: "center" },
  enrouteSubtitle: { fontSize: 14, color: "#f0f0f0", marginTop: 8, textAlign: "center" },
  etaContainer: {
    flexDirection: "row", alignItems: "center", gap: 8, marginTop: 15,
    backgroundColor: "rgba(255,255,255,0.2)", paddingHorizontal: 15, paddingVertical: 8, borderRadius: 25,
  },
  etaText: { color: "#fff", fontSize: 14, fontWeight: "bold" },

  tipsCard: { backgroundColor: "#fff", padding: 18, borderRadius: 16, marginBottom: 20 },
  tipsTitle: { fontSize: 16, fontWeight: "bold", color: "#333", marginBottom: 12 },
  tipItem: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  tipText: { fontSize: 13, color: "#555", flex: 1 },

  orderInfo: { backgroundColor: "#fff", padding: 18, borderRadius: 16, marginBottom: 20 },
  orderRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#f0f0f0" },
  orderLabel: { fontSize: 13, color: "#999" },
  orderValue: { fontSize: 14, fontWeight: "500", color: "#333", flex: 1, textAlign: "right" },

  serviceDoneButton: { marginBottom: 20, borderRadius: 25, overflow: "hidden" },
  serviceDoneGradient: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 16, gap: 10 },
  serviceDoneText: { color: "#fff", fontSize: 18, fontWeight: "bold" },

  arrivedContainer: { paddingHorizontal: 20, paddingBottom: 20 },
  arrivedCard: { padding: 30, borderRadius: 20, alignItems: "center", marginBottom: 20 },
  arrivedTitle: { fontSize: 22, fontWeight: "bold", color: "#fff", marginTop: 15, textAlign: "center" },
  arrivedSubtitle: { fontSize: 14, color: "#f0f0f0", marginTop: 8, textAlign: "center" },
  arrivedText: { fontSize: 13, color: "#f0f0f0", marginTop: 12, textAlign: "center" },
  completeRepairButton: { borderRadius: 25, overflow: "hidden", marginBottom: 20 },
  completeRepairGradient: { paddingVertical: 16, alignItems: "center" },
  completeRepairText: { color: "#fff", fontSize: 16, fontWeight: "bold" },

  priceEntryCard: { backgroundColor: "#fff", margin: 20, padding: 24, borderRadius: 20, borderWidth: 1, borderColor: "#e0e0e0" },
  priceEntryTitle: { fontSize: 18, fontWeight: "bold", color: "#333", marginBottom: 8, textAlign: "center" },
  priceEntryLabel: { fontSize: 14, color: "#666", marginBottom: 20, textAlign: "center" },
  priceInput: { width: "100%", borderWidth: 1, borderColor: "#e0e0e0", borderRadius: 12, padding: 15, fontSize: 18, textAlign: "center", marginBottom: 20 },
  invoiceBreakdown: { marginVertical: 15, backgroundColor: "#f9f9f9", padding: 15, borderRadius: 12, gap: 8 },
  invoiceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  invoiceLabel: { fontSize: 13, color: "#666" },
  invoiceValue: { fontSize: 13, fontWeight: "600", color: "#333" },
  invoiceTotalRow: { borderTopWidth: 1, borderTopColor: "#e0e0e0", paddingTop: 10, marginTop: 5 },
  invoiceTotalLabel: { fontSize: 15, fontWeight: "bold", color: "#333" },
  invoiceTotalValue: { fontSize: 18, fontWeight: "bold", color: "#7b61ff" },
  proceedButton: { borderRadius: 25, overflow: "hidden", width: "100%" },
  proceedGradient: { flexDirection: "row", paddingVertical: 14, alignItems: "center", justifyContent: "center", gap: 8 },
  proceedButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },

  bookButton: { margin: 20, borderRadius: 25, overflow: "hidden" },
  bookGradient: { alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  bookButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },

  errorText: { fontSize: 18, color: "#666", textAlign: "center", marginTop: 50 },
  backButtonNav: { backgroundColor: "#7b61ff", padding: 15, borderRadius: 10, margin: 20, alignItems: "center" },
  backButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
});