import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NotificationProvider } from "../context/NotificationContext";

export default function RootLayout() {
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = await AsyncStorage.getItem("authToken");
        const rootSegment = segments[0];

        const isPublicRoute = 
          rootSegment === "index" ||
          rootSegment === "login" || 
          rootSegment === "signup" || 
          rootSegment === "" || 
          rootSegment === undefined;

        if (!token && !isPublicRoute) {
          // Redirect unauthenticated user to landing page
          setTimeout(() => {
            router.replace("/");
          }, 0);
        }
      } catch (e) {
        console.error("Auth guard error:", e);
      }
    };

    checkAuth();
  }, [segments]);

  return (
    <NotificationProvider>
      <Stack
        screenOptions={{ headerShown: false, animation: "slide_from_right" }}
      />
    </NotificationProvider>
  );
}