import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useFocusEffect } from "expo-router";
import { useState, useCallback, useEffect } from "react";
import {
  Alert,
  Animated,
  Dimensions,
  Image,
  ImageBackground,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const { width, height } = Dimensions.get("window");

export default function LandingPage() {
  const [menuVisible, setMenuVisible] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState(null);
  const router = useRouter();
  const slideAnim = useState(new Animated.Value(-width))[0];

  useFocusEffect(
    useCallback(() => {
      checkLoginStatus();
    }, [])
  );

  const checkLoginStatus = async () => {
    try {
      const token = await AsyncStorage.getItem("authToken");
      const storedUser = await AsyncStorage.getItem("userData");
      if (token) {
        setIsLoggedIn(true);
        if (storedUser) {
          setUser(JSON.parse(storedUser));
        }
      } else {
        setIsLoggedIn(false);
        setUser(null);
      }
    } catch (e) {
      console.log("Error checking login status:", e);
    }
  };

  const openMenu = () => {
    setMenuVisible(true);
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const closeMenu = () => {
    Animated.timing(slideAnim, {
      toValue: -width,
      duration: 300,
      useNativeDriver: true,
    }).start(() => setMenuVisible(false));
  };

  const menuItems = [
    { name: "Home", icon: "home-outline", route: "/" },
    { name: "Services", icon: "construct-outline", route: "/services" },
    { name: "Bookings", icon: "calendar-outline", route: "/bookings" },
    {
      name: "Notifications",
      icon: "notifications-outline",
      route: "/notifications",
    },
    { name: "Profile", icon: "person-outline", route: "/profile" },
    { name: "Support", icon: "help-circle-outline", route: "/support" },
  ];

  const services = [
    {
      name: "Engine Repair",
      icon: "car-sport",
      color: "#7b61ff",
      desc: "Expert engine diagnostics & repair",
    },
    {
      name: "Oil Change",
      icon: "water",
      color: "#ff6b35",
      desc: "Quality oil & filter replacement",
    },
    {
      name: "Brake Service",
      icon: "disc",
      color: "#ff4444",
      desc: "Brake pad & rotor replacement",
    },
    {
      name: "AC Service",
      icon: "snow",
      color: "#4caf50",
      desc: "Complete AC cooling repair",
    },
    {
      name: "Tire Rotation",
      icon: "swap-horizontal",
      color: "#2196f3",
      desc: "Tire balancing & alignment",
    },
    {
      name: "Battery Check",
      icon: "battery-charging",
      color: "#ff9800",
      desc: "Battery testing & replacement",
    },
    {
      name: "Transmission",
      icon: "settings",
      color: "#9c27b0",
      desc: "Gearbox repair & maintenance",
    },
    {
      name: "Suspension",
      icon: "car",
      color: "#795548",
      desc: "Shock & strut replacement",
    },
  ];

  const features = [
    {
      name: "24/7 Support",
      icon: "call",
      desc: "Emergency assistance anytime",
    },
    {
      name: "Certified Mechanics",
      icon: "shield-checkmark",
      desc: "Verified & trained experts",
    },
    {
      name: "Best Price",
      icon: "cash",
      desc: "Transparent & affordable pricing",
    },
    { name: "Fast Service", icon: "flash", desc: "Quick response & repair" },
  ];

  const testimonials = [
    {
      name: "Rahul Sharma",
      rating: 5,
      comment: "Excellent service! My car was fixed within 2 hours.",
      image: "https://randomuser.me/api/portraits/men/1.jpg",
    },
    {
      name: "Priya Patel",
      rating: 5,
      comment: "Very professional mechanics. Highly recommended!",
      image: "https://randomuser.me/api/portraits/women/1.jpg",
    },
    {
      name: "Amit Kumar",
      rating: 4,
      comment: "Good service at reasonable prices.",
      image: "https://randomuser.me/api/portraits/men/2.jpg",
    },
    {
      name: "Neha Singh",
      rating: 5,
      comment: "Best service ever! Will definitely recommend.",
      image: "https://randomuser.me/api/portraits/women/2.jpg",
    },
    {
      name: "Vikram Mehta",
      rating: 4,
      comment: "Quick response and quality work.",
      image: "https://randomuser.me/api/portraits/men/3.jpg",
    },
  ];

  const aboutImages = [
    "https://images.unsplash.com/photo-1487754180451-c456f719a1fc?q=80&w=2070",
    "https://images.unsplash.com/photo-1580273916550-e323be2ae537?q=80&w=2064",
    "https://images.unsplash.com/photo-1599474151975-1f978922fa02?q=80&w=1170",
    "https://plus.unsplash.com/premium_photo-1674375344746-2f27c4720440?q=80&w=1170"
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* ── Navbar with extra top padding ── */}
        <View style={styles.navbar}>
          <TouchableOpacity onPress={openMenu} style={styles.menuButton}>
            <Ionicons name="menu" size={28} color="#333" />
          </TouchableOpacity>
          <Text style={styles.logo}>MechCare</Text>
          {isLoggedIn ? (
            <TouchableOpacity
              style={styles.loginButton}
              onPress={() => router.push("/home")}
            >
              <LinearGradient
                colors={["#7b61ff", "#9b7bff"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.loginGradient}
              >
                <Text style={styles.loginText}>Home</Text>
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.loginButton}
              onPress={() => router.push("/login")}
            >
              <LinearGradient
                colors={["#7b61ff", "#9b7bff"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.loginGradient}
              >
                <Text style={styles.loginText}>Login</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>

        {/* ── Modern Side Menu Modal ── */}
        <Modal visible={menuVisible} animationType="none" transparent={true}>
          <View style={styles.modalContainer}>
            <TouchableOpacity
              style={styles.overlay}
              onPress={closeMenu}
              activeOpacity={1}
            />
            <Animated.View
              style={[
                styles.menuContainer,
                { transform: [{ translateX: slideAnim }] },
              ]}
            >
              <View style={styles.menuHeader}>
                <LinearGradient
                  colors={["#7b61ff", "#9b7bff"]}
                  style={styles.menuHeaderGradient}
                >
                  <View style={styles.userAvatar}>
                    <Ionicons name="person" size={40} color="#7b61ff" />
                  </View>
                  {isLoggedIn && user ? (
                    <>
                      <Text style={styles.userName}>{user.name || "User"}</Text>
                      <Text style={styles.userEmail}>{user.email || ""}</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.userName}>Welcome!</Text>
                      <Text style={styles.userEmail}>Sign in to continue</Text>
                      <TouchableOpacity
                        style={styles.signinMenuBtn}
                        onPress={() => {
                          closeMenu();
                          router.push("/login");
                        }}
                      >
                        <Text style={styles.signinMenuText}>Sign In / Sign Up</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </LinearGradient>
              </View>

              <ScrollView style={styles.menuItems}>
                {menuItems.map((item) => (
                  <TouchableOpacity
                    key={item.name}
                    style={styles.menuItem}
                    onPress={async () => {
                      closeMenu();
                      const token = await AsyncStorage.getItem("authToken");
                      if (item.name === "Support") {
                        Alert.alert("Support", "Support feature is coming soon!");
                        return;
                      }

                      if (token) {
                        if (item.name === "Home" || item.name === "Services") {
                          router.push("/home");
                        } else if (item.name === "Bookings") {
                          router.push("/history");
                        } else if (item.name === "Notifications") {
                          router.push("/notifications");
                        } else if (item.name === "Profile") {
                          router.push("/profile");
                        } else {
                          router.push(item.route);
                        }
                      } else {
                        Alert.alert(
                          "Authentication Required",
                          `Please sign in to access ${item.name}.`,
                          [
                            { text: "Cancel", style: "cancel" },
                            { text: "Sign In", onPress: () => router.push("/login") }
                          ]
                        );
                      }
                    }}
                  >
                    <View style={styles.menuIconContainer}>
                      <Ionicons name={item.icon} size={24} color="#7b61ff" />
                    </View>
                    <Text style={styles.menuItemText}>{item.name}</Text>
                    <Ionicons name="chevron-forward" size={20} color="#ccc" />
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={styles.menuFooter}>
                <TouchableOpacity 
                  style={styles.footerItem}
                  onPress={() => Alert.alert("Settings", "Settings feature is coming soon!")}
                >
                  <Ionicons name="settings-outline" size={20} color="#999" />
                  <Text style={styles.footerText}>Settings</Text>
                </TouchableOpacity>
                {isLoggedIn && (
                  <TouchableOpacity 
                    style={styles.footerItem}
                    onPress={async () => {
                      closeMenu();
                      Alert.alert("Logout", "Are you sure you want to logout?", [
                        { text: "Cancel", style: "cancel" },
                        {
                          text: "Logout",
                          style: "destructive",
                          onPress: async () => {
                            await AsyncStorage.multiRemove(["authToken", "userData"]);
                            setIsLoggedIn(false);
                            setUser(null);
                            router.replace("/");
                          },
                        },
                      ]);
                    }}
                  >
                    <Ionicons name="log-out-outline" size={20} color="#f44336" />
                    <Text style={[styles.footerText, { color: "#f44336" }]}>Logout</Text>
                  </TouchableOpacity>
                )}
              </View>
            </Animated.View>
          </View>
        </Modal>

        {/* ── Hero Section with Better Background ── */}
        <ImageBackground
          source={{
            uri: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?q=80&w=2083",
          }}
          style={styles.hero}
        >
          <LinearGradient
            colors={[
              "rgba(0,0,0,0.7)",
              "rgba(0,0,0,0.4)",
              "rgba(123,97,255,0.3)",
            ]}
            style={styles.heroOverlay}
          >
            <Text style={styles.heroTitle}>
              Fast & Trusted{"\n"}Vehicle Service
            </Text>
            <Text style={styles.heroSubtitle}>
              Book professional mechanics near you
            </Text>
            <TouchableOpacity
              style={styles.ctaButton}
              onPress={() => router.push("/signup")}
            >
              <LinearGradient
                colors={["#7b61ff", "#9b7bff"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.ctaGradient}
              >
                <Text style={styles.ctaText}>Get Started</Text>
                <Ionicons name="arrow-forward" size={12} color="#fff" />
              </LinearGradient>
            </TouchableOpacity>
          </LinearGradient>
        </ImageBackground>

        {/* ── About MechCare Section with Multiple Images ── */}
        <View style={styles.aboutSection}>
          <Text style={styles.sectionTitle}>About MechCare</Text>

          {/* Horizontal scrolling images */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.aboutImagesContainer}
          >
            {aboutImages.map((img, index) => (
              <Image
                key={index}
                source={{ uri: img }}
                style={styles.aboutImageCard}
              />
            ))}
          </ScrollView>

          <View style={styles.aboutContent}>
            <Text style={styles.aboutText}>
              {"MechCare is India's fastest growing vehicle service platform "}
              connecting car owners with trusted, certified mechanics. We
              provide doorstep repair, emergency assistance, and preventive
              maintenance services at transparent prices.
            </Text>

            <View style={styles.aboutHighlights}>
              <View style={styles.highlightItem}>
                <Ionicons name="checkmark-circle" size={22} color="#7b61ff" />
                <Text style={styles.highlightText}>100% Trusted Mechanics</Text>
              </View>
              <View style={styles.highlightItem}>
                <Ionicons name="checkmark-circle" size={22} color="#7b61ff" />
                <Text style={styles.highlightText}>Free Pickup & Drop</Text>
              </View>
              <View style={styles.highlightItem}>
                <Ionicons name="checkmark-circle" size={22} color="#7b61ff" />
                <Text style={styles.highlightText}>6 Months Warranty</Text>
              </View>
              <View style={styles.highlightItem}>
                <Ionicons name="checkmark-circle" size={22} color="#7b61ff" />
                <Text style={styles.highlightText}>Real-time Tracking</Text>
              </View>
            </View>

            <View style={styles.statsContainer}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>50K+</Text>
                <Text style={styles.statLabel}>Happy Customers</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>1000+</Text>
                <Text style={styles.statLabel}>Certified Mechanics</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>500+</Text>
                <Text style={styles.statLabel}>Cities Covered</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>98%</Text>
                <Text style={styles.statLabel}>Satisfaction Rate</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── Features Section ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Why Choose MechCare?</Text>
          <View style={styles.featuresGrid}>
            {features.map((feature) => (
              <View key={feature.name} style={styles.featureCard}>
                <View style={styles.featureIcon}>
                  <Ionicons name={feature.icon} size={28} color="#7b61ff" />
                </View>
                <Text style={styles.featureName}>{feature.name}</Text>
                <Text style={styles.featureDesc}>{feature.desc}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── Services Section with Horizontal Scroll ── */}
        <ImageBackground
          source={{
            uri: "https://images.unsplash.com/photo-1487754180451-c456f719a1fc?q=80&w=2070",
          }}
          style={styles.servicesBgImage}
        >
          <LinearGradient
            colors={["rgba(123,97,255,0.92)", "rgba(155,123,255,0.92)"]}
            style={styles.servicesOverlay}
          >
            <View style={styles.servicesSectionWrapper}>
              <Text style={[styles.sectionTitle, styles.servicesTitle]}>
                Our Premium Services
              </Text>
              <Text style={styles.servicesSubtitle}>
                Quality repairs you can trust
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.servicesScrollContainer}
              >
                {services.map((service) => (
                  <TouchableOpacity
                    key={service.name}
                    style={styles.serviceCardHorizontal}
                  >
                    <View
                      style={[
                        styles.serviceIconHorizontal,
                        { backgroundColor: service.color + "20" },
                      ]}
                    >
                      <Ionicons
                        name={service.icon}
                        size={32}
                        color={service.color}
                      />
                    </View>
                    <Text style={styles.serviceNameHorizontal}>
                      {service.name}
                    </Text>
                    <Text style={styles.serviceDescHorizontal}>
                      {service.desc}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </LinearGradient>
        </ImageBackground>

        {/* ── How It Works ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>How It Works</Text>
          <View style={styles.howItWorksGrid}>
            {[
              {
                step: "01",
                title: "Request",
                desc: "Describe your vehicle issue",
                icon: "chatbubbles",
              },
              {
                step: "02",
                title: "Connect",
                desc: "Get matched with a mechanic",
                icon: "people",
              },
              {
                step: "03",
                title: "Repair",
                desc: "Expert fixes your vehicle",
                icon: "construct",
              },
              {
                step: "04",
                title: "Pay",
                desc: "Secure payment online",
                icon: "card",
              },
            ].map((item) => (
              <View key={item.step} style={styles.howItWorksCard}>
                <Text style={styles.stepNumber}>{item.step}</Text>
                <View style={styles.stepIcon}>
                  <Ionicons name={item.icon} size={30} color="#7b61ff" />
                </View>
                <Text style={styles.stepTitle}>{item.title}</Text>
                <Text style={styles.stepDesc}>{item.desc}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── Testimonials ── */}
        <View style={styles.testimonialSection}>
          <Text style={styles.sectionTitle}>What Our Customers Say</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.testimonialScroll}
            contentContainerStyle={styles.testimonialScrollContainer}
          >
            {testimonials.map((testimonial, index) => (
              <View key={index} style={styles.testimonialCard}>
                <Image
                  source={{ uri: testimonial.image }}
                  style={styles.testimonialImage}
                />
                <View style={styles.ratingContainer}>
                  {[...Array(5)].map((_, i) => (
                    <Ionicons
                      key={i}
                      name={i < testimonial.rating ? "star" : "star-outline"}
                      size={16}
                      color="#FFD700"
                    />
                  ))}
                </View>
                <Text style={styles.testimonialComment}>
                  &ldquo;{testimonial.comment}&rdquo;
                </Text>
                <Text style={styles.testimonialName}>{testimonial.name}</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* ── CTA Section ── */}
        <View style={styles.ctaSection}>
          <LinearGradient
            colors={["#7b61ff", "#9b7bff"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.ctaGradientBottom}
          >
            <Text style={styles.ctaTitleBottom}>
              Ready to get your vehicle fixed?
            </Text>
            <Text style={styles.ctaSubtitleBottom}>
              Join 50,000+ satisfied customers
            </Text>
            <TouchableOpacity
              style={styles.ctaButtonFooter}
              onPress={() => router.push("/signup")}
            >
              <Text style={styles.ctaButtonText}>Get Started →</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>

        {/* ── Footer ── */}
        <View style={styles.footer}>
          <Text style={styles.footerLogo}>MechCare</Text>
          <Text style={styles.footerDescription}>
            Your trusted partner for vehicle repair and maintenance.
          </Text>
          <View style={styles.footerLinks}>
            <TouchableOpacity>
              <Text style={styles.footerLink}>About Us</Text>
            </TouchableOpacity>
            <TouchableOpacity>
              <Text style={styles.footerLink}>Our Services</Text>
            </TouchableOpacity>
            <TouchableOpacity>
              <Text style={styles.footerLink}>Contact Us</Text>
            </TouchableOpacity>
            <TouchableOpacity>
              <Text style={styles.footerLink}>Privacy Policy</Text>
            </TouchableOpacity>
            <TouchableOpacity>
              <Text style={styles.footerLink}>Terms & Conditions</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.socialIcons}>
            <Ionicons name="logo-facebook" size={24} color="#7b61ff" />
            <Ionicons name="logo-twitter" size={24} color="#7b61ff" />
            <Ionicons name="logo-instagram" size={24} color="#7b61ff" />
            <Ionicons name="logo-linkedin" size={24} color="#7b61ff" />
            <Ionicons name="logo-youtube" size={24} color="#7b61ff" />
          </View>
          <Text style={styles.copyright}>
            © 2024 MechCare. All rights reserved.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#fff" },
  container: { flex: 1, backgroundColor: "#f9f9f9" },

  // Navbar - moved down with paddingTop
  navbar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 30, // Added extra top padding
    paddingBottom: 15,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  menuButton: { padding: 5 },
  logo: {
    fontWeight: "800",
    fontSize: 24,
    color: "#7b61ff",
    letterSpacing: -0.5,
  },
  loginButton: { borderRadius: 25, overflow: "hidden" },
  loginGradient: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 25,
  },
  loginText: { color: "#fff", fontWeight: "600", fontSize: 14 },

  // Menu Modal
  modalContainer: { flex: 1, flexDirection: "row" },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  menuContainer: {
    width: width * 0.75,
    backgroundColor: "#fff",
    height: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 5,
  },
  menuHeader: { height: 200, overflow: "hidden" },
  menuHeaderGradient: {
    flex: 1,
    padding: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  userAvatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  userName: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 4,
  },
  userEmail: { fontSize: 12, color: "#f0f0f0", marginBottom: 12 },
  signinMenuBtn: {
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
  },
  signinMenuText: { color: "#7b61ff", fontWeight: "600", fontSize: 12 },
  menuItems: { flex: 1 },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#f5f5f5",
  },
  menuIconContainer: {
    width: 35,
    height: 35,
    borderRadius: 10,
    backgroundColor: "#f3e7ff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  menuItemText: { flex: 1, fontSize: 16, color: "#333", fontWeight: "500" },
  menuFooter: {
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
    paddingVertical: 20,
    paddingHorizontal: 20,
    flexDirection: "row",
    justifyContent: "space-around",
  },
  footerItem: { flexDirection: "row", alignItems: "center", gap: 8 },

  // Hero
  hero: { height: 550 },
  heroOverlay: {
    flex: 1,
    padding: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: {
    fontSize: 44,
    color: "#fff",
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 10,
  },
  heroSubtitle: {
    fontSize: 18,
    color: "#eee",
    marginVertical: 10,
    textAlign: "center",
  },
  ctaButton: { marginTop: 20, borderRadius: 25, overflow: "hidden" },
  ctaGradient: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  ctaText: { color: "#fff", fontSize: 13, fontWeight: "bold" },

  // About Section with Multiple Images
  aboutSection: { padding: 20, backgroundColor: "#fff", marginTop: 10 },
  aboutImagesContainer: { paddingRight: 20, gap: 15 },
  aboutImageCard: {
    width: width - 80,
    height: 200,
    borderRadius: 20,
    marginRight: 15,
  },
  aboutContent: { paddingHorizontal: 10, marginTop: 20 },
  aboutText: {
    fontSize: 15,
    color: "#666",
    lineHeight: 24,
    marginTop: 10,
    textAlign: "center",
  },
  aboutHighlights: { marginTop: 20, gap: 12 },
  highlightItem: { flexDirection: "row", alignItems: "center", gap: 10 },
  highlightText: { fontSize: 14, color: "#333", fontWeight: "500" },
  statsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
    marginTop: 25,
    gap: 15,
  },
  statItem: { alignItems: "center", width: "45%", marginBottom: 15 },
  statNumber: { fontSize: 24, fontWeight: "bold", color: "#7b61ff" },
  statLabel: { fontSize: 12, color: "#666", marginTop: 5 },

  // Features
  section: { padding: 20 },
  sectionTitle: {
    fontSize: 26,
    fontWeight: "bold",
    marginBottom: 10,
    color: "#333",
    textAlign: "center",
  },
  featuresGrid: { flexDirection: "row", flexWrap: "wrap", gap: 15 },
  featureCard: {
    backgroundColor: "#fff",
    padding: 20,
    width: "47%",
    borderRadius: 15,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  featureIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#f3e7ff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  featureName: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 5,
    color: "#333",
  },
  featureDesc: { fontSize: 12, color: "#666", textAlign: "center" },

  // Services with Better Background
  servicesBgImage: { marginTop: 10 },
  servicesOverlay: { padding: 20 },
  servicesSectionWrapper: { padding: 10 },
  servicesTitle: { color: "#fff" },
  servicesSubtitle: {
    textAlign: "center",
    color: "#f0f0f0",
    marginBottom: 20,
    fontSize: 14,
  },
  servicesScrollContainer: { paddingRight: 20, gap: 15 },
  serviceCardHorizontal: {
    backgroundColor: "#fff",
    padding: 20,
    width: 160,
    borderRadius: 15,
    alignItems: "center",
    marginRight: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  serviceIconHorizontal: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  serviceNameHorizontal: {
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 5,
    color: "#333",
    textAlign: "center",
  },
  serviceDescHorizontal: { fontSize: 11, color: "#666", textAlign: "center" },

  // How It Works
  howItWorksGrid: { flexDirection: "row", flexWrap: "wrap", gap: 15 },
  howItWorksCard: {
    backgroundColor: "#fff",
    padding: 20,
    width: "47%",
    borderRadius: 15,
    alignItems: "center",
    position: "relative",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  stepNumber: {
    position: "absolute",
    top: 10,
    right: 15,
    fontSize: 24,
    fontWeight: "bold",
    color: "#f0f0f0",
  },
  stepIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#f3e7ff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
    marginTop: 10,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 5,
    color: "#333",
  },
  stepDesc: { fontSize: 12, color: "#666", textAlign: "center" },

  // Testimonials
  testimonialSection: { padding: 20, backgroundColor: "#fff", marginTop: 20 },
  testimonialScroll: { marginTop: 15 },
  testimonialScrollContainer: { paddingRight: 20, gap: 15 },
  testimonialCard: {
    backgroundColor: "#f9f9f9",
    padding: 20,
    width: 280,
    borderRadius: 15,
    marginRight: 15,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  testimonialImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginBottom: 10,
  },
  ratingContainer: { flexDirection: "row", marginBottom: 10, gap: 4 },
  testimonialComment: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginBottom: 10,
    fontStyle: "italic",
  },
  testimonialName: { fontSize: 14, fontWeight: "bold", color: "#333" },

  // Bottom CTA
  ctaSection: { padding: 20, marginBottom: 20 },
  ctaGradientBottom: { padding: 40, borderRadius: 20, alignItems: "center" },
  ctaTitleBottom: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    textAlign: "center",
    marginBottom: 10,
  },
  ctaSubtitleBottom: {
    fontSize: 14,
    color: "#f0f0f0",
    marginBottom: 20,
    textAlign: "center",
  },
  ctaButtonFooter: {
    backgroundColor: "#fff",
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  ctaButtonText: { color: "#7b61ff", fontSize: 16, fontWeight: "bold" },

  // Footer
  footer: {
    backgroundColor: "#1a1a2e",
    padding: 30,
    alignItems: "center",
    marginTop: 10,
  },
  footerLogo: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 15,
  },
  footerDescription: {
    color: "#aaa",
    textAlign: "center",
    marginBottom: 20,
    fontSize: 13,
    lineHeight: 20,
  },
  footerLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 15,
    marginBottom: 20,
  },
  footerLink: { color: "#ccc", fontSize: 12 },
  socialIcons: { flexDirection: "row", gap: 20, marginBottom: 15 },
  copyright: { color: "#666", fontSize: 11, textAlign: "center" },
});
