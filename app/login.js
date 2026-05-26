import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import CustomButton from "../components/CustomButton";
import InputField from "../components/InputField";
import { getApiBaseUrl } from "../utils/serverHost";
import websocketService from "../services/websocket";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert("Error", "Please fill all fields");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      // ✅ Read as text first — safe regardless of what backend returns
      const raw = await response.text();
      console.log("Login raw response:", raw);
      console.log("Login status:", response.status);

      if (response.ok) {
        // Try to parse as JSON, fallback to treating raw as the token string
        let token = "";
        let userData = { email, name: "", role: "user", phone: "" };

        try {
          const data = JSON.parse(raw);
          console.log("Parsed login data:", data);

          // Handle all common backend response shapes
          token =
            data.token ??
            data.accessToken ??
            data.jwt ??
            data.access_token ??
            "";

          userData = {
            id: data.id ?? data.user?.id ?? null,
            name: data.name ?? data.user?.name ?? "",
            email: data.email ?? data.user?.email ?? email, // typed email as fallback
            role: data.role ?? data.user?.role ?? "user",
            phone: data.phone ?? data.phoneNo ?? data.user?.phone ?? data.user?.phoneNo ?? "",
          };
        } catch (_) {
          // Backend returned a plain string token directly
          console.log("Response is plain text (token):", raw);
          token = raw.trim();
          userData = { email, name: "", role: "user", phone: "" };
        }

        // Ensure numeric user id exists so WebSocket can subscribe
        if (!userData.id && token) {
          try {
            const profileRes = await fetch(`${getApiBaseUrl()}/api/user/profile`, {
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
            });
            if (profileRes.ok) {
              const profile = await profileRes.json();
              if (profile?.id) {
                userData.id = profile.id;
              }
            }
          } catch (e) {
            console.log("Profile fetch after login failed:", e.message);
          }
        }

        await AsyncStorage.setItem("authToken", token);
        await AsyncStorage.setItem("userData", JSON.stringify(userData));

        console.log("Saved token:", token ? "yes" : "empty");
        console.log("Saved userData:", userData);

        // Reconnect WebSocket with the new token (old STOMP session used stale auth)
        if (userData.id) {
          websocketService.forceReconnect(userData.id.toString()).catch((e) => {
            console.log("WS reconnect after login:", e?.message);
          });
        }

        Alert.alert("Success", "Logged in successfully!");
        router.replace("/home");
      } else {
        // Parse error message safely
        let errorMsg = "Invalid email or password.";
        try {
          const errData = JSON.parse(raw);
          errorMsg = errData.message ?? errData.error ?? errorMsg;
        } catch (_) {
          errorMsg = raw || errorMsg;
        }
        Alert.alert("Error", errorMsg);
      }
    } catch (error) {
      console.log("Login fetch error:", error.message);
      Alert.alert("Error", `Could not connect to server.\n${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground
      source={{
        uri: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?q=80&w=2083",
      }}
      style={styles.background}
    >
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <LinearGradient
        colors={["rgba(0,0,0,0.6)", "rgba(123,97,255,0.4)", "rgba(0,0,0,0.7)"]}
        style={styles.overlay}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.container}
        >
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>

          <View style={styles.logoContainer}>
            <View style={styles.logoCircle}>
              <Ionicons name="car-sport" size={50} color="#7b61ff" />
            </View>
            <Text style={styles.appName}>MechCare</Text>
            <Text style={styles.tagline}>Welcome back to trusted service</Text>
          </View>

          <View style={styles.formContainer}>
            <Text style={styles.title}>Login</Text>

            <View style={styles.subtitleContainer}>
              <Text style={styles.subtitle}>{"Don't have an account? "}</Text>
              <Text style={styles.link} onPress={() => router.replace("/signup")}>
                Sign up
              </Text>
            </View>

            <InputField
              placeholder="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              icon="mail-outline"
            />

            <InputField
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              icon="lock-closed-outline"
            />

            <TouchableOpacity style={styles.forgotPassword}>
              <Text style={styles.forgotText}>Forgot Password?</Text>
            </TouchableOpacity>

            <CustomButton
              title={loading ? "Logging in..." : "Login"}
              onPress={handleLogin}
              loading={loading}
            />

            <View style={styles.socialSection}>
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.orText}>Or continue with</Text>
                <View style={styles.dividerLine} />
              </View>

              <View style={styles.socialRow}>
                <TouchableOpacity style={styles.iconButton}>
                  <MaterialCommunityIcons name="google" size={24} color="#DB4437" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.iconButton}>
                  <MaterialCommunityIcons name="facebook" size={24} color="#4267B2" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.iconButton}>
                  <MaterialCommunityIcons name="twitter" size={24} color="#1DA1F2" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.iconButton}>
                  <Ionicons name="logo-apple" size={24} color="#000" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </LinearGradient>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, width: "100%", height: "100%" },
  overlay: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 25 },
  backButton: {
    position: "absolute",
    top: Platform.OS === "ios" ? 60 : 40,
    left: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  logoContainer: {
    alignItems: "center",
    marginTop: Platform.OS === "ios" ? 100 : 80,
    marginBottom: 30,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
    shadowColor: "#7b61ff",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  appName: { fontSize: 28, fontWeight: "bold", color: "#fff", letterSpacing: 1 },
  tagline: { fontSize: 12, color: "#ddd", marginTop: 5 },
  formContainer: {
    backgroundColor: "rgba(255,255,255,0.95)",
    borderRadius: 30,
    padding: 25,
    marginTop: 10,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  title: { fontSize: 32, fontWeight: "bold", textAlign: "center", marginBottom: 10, color: "#333" },
  subtitleContainer: { flexDirection: "row", justifyContent: "center", marginBottom: 25 },
  subtitle: { fontSize: 14, color: "#666" },
  link: { fontSize: 14, color: "#7b61ff", fontWeight: "bold" },
  forgotPassword: { alignSelf: "flex-end", marginBottom: 25 },
  forgotText: { color: "#7b61ff", fontSize: 13, fontWeight: "500" },
  socialSection: { marginTop: 25 },
  divider: { flexDirection: "row", alignItems: "center", marginBottom: 20 },
  dividerLine: { flex: 1, height: 1, backgroundColor: "#e0e0e0" },
  orText: { textAlign: "center", marginHorizontal: 15, color: "#999", fontSize: 12 },
  socialRow: { flexDirection: "row", justifyContent: "center", gap: 15 },
  iconButton: {
    padding: 12,
    borderRadius: 50,
    backgroundColor: "#fff",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    width: 50,
    height: 50,
    justifyContent: "center",
    alignItems: "center",
  },
});