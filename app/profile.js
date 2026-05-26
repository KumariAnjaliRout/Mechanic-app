// app/profile.js
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { getApiBaseUrl } from "../utils/serverHost";

export default function ProfileScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);

  const [userData, setUserData] = useState({ name: "", email: "", role: "", phone: "" });
  const [formData, setFormData] = useState({ name: "", phone: "" });

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem("authToken");
      const storedRaw = await AsyncStorage.getItem("userData");
      const storedUser = storedRaw ? JSON.parse(storedRaw) : null;

      // Try live API first
      if (token) {
        try {
          const response = await fetch(`${getApiBaseUrl()}/api/user/profile`, {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          });

          if (response.ok) {
            const data = await response.json();
            const mapped = {
              name: data.name ?? "",
              email: data.email ?? "",
              role: data.role ?? "user",
              phone: data.phone ?? data.phoneNo ?? "",
            };
            setUserData(mapped);
            setFormData({ name: mapped.name, phone: mapped.phone });
            await AsyncStorage.setItem("userData", JSON.stringify(mapped));
            setLoading(false);
            return;
          }
        } catch (apiErr) {
          console.log("API failed, using stored data:", apiErr);
        }
      }

      // Fallback: use data saved at login (email is always stored there)
      if (storedUser) {
        const mapped = {
          name: storedUser.name ?? "",
          email: storedUser.email ?? "",         // ← email from login, always present
          role: storedUser.role ?? "user",
          phone: storedUser.phone ?? storedUser.phoneNo ?? "",
        };
        setUserData(mapped);
        setFormData({ name: mapped.name, phone: mapped.phone });
      }
    } catch (err) {
      console.log("loadProfile error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      Alert.alert("Validation", "Name cannot be empty.");
      return;
    }

    setSaving(true);
    try {
      const token = await AsyncStorage.getItem("authToken");

      const response = await fetch(`${getApiBaseUrl()}/api/user/profile/update`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token ?? ""}`,
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          phoneNo: formData.phone.trim(),
        }),
      });

      const updated = {
        ...userData,
        name: formData.name.trim(),
        phone: formData.phone.trim(),
      };

      if (response.ok) {
        Alert.alert("Success", "Profile updated successfully.");
      } else {
        Alert.alert("Saved Locally", "Server unreachable. Changes saved on device.");
      }

      setUserData(updated);
      setFormData({ name: updated.name, phone: updated.phone });
      setEditMode(false);
      await AsyncStorage.setItem("userData", JSON.stringify(updated));
    } catch (err) {
      console.log("Save error:", err);
      const updated = { ...userData, name: formData.name.trim(), phone: formData.phone.trim() };
      setUserData(updated);
      setFormData({ name: updated.name, phone: updated.phone });
      setEditMode(false);
      await AsyncStorage.setItem("userData", JSON.stringify(updated));
      Alert.alert("Saved Locally", "Changes saved on device.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData({ name: userData.name, phone: userData.phone });
    setEditMode(false);
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          await AsyncStorage.multiRemove(["authToken", "userData"]);
          router.replace("/login");
        },
      },
    ]);
  };

  const displayRole = (role) => {
    if (role === "mechanic") return "Mechanic";
    if (role === "user") return "Customer";
    return role ? role.charAt(0).toUpperCase() + role.slice(1) : "User";
  };

  const avatarLetter =
    userData.name?.charAt(0)?.toUpperCase() ||
    userData.email?.charAt(0)?.toUpperCase() ||
    "U";

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#7b61ff" />
        <Text style={styles.loadingText}>Loading profile…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>{editMode ? "Edit Profile" : "My Profile"}</Text>

        {editMode ? (
          <View style={styles.headerActions}>
            <TouchableOpacity onPress={handleCancel} style={styles.headerBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSave} disabled={saving} style={styles.saveBtn}>
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveBtnText}>Save</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity onPress={() => setEditMode(true)} style={styles.headerBtn}>
            <Ionicons name="create-outline" size={22} color="#7b61ff" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* Avatar */}
        <View style={styles.avatarContainer}>
          <LinearGradient colors={["#7b61ff", "#9b7bff"]} style={styles.avatarGradient}>
            <Text style={styles.avatarText}>{avatarLetter}</Text>
          </LinearGradient>
          <Text style={styles.displayName}>{userData.name || "No name set"}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{displayRole(userData.role)}</Text>
          </View>
        </View>

        {/* Info Card */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Profile Details</Text>

          {/* Name — editable */}
          <View style={styles.row}>
            <View style={styles.iconBox}>
              <Ionicons name="person-outline" size={20} color="#7b61ff" />
            </View>
            <View style={styles.rowContent}>
              <Text style={styles.rowLabel}>Full Name {editMode && <Text style={styles.required}>*</Text>}</Text>
              {editMode ? (
                <TextInput
                  style={styles.input}
                  value={formData.name}
                  onChangeText={(t) => setFormData((p) => ({ ...p, name: t }))}
                  placeholder="Enter your name"
                  placeholderTextColor="#bbb"
                  autoCapitalize="words"
                />
              ) : (
                <Text style={[styles.rowValue, !userData.name && styles.empty]}>
                  {userData.name || "Not set"}
                </Text>
              )}
            </View>
          </View>

          {/* Email — always read-only, fetched from login */}
          <View style={styles.row}>
            <View style={styles.iconBox}>
              <Ionicons name="mail-outline" size={20} color="#7b61ff" />
            </View>
            <View style={styles.rowContent}>
              <Text style={styles.rowLabel}>Email Address</Text>
              <Text style={[styles.rowValue, !userData.email && styles.empty]}>
                {userData.email || "Not available"}
              </Text>
              <Text style={styles.readOnlyHint}>Cannot be changed</Text>
            </View>
          </View>

          {/* Role — always read-only */}
          <View style={styles.row}>
            <View style={styles.iconBox}>
              <Ionicons name="shield-outline" size={20} color="#7b61ff" />
            </View>
            <View style={styles.rowContent}>
              <Text style={styles.rowLabel}>Account Role</Text>
              <Text style={styles.rowValue}>{displayRole(userData.role)}</Text>
            </View>
          </View>

          {/* Phone — editable */}
          <View style={[styles.row, { marginBottom: 0 }]}>
            <View style={styles.iconBox}>
              <Ionicons name="call-outline" size={20} color="#7b61ff" />
            </View>
            <View style={styles.rowContent}>
              <Text style={styles.rowLabel}>Phone Number</Text>
              {editMode ? (
                <TextInput
                  style={styles.input}
                  value={formData.phone}
                  onChangeText={(t) => setFormData((p) => ({ ...p, phone: t }))}
                  placeholder="Enter phone number"
                  placeholderTextColor="#bbb"
                  keyboardType="phone-pad"
                />
              ) : (
                <Text style={[styles.rowValue, !userData.phone && styles.empty]}>
                  {userData.phone || "Not set"}
                </Text>
              )}
            </View>
          </View>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color="#f44336" />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>

        <Text style={styles.version}>MechCare v1.0.0</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f4f4f8" },

  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#fff" },
  loadingText: { marginTop: 12, fontSize: 15, color: "#888" },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 60 : 40,
    paddingBottom: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#ebebeb",
  },
  headerBtn: { padding: 6, minWidth: 40 },
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#1a1a2e" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  cancelText: { color: "#999", fontSize: 15 },
  saveBtn: {
    backgroundColor: "#7b61ff",
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    minWidth: 60,
    alignItems: "center",
  },
  saveBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },

  content: { paddingBottom: 48 },

  avatarContainer: { alignItems: "center", marginTop: 32, marginBottom: 24 },
  avatarGradient: {
    width: 90,
    height: 90,
    borderRadius: 45,
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
    shadowColor: "#7b61ff",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  avatarText: { fontSize: 36, fontWeight: "800", color: "#fff" },
  displayName: { fontSize: 20, fontWeight: "700", color: "#1a1a2e", marginTop: 12 },
  roleBadge: {
    marginTop: 6,
    backgroundColor: "#ede9fe",
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 20,
  },
  roleText: { color: "#7b61ff", fontSize: 12, fontWeight: "700" },

  infoCard: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    borderRadius: 20,
    padding: 20,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
  },
  infoTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1a1a2e",
    marginBottom: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },

  row: { flexDirection: "row", marginBottom: 22 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#ede9fe",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
    flexShrink: 0,
  },
  rowContent: { flex: 1, justifyContent: "center" },
  rowLabel: {
    fontSize: 11,
    color: "#aaa",
    fontWeight: "600",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  required: { color: "#f44336" },
  rowValue: { fontSize: 15, color: "#1a1a2e", fontWeight: "500" },
  empty: { color: "#ccc", fontStyle: "italic" },
  readOnlyHint: { fontSize: 10, color: "#ccc", marginTop: 2 },
  input: {
    fontSize: 15,
    color: "#1a1a2e",
    paddingVertical: 4,
    borderBottomWidth: 1.5,
    borderBottomColor: "#7b61ff",
  },

  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 16,
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 25,
    backgroundColor: "#fff",
    gap: 8,
    borderWidth: 1.5,
    borderColor: "#f44336",
  },
  logoutText: { color: "#f44336", fontSize: 15, fontWeight: "700" },

  version: { textAlign: "center", color: "#ccc", fontSize: 11, marginTop: 20 },
});