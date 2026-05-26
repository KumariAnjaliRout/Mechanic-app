// app/home.js
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import websocketService from "../services/websocket";

let MapView, Marker;
if (Platform.OS !== "web") {
  const Maps = require("react-native-maps");
  MapView = Maps.default;
  Marker = Maps.Marker;
}
import {
  clearPendingBookingWatch,
  findBookingForAcceptancePoll,
  isBookingAccepted,
  loadPendingBookingWatch,
} from "../utils/bookingStatus";
import { getApiBaseUrl } from "../utils/serverHost";
import { bindSocketStatus, connectCustomerSocket } from "../utils/socketScreen";

const { width, height } = Dimensions.get("window");

export default function HomeScreen() {
  const router = useRouter();
  const mapRef = useRef(null);
  const [userLocation, setUserLocation] = useState(null);
  const [mechanics, setMechanics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMechanic, setSelectedMechanic] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [userCity, setUserCity] = useState("Getting location...");
  const [showNotificationBadge, setShowNotificationBadge] = useState(false);
  const [latestNotifications, setLatestNotifications] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState("connecting");
  const [isConnected, setIsConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [latestNotification, setLatestNotification] = useState(null);
  const [userName, setUserName] = useState("Guest");

  useEffect(() => {
    const loadUserName = async () => {
      try {
        const storedUser = await AsyncStorage.getItem("userData");
        if (storedUser) {
          const parsed = JSON.parse(storedUser);
          if (parsed && parsed.name) {
            setUserName(parsed.name);
          }
        }
      } catch (e) {
        console.log("Error loading user data in home:", e);
      }
    };
    loadUserName();
  }, []);
  // WebSocket — connect and listen directly on this screen
  useEffect(() => {
    setConnectionStatus("connecting");
    connectCustomerSocket();

    return bindSocketStatus({
      setConnectionStatus,
      setIsConnected,
      setUnreadCount,
      setLatestNotification,
    });
  }, []);

  // Banner offers data
  const banners = [
    { id: '1', title: '20% OFF', desc: 'First booking', image: 'https://images.unsplash.com/photo-1487754180451-c456f719a1fc?q=80&w=2070' },
    { id: '2', title: 'Free Pickup', desc: 'Above Rs1000', image: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?q=80&w=2083' },
    { id: '3', title: 'Rs100 OFF', desc: 'On second booking', image: 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?q=80&w=2064' },
  ];

  useEffect(() => { 
    getCurrentLocation(); 
  }, []);

  // Listen for new notifications
  useEffect(() => {
    if (latestNotification) {
      setShowNotificationBadge(true);
      setLatestNotifications(prev => [latestNotification, ...prev].slice(0, 5));
      setTimeout(() => setShowNotificationBadge(false), 5000);
    }
  }, [latestNotification]);


  // Polling removed: We now rely exclusively on WebSocket notifications for booking acceptance

  const getCurrentLocation = async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied", "Allow location to find nearby mechanics");
        setLoading(false);
        return;
      }
      
      let location = await Location.getCurrentPositionAsync({ 
        accuracy: Location.Accuracy.High 
      });
      
      let reverseGeocode = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
      
      if (reverseGeocode.length > 0) {
        const address = reverseGeocode[0];
        setUserCity(`${address.city || address.region || "Unknown"}`);
      }
      
      const userLoc = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      };
      
      setUserLocation(userLoc);
      await fetchNearbyMechanics(location.coords.latitude, location.coords.longitude);
    } catch (error) {
      console.log("Error:", error);
      Alert.alert("Error", "Unable to get your location");
      setLoading(false);
    }
  };

  const fetchNearbyMechanics = async (lat, lon) => {
    try {
      const response = await fetch(
        `${getApiBaseUrl()}/api/mechanic/get?lat=${lat}&lon=${lon}`
      );
      
      if (!response.ok) {
        throw new Error('Failed to fetch mechanics');
      }
      
      const data = await response.json();
      
      const validMechanics = data.filter(m => m.latitude && m.longitude && m.latitude !== 0 && m.longitude !== 0);
      
      const mechanicsWithDistance = validMechanics.map(mechanic => {
        if (!mechanic.distance) {
          const R = 6371;
          const dLat = (mechanic.latitude - lat) * Math.PI / 180;
          const dLon = (mechanic.longitude - lon) * Math.PI / 180;
          const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                    Math.cos(lat * Math.PI / 180) * Math.cos(mechanic.latitude * Math.PI / 180) *
                    Math.sin(dLon/2) * Math.sin(dLon/2);
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
          const distance = (R * c).toFixed(2);
          return { ...mechanic, distance: `${distance} km` };
        }
        return { ...mechanic, distance: mechanic.distance ? `${mechanic.distance} km` : "N/A" };
      });
      
      setMechanics(mechanicsWithDistance);
    } catch (error) {
      console.log("API Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleMechanicPress = (mechanic) => {
    setSelectedMechanic(mechanic);
    setModalVisible(true);
  };

  const handleBookNow = () => {
    setModalVisible(false);
    if (selectedMechanic) {
      router.push({
        pathname: "/booking",
        params: { mechanic: JSON.stringify(selectedMechanic) }
      });
    }
  };

  const handleCurrentLocation = () => {
    if (userLocation && mapRef.current) {
      mapRef.current.animateToRegion({
        ...userLocation,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      }, 500);
    }
  };

  const handleProfilePress = () => {
    router.push("/profile");
  };

  const handleNotificationPress = () => {
    router.push("/notifications");
  };

  const getConnectionIcon = () => {
    switch (connectionStatus) {
      case "connected": return "wifi";
      case "connecting": return "sync-outline";
      case "error": return "alert-circle";
      default: return "wifi-outline";
    }
  };

  const getConnectionColor = () => {
    switch (connectionStatus) {
      case "connected": return "#4caf50";
      case "connecting": return "#ff9800";
      case "error": return "#f44336";
      default: return "#999";
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#7b61ff" />
        <Text style={styles.loadingText}>Finding nearby mechanics...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTextContainer}>
          <Text style={styles.greeting}>Hello, {userName}!</Text>
          <TouchableOpacity style={styles.locationContainer}>
            <Ionicons name="location-outline" size={16} color="#7b61ff" />
            <Text style={styles.locationText}>{userCity}</Text>
            <Ionicons name="chevron-down" size={14} color="#666" />
          </TouchableOpacity>
        </View>
        <View style={styles.headerRight}>
          {/* Notification Bell */}
          <TouchableOpacity onPress={handleNotificationPress} style={styles.notificationButton}>
            <Ionicons name="notifications-outline" size={24} color="#333" />
            {showNotificationBadge && <View style={styles.notificationBadge} />}
            {unreadCount > 0 && (
              <View style={styles.notificationCount}>
                <Text style={styles.notificationCountText}>{unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Booking History */}
          <TouchableOpacity onPress={() => router.push("/history")} style={styles.notificationButton}>
            <Ionicons name="time-outline" size={24} color="#333" />
          </TouchableOpacity>
          
          {/* Profile Icon */}
          <TouchableOpacity onPress={handleProfilePress} style={styles.profileIcon}>
            <Ionicons name="person-circle-outline" size={44} color="#7b61ff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Live Notification Toast */}
      {latestNotification && showNotificationBadge && (
        <View style={styles.toastNotification}>
          <LinearGradient
            colors={["#7b61ff", "#9b7bff"]}
            style={styles.toastGradient}
          >
            <Ionicons name="notifications" size={20} color="#fff" />
            <View style={styles.toastContent}>
              <Text style={styles.toastTitle}>{latestNotification.title}</Text>
              <Text style={styles.toastMessage}>{latestNotification.message}</Text>
            </View>
          </LinearGradient>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        
        {/* Banner Offers */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          style={styles.bannerScroll}
          contentContainerStyle={styles.bannerContent}
        >
          {banners.map((b) => (
            <View key={b.id} style={styles.bannerContainer}>
              <Image source={{ uri: b.image }} style={styles.bannerImage} />
              <LinearGradient
                colors={["rgba(0,0,0,0.5)", "rgba(0,0,0,0.3)"]}
                style={styles.bannerOverlay}
              >
                <Text style={styles.bannerTitle}>{b.title}</Text>
                <Text style={styles.bannerDesc}>{b.desc}</Text>
              </LinearGradient>
            </View>
          ))}
        </ScrollView>

        {/* Map Container */}
        <View style={styles.mapContainer}>
          {Platform.OS === 'web' ? (
            <View style={[styles.map, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#eaeaea' }]}>
              <Ionicons name="map-outline" size={40} color="#7b61ff" style={{ marginBottom: 10 }} />
              <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#333' }}>Map View (Simulated on Web)</Text>
              <Text style={{ fontSize: 13, color: '#666', marginTop: 4 }}>{mechanics.length} mechanics nearby</Text>
            </View>
          ) : (
            userLocation && MapView && (
              <MapView
                ref={mapRef}
                style={styles.map}
                initialRegion={userLocation}
                showsUserLocation={false}
                showsMyLocationButton={false}
              >
                {/* Red Location Marker */}
                {Marker && (
                  <Marker coordinate={userLocation}>
                    <View style={styles.redMarkerContainer}>
                      <View style={styles.redMarker}>
                        <View style={styles.redMarkerInner} />
                      </View>
                      <View style={styles.redMarkerShadow} />
                    </View>
                  </Marker>
                )}

                {/* Mechanic Markers */}
                {Marker && mechanics.map((mechanic) => (
                  <Marker
                    key={mechanic.id}
                    coordinate={{ 
                      latitude: mechanic.latitude, 
                      longitude: mechanic.longitude 
                    }}
                    onPress={() => handleMechanicPress(mechanic)}
                  >
                    <View style={styles.mechanicMarker}>
                      <Ionicons name="construct-outline" size={18} color="#fff" />
                    </View>
                  </Marker>
                ))}
              </MapView>
            )
          )}

          <TouchableOpacity style={styles.locationButton} onPress={handleCurrentLocation}>
            <Ionicons name="locate" size={24} color="#7b61ff" />
          </TouchableOpacity>

          <View style={styles.nearbyPill}>
            <Ionicons name="people" size={14} color="#7b61ff" />
            <Text style={styles.nearbyPillText}>{mechanics.length} mechanics nearby</Text>
          </View>
        </View>

        {/* Nearby Mechanics List */}
        <View style={styles.mechanicsSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Nearby Mechanics</Text>
            <TouchableOpacity>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.mechanicsListContent}>
            {mechanics.map((mechanic) => (
              <TouchableOpacity
                key={mechanic.id}
                style={styles.mechanicCardVertical}
                onPress={() => handleMechanicPress(mechanic)}
              >
                <View style={styles.mechanicAvatar}>
                  <Ionicons name="person-circle" size={44} color="#7b61ff" />
                </View>
                <View style={styles.mechanicInfoContainer}>
                  <Text style={styles.mechanicName}>{mechanic.name}</Text>
                  <Text style={styles.distanceText}>{mechanic.distance} away</Text>
                  <Text style={styles.contactText}>{mechanic.phoneNo}</Text>
                </View>
                <View style={styles.bookContainer}>
                  <TouchableOpacity 
                    style={styles.bookButtonSmall}
                    onPress={() => handleMechanicPress(mechanic)}
                  >
                    <Text style={styles.bookButtonSmallText}>Book</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Mechanic Details Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={styles.modalIcon}>
                <Ionicons name="person-circle" size={60} color="#7b61ff" />
              </View>
              <Text style={styles.modalTitle}>{selectedMechanic?.name}</Text>
              <TouchableOpacity 
                style={styles.closeButton}
                onPress={() => setModalVisible(false)}
              >
                <Ionicons name="close" size={24} color="#999" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalContent}>
              <View style={styles.infoRow}>
                <Ionicons name="call-outline" size={20} color="#7b61ff" />
                <Text style={styles.infoText}>{selectedMechanic?.phoneNo}</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="mail-outline" size={20} color="#7b61ff" />
                <Text style={styles.infoText}>{selectedMechanic?.email}</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="location-outline" size={20} color="#7b61ff" />
                <Text style={styles.infoText}>{selectedMechanic?.distance} away</Text>
              </View>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.bookNowButton}
                onPress={handleBookNow}
              >
                <LinearGradient
                  colors={["#7b61ff", "#9b7bff"]}
                  style={styles.bookNowGradient}
                >
                  <Text style={styles.bookNowText}>Book Now</Text>
                  <Ionicons name="arrow-forward" size={18} color="#fff" />
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9f9f9" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#fff" },
  loadingText: { marginTop: 10, fontSize: 16, color: "#666" },
  
  // Connection Status
  connectionStatus: {
    position: "absolute",
    top: Platform.OS === "ios" ? 55 : 45,
    left: 20,
    zIndex: 100,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 15,
    gap: 4,
  },
  connectionText: { fontSize: 10, fontWeight: "500" },
  
  // Header
  header: { 
    paddingHorizontal: 20, 
    paddingTop: Platform.OS === "ios" ? 60 : 40, 
    paddingBottom: 15, 
    backgroundColor: "#fff", 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center" 
  },
  headerTextContainer: { flexDirection: "column" },
  greeting: { fontSize: 22, fontWeight: "bold", color: "#333" },
  locationContainer: { flexDirection: "row", alignItems: "center", marginTop: 4, gap: 4 },
  locationText: { fontSize: 13, color: "#666" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 12 },
  
  notificationButton: { position: "relative", padding: 5 },
  notificationBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#f44336",
  },
  notificationCount: {
    position: "absolute",
    top: -2,
    right: -2,
    backgroundColor: "#f44336",
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  notificationCountText: { color: "#fff", fontSize: 10, fontWeight: "bold" },
  
  profileIcon: { 
    width: 44, 
    height: 44, 
    borderRadius: 22, 
    justifyContent: "center", 
    alignItems: "center" 
  },
  
  // Toast Notification
  toastNotification: {
    position: "absolute",
    top: Platform.OS === "ios" ? 110 : 90,
    left: 20,
    right: 20,
    zIndex: 100,
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  toastGradient: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
  },
  toastContent: { flex: 1 },
  toastTitle: { color: "#fff", fontSize: 14, fontWeight: "bold" },
  toastMessage: { color: "#f0f0f0", fontSize: 12, marginTop: 2 },
  
  // Banners
  bannerScroll: { marginTop: 10, marginBottom: 15 },
  bannerContent: { paddingHorizontal: 20, gap: 12 },
  bannerContainer: { width: width - 80, height: 100, borderRadius: 16, overflow: "hidden", position: "relative" },
  bannerImage: { width: "100%", height: "100%" },
  bannerOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, justifyContent: "center", paddingHorizontal: 20 },
  bannerTitle: { fontSize: 20, fontWeight: "bold", color: "#fff" },
  bannerDesc: { fontSize: 12, color: "#f0f0f0", marginTop: 4 },
  
  // Map
  mapContainer: { 
    height: height * 0.45, 
    marginHorizontal: 20, 
    borderRadius: 20, 
    overflow: "hidden", 
    marginBottom: 20,
    position: "relative",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  map: { flex: 1 },
  
  // Red Location Marker
  redMarkerContainer: { alignItems: "center", justifyContent: "center" },
  redMarker: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: "#ff4444",
    justifyContent: "center", alignItems: "center", borderWidth: 2, borderColor: "#fff",
  },
  redMarkerInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#ff0000" },
  redMarkerShadow: { position: "absolute", bottom: -4, width: 16, height: 4, borderRadius: 2, backgroundColor: "rgba(0,0,0,0.2)" },
  
  mechanicMarker: { 
    width: 36, height: 36, borderRadius: 18, backgroundColor: "#7b61ff",
    justifyContent: "center", alignItems: "center", borderWidth: 2, borderColor: "#fff",
  },
  
  locationButton: { 
    position: "absolute", bottom: 12, right: 12, width: 44, height: 44, borderRadius: 22,
    backgroundColor: "#fff", justifyContent: "center", alignItems: "center",
  },
  nearbyPill: { 
    position: "absolute", top: 12, left: 12, flexDirection: "row", alignItems: "center",
    backgroundColor: "#fff", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 6,
  },
  nearbyPillText: { fontSize: 12, fontWeight: "500", color: "#333" },
  
  // Mechanics Section
  mechanicsSection: { paddingHorizontal: 20, flex: 1 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 15 },
  sectionTitle: { fontSize: 20, fontWeight: "bold", color: "#333" },
  viewAllText: { fontSize: 13, color: "#7b61ff", fontWeight: "500" },
  mechanicsListContent: { gap: 12 },
  mechanicCardVertical: { 
    flexDirection: 'row', backgroundColor: "#fff", borderRadius: 16, padding: 14, alignItems: 'center',
  },
  mechanicAvatar: { marginRight: 14 },
  mechanicInfoContainer: { flex: 1 },
  mechanicName: { fontSize: 16, fontWeight: "bold", color: "#333", marginBottom: 4 },
  distanceText: { fontSize: 12, color: "#666", marginBottom: 2 },
  contactText: { fontSize: 11, color: "#999" },
  bookContainer: { alignItems: "flex-end" },
  bookButtonSmall: { 
    backgroundColor: "#7b61ff", paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20,
  },
  bookButtonSmallText: { color: "#fff", fontSize: 12, fontWeight: "bold" },
  
  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center" },
  modalContainer: { width: width - 40, backgroundColor: "#fff", borderRadius: 24, overflow: "hidden" },
  modalHeader: { alignItems: "center", paddingTop: 24, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: "#f0f0f0", position: "relative" },
  modalIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: "#f3e7ff", justifyContent: "center", alignItems: "center", marginBottom: 12 },
  modalTitle: { fontSize: 22, fontWeight: "bold", color: "#333" },
  closeButton: { position: "absolute", top: 16, right: 16, width: 32, height: 32, borderRadius: 16, backgroundColor: "#f5f5f5", justifyContent: "center", alignItems: "center" },
  modalContent: { padding: 20, gap: 16 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 },
  infoText: { fontSize: 14, color: "#555", flex: 1 },
  modalFooter: { flexDirection: "row", padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: "#f0f0f0" },
  cancelButton: { flex: 1, paddingVertical: 12, borderRadius: 25, backgroundColor: "#f5f5f5", alignItems: "center" },
  cancelButtonText: { color: "#666", fontSize: 16, fontWeight: "500" },
  bookNowButton: { flex: 1, borderRadius: 25, overflow: "hidden" },
  bookNowGradient: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 12, gap: 8 },
  bookNowText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
});