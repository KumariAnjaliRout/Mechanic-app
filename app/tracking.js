// app/tracking.js
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { getApiBaseUrl } from "../utils/serverHost";
import websocketService from "../services/websocket";

let MapView, Marker, Polyline;
if (Platform.OS !== "web") {
  const Maps = require("react-native-maps");
  MapView = Maps.default;
  Marker = Maps.Marker;
  Polyline = Maps.Polyline;
}

const { width, height } = Dimensions.get("window");

export default function TrackingScreen() {
  const router = useRouter();
  const { bookingId, mechanic, mechanicLocation: initialMechanicLoc } = useLocalSearchParams();
  const mechanicData = mechanic ? JSON.parse(mechanic) : null;
  const mapRef = useRef(null);

  const [userLocation, setUserLocation] = useState(null);
  const [mechanicLocation, setMechanicLocation] = useState(mechanicData ? { latitude: mechanicData.latitude, longitude: mechanicData.longitude } : null);

  // Sync mechanicLocation when mechanicData changes
  useEffect(() => {
    if (mechanicData && !mechanicLocation) {
      setMechanicLocation({ latitude: mechanicData.latitude, longitude: mechanicData.longitude });
    }
  }, [mechanicData]);

  const [loading, setLoading] = useState(true);
  const [eta, setEta] = useState(15);
  const [bookingStatus, setBookingStatus] = useState("confirmed");
  const [intervalId, setIntervalId] = useState(null);
  const [hasReceivedRealLocation, setHasReceivedRealLocation] = useState(false);

  const hasReceivedRealLocationRef = useRef(false);
  const mechanicLocationRef = useRef(mechanicLocation);
  const bookingStatusRef = useRef(bookingStatus);
  const bookingIdRef = useRef(bookingId);
  const userLocationRef = useRef(null);

  useEffect(() => { mechanicLocationRef.current = mechanicLocation; }, [mechanicLocation]);
  useEffect(() => { bookingStatusRef.current = bookingStatus; }, [bookingStatus]);
  useEffect(() => { bookingIdRef.current = bookingId; }, [bookingId]);
  useEffect(() => { userLocationRef.current = userLocation; }, [userLocation]);
  useEffect(() => { hasReceivedRealLocationRef.current = hasReceivedRealLocation; }, [hasReceivedRealLocation]);

  const [isWsConnected, setIsWsConnected] = useState(websocketService.isConnected);

  useEffect(() => {
    const onConnected = () => setIsWsConnected(true);
    const onDisconnected = () => setIsWsConnected(false);
    websocketService.on("connected", onConnected);
    websocketService.on("disconnected", onDisconnected);
    return () => {
      websocketService.off("connected", onConnected);
      websocketService.off("disconnected", onDisconnected);
    };
  }, []);

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Radius of the earth in km
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2)
      ;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const d = R * c; // Distance in km
    return d.toFixed(1);
  };

  const deg2rad = (deg) => {
    return deg * (Math.PI / 180);
  };

  // Subscribe to dynamic STOMP location topics and bind events
  useEffect(() => {
    if (!bookingId) return;

    // Listen to global location updates
    const handleGlobalLocation = (data) => {
      console.log("📍 [Tracking] Global location update received:", data);
      if (data?.bookingId?.toString() === bookingId?.toString()) {
        const lat = data.latitude ?? data.lat;
        const lon = data.longitude ?? data.lon ?? data.lng;
        if (lat != null && lon != null) {
          setMechanicLocation({ latitude: Number(lat), longitude: Number(lon) });
          setHasReceivedRealLocation(true);
          
          if (intervalId) {
            clearInterval(intervalId);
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

    // Listen to generic booking updates (status updates)
    const handleBookingUpdate = (data) => {
      if (data?.bookingId?.toString() === bookingId?.toString()) {
        console.log("📍 [Tracking] Booking status update:", data.status);
        const newStatus = String(data.status || '').toLowerCase();
        if (newStatus === 'accepted') setBookingStatus("enroute");
        else if (newStatus === 'arrived') setBookingStatus("arrived");
        else if (newStatus === 'completed') setBookingStatus("completed");
      }
    };

    const handleMechanicArrived = (data) => {
      if (data?.bookingId?.toString() === bookingId?.toString()) {
        setBookingStatus("arrived");
      }
    };

    const handleBillGenerated = (data) => {
      console.log("💰 [TrackingScreen] Bill generated event received via WebSocket:", JSON.stringify(data, null, 2));
      if (data?.bookingId?.toString() === bookingId?.toString()) {
        const amt = data.totalAmount ?? data.amount ?? 0;
        setBookingStatus("completed");
        Alert.alert(
          "Bill Generated",
          `Total Amount: ₹${amt}\n\nYour service bill has been generated!`,
          [
            { 
              text: "Proceed to Payment", 
              onPress: () => router.push({
                pathname: "/payment",
                params: {
                  bookingId: data.bookingId,
                  amount: amt,
                  mechanicName: mechanicData?.name
                }
              }) 
            },
          ]
        );
      } else {
        console.warn("⚠️ Received bill generated on tracking, but bookingId did not match:", data?.bookingId, "expected:", bookingId);
      }
    };

    const handleServiceCompleted = (data) => {
      console.log("✅ [Tracking] Service completed received via WebSocket:", data);
      if (data?.bookingId?.toString() === bookingId?.toString()) {
        setBookingStatus("completed");
        Alert.alert("Service Complete", "Your repair is complete!", [
          { text: "Proceed to Payment", onPress: () => router.push("/payment") },
        ]);
      }
    };

    websocketService.on("location_update", handleGlobalLocation);
    websocketService.on("booking_update", handleBookingUpdate);
    websocketService.on("mechanic_arrived", handleMechanicArrived);
    websocketService.on("bill_generated", handleBillGenerated);
    websocketService.on("service_completed", handleServiceCompleted);

    // Subscribe to dynamic STOMP location topics
    let unsubscribeLocation = null;
    if (isWsConnected) {
      unsubscribeLocation = websocketService.subscribeToLocation(bookingId, (loc) => {
        console.log("📍 [Tracking] Dynamic topic location update:", loc);
        const lat = loc.latitude;
        const lon = loc.longitude;
        if (lat != null && lon != null) {
          setMechanicLocation({ latitude: Number(lat), longitude: Number(lon) });
          setHasReceivedRealLocation(true);
          
          if (intervalId) {
            clearInterval(intervalId);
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
      });
    }

    return () => {
      websocketService.off("location_update", handleGlobalLocation);
      websocketService.off("booking_update", handleBookingUpdate);
      websocketService.off("mechanic_arrived", handleMechanicArrived);
      websocketService.off("bill_generated", handleBillGenerated);
      websocketService.off("service_completed", handleServiceCompleted);
      if (unsubscribeLocation) unsubscribeLocation();
    };
  }, [bookingId, isWsConnected, intervalId]);

  useEffect(() => {
    getCurrentLocation();
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && userLocation && mechanicLocation) {
      console.log("🗺️ Dynamic fitToCoordinates to keep both user and mechanic markers fully visible");
      mapRef.current.fitToCoordinates(
        [
          { latitude: Number(userLocation.latitude), longitude: Number(userLocation.longitude) },
          { latitude: Number(mechanicLocation.latitude), longitude: Number(mechanicLocation.longitude) }
        ],
        {
          edgePadding: { top: 120, right: 80, bottom: 260, left: 80 },
          animated: true,
        }
      );
    }
  }, [userLocation, mechanicLocation]);

  const getCurrentLocation = async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied", "Allow location to track mechanic");
        setLoading(false);
        return;
      }
      let location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const userLoc = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      };

      setUserLocation(userLoc);

      if (mechanicData) {
        setMechanicLocation({
          latitude: userLoc.latitude + 0.008,
          longitude: userLoc.longitude + 0.005,
        });
      }

      setLoading(false);
    } catch (error) {
      console.log("Error:", error);
      setLoading(false);
    }
  };

  const startTracking = () => {
    if (hasReceivedRealLocationRef.current) return;

    const id = setInterval(() => {
      if (hasReceivedRealLocationRef.current) {
        clearInterval(id);
        return;
      }

      const currentMechLoc = mechanicLocationRef.current;
      const currentUserLoc = userLocationRef.current;

      if (currentMechLoc && currentUserLoc && bookingStatusRef.current === "enroute") {
        const newLat = currentMechLoc.latitude - 0.0008;
        const newLng = currentMechLoc.longitude - 0.0005;

        setMechanicLocation({
          latitude: newLat,
          longitude: newLng,
        });

        setEta((prev) => Math.max(0, prev - 1));
      }
    }, 2000);
    setIntervalId(id);
  };

  const handleAcceptBooking = async () => {
    try {
      const response = await fetch(
        `${getApiBaseUrl()}/api/booking/accept/${bookingId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
        },
      );

      if (response.ok) {
        setBookingStatus("enroute");
        Alert.alert("Booking Accepted", "Mechanic is on the way!");
        startTracking();
      } else {
        setBookingStatus("enroute");
        startTracking();
      }
    } catch (error) {
      console.log("Error:", error);
      setBookingStatus("enroute");
      startTracking();
    }
  };

  const handleCompleteBooking = async () => {
    try {
      await fetch(
        `${getApiBaseUrl()}/api/booking/complete/${bookingId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
        },
      );
    } catch (error) {
      console.log("Error:", error);
    }

    Alert.alert("Service Complete", "Your repair is complete!", [
      { text: "Proceed to Payment", onPress: () => router.push("/payment") },
    ]);
  };

  const handleCallMechanic = () => {
    Alert.alert(
      "Call Mechanic",
      `Calling ${mechanicData?.name || "mechanic"}...`,
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#7b61ff" />
        <Text style={styles.loadingText}>Loading tracking...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Live Tracking</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Map */}
      <View style={styles.mapContainer}>
        {Platform.OS === 'web' ? (
          <View style={[styles.map, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#eaeaea' }]}>
            <Ionicons name="map-outline" size={40} color="#7b61ff" style={{ marginBottom: 10 }} />
            <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#333' }}>Map View (Simulated on Web)</Text>
            <Text style={{ fontSize: 13, color: '#666', marginTop: 4 }}>
              Tracking mechanic for Booking #{bookingId}
            </Text>
          </View>
        ) : (
          userLocation && MapView && (
            <MapView
              ref={mapRef}
              style={styles.map}
              initialRegion={
                userLocation && mechanicLocation
                  ? {
                      latitude: (Number(userLocation.latitude) + Number(mechanicLocation.latitude)) / 2,
                      longitude: (Number(userLocation.longitude) + Number(mechanicLocation.longitude)) / 2,
                      latitudeDelta: Math.abs(Number(userLocation.latitude) - Number(mechanicLocation.latitude)) + 0.02,
                      longitudeDelta: Math.abs(Number(userLocation.longitude) - Number(mechanicLocation.longitude)) + 0.02,
                    }
                  : userLocation
              }
              showsUserLocation={true}
              showsMyLocationButton={false}
            >
              {mechanicLocation && Marker && (
                <Marker 
                  coordinate={mechanicLocation}
                  anchor={{ x: 0.5, y: 0.9 }}
                >
                  <View style={styles.mechanicMarkerWrapper}>
                    <View style={styles.pinShadow} />
                    <View style={styles.pinBody}>
                      <View style={styles.pinHead}>
                        <Ionicons name={bookingStatus === "enroute" ? "car" : "construct-outline"} size={22} color="#fff" />
                      </View>
                      <View style={styles.pinPoint} />
                    </View>
                    {mechanicData && (
                      <View style={styles.pinLabel}>
                        <Text style={styles.pinLabelText} numberOfLines={1}>{mechanicData.name}</Text>
                      </View>
                    )}
                  </View>
                </Marker>
              )}
            </MapView>
          )
        )}
      </View>

      {/* Tracking Card */}
      <View style={styles.trackingCard}>
        <LinearGradient
          colors={["#7b61ff", "#9b7bff"]}
          style={styles.trackingGradient}
        >
          {/* Status */}
          <View style={styles.statusContainer}>
            <View style={styles.statusIcon}>
              <Ionicons
                name={
                  bookingStatus === "confirmed"
                    ? "time-outline"
                    : bookingStatus === "enroute"
                      ? "car-outline"
                      : "location-outline"
                }
                size={30}
                color="#fff"
              />
            </View>
            <View style={styles.statusInfo}>
              <Text style={styles.statusTitle}>
                {bookingStatus === "confirmed"
                  ? "Booking Confirmed"
                  : bookingStatus === "enroute"
                    ? "Mechanic En Route"
                    : "Mechanic Arrived"}
              </Text>
              <Text style={styles.statusSubtitle}>
                {bookingStatus === "confirmed"
                  ? "Waiting for mechanic to accept"
                  : bookingStatus === "enroute"
                    ? `ETA: ${eta} minutes`
                    : "Mechanic is at your location"}
              </Text>
            </View>
          </View>

          {/* Mechanic Info */}
          {mechanicData && (
            <View style={styles.mechanicInfo}>
              <View style={styles.mechanicAvatar}>
                <Ionicons name="person" size={20} color="#7b61ff" />
              </View>
              <View style={styles.mechanicDetails}>
                <Text style={styles.mechanicName}>{mechanicData.name}</Text>
                <Text style={styles.mechanicPhone}>+91 XXXXX XXXXX</Text>
              </View>
              <TouchableOpacity
                style={styles.callButton}
                onPress={handleCallMechanic}
              >
                <Ionicons name="call" size={22} color="#fff" />
              </TouchableOpacity>
            </View>
          )}

          {/* Progress Bar */}
          {bookingStatus === "enroute" && (
            <View style={styles.trackingProgress}>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${100 - (eta / 15) * 100}%` },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                Mechanic is {eta} minutes away
              </Text>
            </View>
          )}

          {/* Action Button */}
          {bookingStatus === "confirmed" && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleAcceptBooking}
            >
              <Text style={styles.actionButtonText}>Track Mechanic</Text>
            </TouchableOpacity>
          )}

          {bookingStatus === "arrived" && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleCompleteBooking}
            >
              <Text style={styles.actionButtonText}>Complete Repair</Text>
            </TouchableOpacity>
          )}
        </LinearGradient>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9f9f9" },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  loadingText: { marginTop: 10, fontSize: 16, color: "#666" },
  header: {
    position: "absolute",
    top: Platform.OS === "ios" ? 50 : 30,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    zIndex: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  mapContainer: { flex: 1 },
  map: { width: "100%", height: "100%" },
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
  trackingCard: { position: "absolute", bottom: 0, left: 0, right: 0 },
  trackingGradient: {
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 20,
    paddingBottom: 30,
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  statusIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  statusInfo: { flex: 1 },
  statusTitle: { fontSize: 18, fontWeight: "bold", color: "#fff" },
  statusSubtitle: { fontSize: 13, color: "#f0f0f0", marginTop: 4 },
  mechanicInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 15,
    padding: 12,
    marginBottom: 20,
  },
  mechanicAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  mechanicDetails: { flex: 1 },
  mechanicName: { fontSize: 14, fontWeight: "bold", color: "#fff" },
  mechanicPhone: { fontSize: 12, color: "#f0f0f0" },
  callButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#4caf50",
    justifyContent: "center",
    alignItems: "center",
  },
  actionButton: {
    backgroundColor: "#fff",
    paddingVertical: 14,
    borderRadius: 25,
    alignItems: "center",
  },
  actionButtonText: { color: "#7b61ff", fontSize: 16, fontWeight: "bold" },
  trackingProgress: { marginTop: 10 },
  progressBar: {
    height: 6,
    backgroundColor: "rgba(255,255,255,0.3)",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: "#fff", borderRadius: 3 },
  progressText: {
    fontSize: 12,
    color: "#f0f0f0",
    textAlign: "center",
    marginTop: 8,
  },
});
