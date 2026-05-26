// app/history.js
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { getApiBaseUrl } from "../utils/serverHost";

const ALL_STATUSES = ["PENDING", "ACCEPTED", "IN_PROGRESS", "COMPLETED", "REJECTED"];

async function fetchHistoryByStatus(status, token, baseUrl) {
  try {
    const res = await fetch(`${baseUrl}/api/user/history?status=${status}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    console.log(`[History] status=${status} →`, res.status);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (e) {
    console.log("[History] fetch error:", e.message);
    return [];
  }
}

const STATUS_COLOR = {
  PENDING:     "#ff9800",
  ACCEPTED:    "#4caf50",
  IN_PROGRESS: "#2196f3",
  COMPLETED:   "#7b61ff",
  REJECTED:    "#f44336",
};

const STATUS_LABEL = {
  PENDING:     "Pending",
  ACCEPTED:    "Accepted",
  IN_PROGRESS: "In Progress",
  COMPLETED:   "Completed",
  REJECTED:    "Cancelled",
};

const STATUS_ICON = {
  PENDING:     "time-outline",
  ACCEPTED:    "checkmark-circle-outline",
  IN_PROGRESS: "construct-outline",
  COMPLETED:   "checkmark-done-circle-outline",
  REJECTED:    "close-circle-outline",
};

export default function HistoryScreen() {
  const router = useRouter();
  const [allBookings, setAllBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // ✅ useFocusEffect: reloads every time screen is visited
  // This means after payment completes and app navigates here,
  // the latest COMPLETED booking will appear automatically.
  useFocusEffect(
    useCallback(() => {
      loadAllHistory();
    }, [])
  );

  async function loadAllHistory(isRefresh = false) {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const token = await AsyncStorage.getItem("authToken");
      console.log("[History] token:", token ? "found" : "NOT FOUND");

      if (!token) {
        setError("Not logged in");
        return;
      }

      const baseUrl = await getApiBaseUrl();
      console.log("[History] baseUrl:", baseUrl);

      // Fetch all 5 statuses in parallel
      const results = await Promise.all(
        ALL_STATUSES.map((s) => fetchHistoryByStatus(s, token, baseUrl))
      );

      // Merge, tag _status, sort newest first
      const merged = results
        .flat()
        .map((b) => ({ ...b, _status: String(b.status || "PENDING").toUpperCase() }))
        .sort((a, b) => {
          const tA = a.bookedTime ? new Date(a.bookedTime).getTime() : 0;
          const tB = b.bookedTime ? new Date(b.bookedTime).getTime() : 0;
          if (tB !== tA) return tB - tA;
          return (b.bookingId || 0) - (a.bookingId || 0);
        });

      console.log("[History] total bookings loaded:", merged.length);
      setAllBookings(merged);
    } catch (e) {
      setError("Failed to load bookings");
      console.log("[History] error:", e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  const formatDateTime = (isoString) => {
    if (!isoString) return { date: "—", time: "—" };
    const d = new Date(isoString);
    const date = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    const time = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    return { date, time };
  };

  const renderBookingCard = (booking) => {
    const status = booking._status || "PENDING";
    const color = STATUS_COLOR[status] || "#999";
    const label = STATUS_LABEL[status] || status;
    const icon = STATUS_ICON[status] || "ellipse-outline";
    const { date, time } = formatDateTime(booking.bookedTime);
    const canTrack = status === "ACCEPTED" || status === "IN_PROGRESS";
    const isCancelled = status === "REJECTED";

    return (
      <View key={`${booking.bookingId}-${status}`} style={styles.card}>
        {/* Colored left strip */}
        <View style={[styles.statusStrip, { backgroundColor: color }]} />

        <View style={styles.cardBody}>
          {/* Top row: icon + name + badge */}
          <View style={styles.cardTop}>
            <View style={styles.iconCircle}>
              <Ionicons name={icon} size={22} color={color} />
            </View>
            <View style={styles.cardTopText}>
              <Text style={styles.mechanicName}>
                {booking.mechanicName || "Mechanic"}
              </Text>
              <Text style={styles.problemText} numberOfLines={1}>
                {booking.problem || "Service request"}
              </Text>
            </View>
            <View style={[styles.badge, { backgroundColor: color + "18" }]}>
              <Text style={[styles.badgeText, { color }]}>{label}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Detail row: date, time, amount */}
          <View style={styles.detailsRow}>
            <View style={styles.detailItem}>
              <Ionicons name="calendar-outline" size={13} color="#888" />
              <Text style={styles.detailText}>{date}</Text>
            </View>
            <View style={styles.detailItem}>
              <Ionicons name="time-outline" size={13} color="#888" />
              <Text style={styles.detailText}>{time}</Text>
            </View>
            {booking.totalAmount > 0 && (
              <View style={styles.detailItem}>
                <Ionicons name="cash-outline" size={13} color="#888" />
                <Text style={[styles.detailText, styles.amount]}>
                  ₹{booking.totalAmount}
                </Text>
              </View>
            )}
          </View>

          {booking.mechanicPhone ? (
            <View style={styles.phoneRow}>
              <Ionicons name="call-outline" size={13} color="#888" />
              <Text style={styles.detailText}>{booking.mechanicPhone}</Text>
            </View>
          ) : null}

          {/* Track button — only for ACCEPTED / IN_PROGRESS */}
          {canTrack && (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: color + "18", borderColor: color + "40" }]}
              onPress={() =>
                router.push(
                  `/tracking?bookingId=${booking.bookingId}&mechanicName=${encodeURIComponent(booking.mechanicName || "")}`
                )
              }
            >
              <Ionicons name="navigate-outline" size={15} color={color} />
              <Text style={[styles.actionBtnText, { color }]}>Track Booking</Text>
            </TouchableOpacity>
          )}

          {/* Book Again — only for REJECTED */}
          {isCancelled && (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: "#7b61ff18", borderColor: "#7b61ff40" }]}
              onPress={() => router.push("/home")}
            >
              <Ionicons name="refresh-outline" size={15} color="#7b61ff" />
              <Text style={[styles.actionBtnText, { color: "#7b61ff" }]}>Book Again</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Bookings</Text>
        <TouchableOpacity onPress={() => loadAllHistory()} style={styles.headerBtn}>
          <Ionicons name="refresh-outline" size={22} color="#7b61ff" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#7b61ff" />
          <Text style={styles.loadingText}>Loading your bookings...</Text>
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Ionicons name="alert-circle-outline" size={52} color="#f44336" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => loadAllHistory()}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadAllHistory(true)}
              colors={["#7b61ff"]}
              tintColor="#7b61ff"
            />
          }
        >
          {allBookings.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="receipt-outline" size={64} color="#ddd" />
              <Text style={styles.emptyTitle}>No bookings yet</Text>
              <Text style={styles.emptySubtitle}>
                Your booking history will appear here
              </Text>
              <TouchableOpacity
                style={styles.bookNowBtn}
                onPress={() => router.push("/home")}
              >
                <Text style={styles.bookNowText}>Book a Mechanic</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={styles.countText}>
                {allBookings.length} booking{allBookings.length !== 1 ? "s" : ""}
              </Text>
              {allBookings.map((b) => renderBookingCard(b))}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f4f4f8" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 60 : 40,
    paddingBottom: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  headerBtn: { padding: 6 },
  headerTitle: { fontSize: 19, fontWeight: "700", color: "#222" },
  list: { padding: 16, paddingBottom: 40 },
  countText: { fontSize: 13, color: "#999", marginBottom: 12, marginLeft: 2 },
  card: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 14,
    marginBottom: 14,
    overflow: "hidden",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  statusStrip: { width: 5 },
  cardBody: { flex: 1, padding: 14 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconCircle: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: "#f4f4f8",
    alignItems: "center", justifyContent: "center",
  },
  cardTopText: { flex: 1 },
  mechanicName: { fontSize: 15, fontWeight: "700", color: "#222" },
  problemText: { fontSize: 12, color: "#888", marginTop: 2 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: "700" },
  divider: { height: 1, backgroundColor: "#f0f0f0", marginVertical: 12 },
  detailsRow: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  detailItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  detailText: { fontSize: 12, color: "#666" },
  amount: { fontWeight: "700", color: "#7b61ff" },
  phoneRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 8 },
  actionBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, marginTop: 12, paddingVertical: 9, borderRadius: 10, borderWidth: 1,
  },
  actionBtnText: { fontSize: 13, fontWeight: "700" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 100 },
  loadingText: { marginTop: 12, color: "#888", fontSize: 14 },
  errorText: { marginTop: 10, color: "#f44336", fontSize: 14 },
  retryBtn: {
    marginTop: 16, backgroundColor: "#7b61ff",
    paddingHorizontal: 32, paddingVertical: 10, borderRadius: 22,
  },
  retryText: { color: "#fff", fontWeight: "700" },
  emptyContainer: { alignItems: "center", paddingTop: 80 },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#aaa", marginTop: 16 },
  emptySubtitle: { fontSize: 13, color: "#bbb", marginTop: 6 },
  bookNowBtn: {
    marginTop: 24, backgroundColor: "#7b61ff",
    paddingHorizontal: 32, paddingVertical: 13, borderRadius: 25,
  },
  bookNowText: { color: "#fff", fontSize: 14, fontWeight: "700" },
});