// app/payment.js - Simplified version using passed data
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function PaymentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { billData, amount, mechanicName } = params;

  const [amountToPay, setAmountToPay] = useState(0);
  const [mechanicNameState, setMechanicNameState] = useState(mechanicName || "");

  useEffect(() => {
    if (billData) {
      try {
        const parsed = typeof billData === "string" ? JSON.parse(billData) : billData;
        if (parsed && parsed.totalAmount != null) {
          setAmountToPay(Number(parsed.totalAmount));
        }
      } catch (e) {
        console.warn("Failed to parse billData", e);
      }
    } else if (amount) {
      setAmountToPay(Number(amount));
    }
  }, [billData, amount]);
  
  const [selectedMethod, setSelectedMethod] = useState("cash");
  const [loading, setLoading] = useState(false);
  const [showUPIModal, setShowUPIModal] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
  const [upiId, setUpiId] = useState("");
  const [cardDetails, setCardDetails] = useState({
    number: "", expiry: "", cvv: "", name: "",
  });

  const paymentMethods = [
    { id: "cash", name: "Cash", icon: "cash-outline", color: "#4caf50", description: "Pay with cash on delivery" },
    { id: "card", name: "Credit/Debit Card", icon: "card-outline", color: "#7b61ff", description: "Pay securely with card" },
    { id: "upi", name: "UPI", icon: "phone-portrait-outline", color: "#2196f3", description: "Google Pay, PhonePe, etc." },
  ];

  const [billDetails, setBillDetails] = useState({
    serviceCharge: 0,
    partsCost: 0,
    extraCharges: 0,
    total: 0,
    details: "",
  });

  useEffect(() => {
    if (billData) {
      // Bill data passed from booking screen
      try {
        const bill = typeof billData === "string" ? JSON.parse(billData) : billData;
        setBillDetails({
          serviceCharge: bill.serviceCharge || 0,
          partsCost: bill.partsCost || 0,
          extraCharges: bill.extraCharges || 0,
          total: bill.totalAmount || 0,
          details: bill.billingDetails || "",
        });
      } catch (error) {
        console.error("Error parsing bill data:", error);
        // Fallback to amount param
        if (amount) {
          setBillDetails({
            serviceCharge: parseInt(amount),
            partsCost: 0,
            extraCharges: 0,
            total: parseInt(amount),
            details: "",
          });
        }
      }
    } else if (amount) {
      // Manual amount fallback
      setBillDetails({
        serviceCharge: parseInt(amount),
        partsCost: 0,
        extraCharges: 0,
        total: parseInt(amount),
        details: "",
      });
    }
  }, [billData, amount]);

  const handlePayment = () => {
    if (selectedMethod === "upi") setShowUPIModal(true);
    else if (selectedMethod === "card") setShowCardModal(true);
    else processPayment();
  };

  const processPayment = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      Alert.alert(
        "Payment Successful! 🎉",
        `Your payment of ₹${billDetails.total} has been completed via ${getPaymentMethodName()}.`,
        [
          {
            text: "Done",
            onPress: () => {
              // This clears the navigation stack back to the root (Home)
              router.dismissAll();
              
              // Optional: navigate to history after returning home
              setTimeout(() => {
                router.push("/history");
              }, 100);
            }
          }
        ]
      );
    }, 2000);
  };

  const getPaymentMethodName = () => {
    switch (selectedMethod) {
      case "cash": return "Cash";
      case "upi": return "UPI";
      case "card": return "Card";
      default: return selectedMethod;
    }
  };

  const handleUPIPayment = () => {
    if (!upiId || upiId.length < 5) { 
      Alert.alert("Error", "Please enter a valid UPI ID"); 
      return; 
    }
    setShowUPIModal(false);
    processPayment();
  };

  const handleCardPayment = () => {
    if (!cardDetails.number || cardDetails.number.length < 19) { 
      Alert.alert("Error", "Please enter valid card number"); 
      return; 
    }
    if (!cardDetails.expiry || cardDetails.expiry.length < 5) { 
      Alert.alert("Error", "Please enter valid expiry (MM/YY)"); 
      return; 
    }
    if (!cardDetails.cvv || cardDetails.cvv.length < 3) { 
      Alert.alert("Error", "Please enter valid CVV"); 
      return; 
    }
    if (!cardDetails.name) { 
      Alert.alert("Error", "Please enter cardholder name"); 
      return; 
    }
    setShowCardModal(false);
    processPayment();
  };

  const formatCardNumber = (text) => {
    const cleaned = text.replace(/\s/g, '');
    return (cleaned.match(/.{1,4}/g)?.join(' ') || cleaned).slice(0, 19);
  };

  const formatExpiry = (text) => {
    const cleaned = text.replace(/\D/g, '');
    return cleaned.length >= 2 ? cleaned.slice(0, 2) + '/' + cleaned.slice(2, 4) : cleaned;
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Payment</Text>
          <View style={{ width: 40 }} />
        </View>

        {mechanicNameState && (
            <View style={styles.mechanicInfo}>
              <Ionicons name="person-circle" size={24} color="#7b61ff" />
              <Text style={styles.mechanicName}>Service by {mechanicNameState}</Text>
            </View>
          )}

        <View style={styles.billCard}>
          <Text style={styles.billTitle}>Bill Details</Text>

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Service Charge</Text>
            <Text style={styles.billValue}>₹{billDetails.serviceCharge}</Text>
          </View>

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Parts Cost</Text>
            <Text style={styles.billValue}>₹{billDetails.partsCost}</Text>
          </View>

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Extra Charges</Text>
            <Text style={styles.billValue}>₹{billDetails.extraCharges}</Text>
          </View>

          {billDetails.details ? (
            <View style={styles.billRow}>
              <Text style={styles.billLabel}>Details</Text>
              <Text style={[styles.billValue, { flex: 1, textAlign: 'right' }]}>{billDetails.details}</Text>
            </View>
          ) : null}

          <View style={[styles.billRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total Amount</Text>
            <Text style={styles.totalValue}>₹{billDetails.total}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Select Payment Method</Text>
        <View style={styles.methodsContainer}>
          {paymentMethods.map((method) => (
            <TouchableOpacity
              key={method.id}
              style={[styles.methodCard, selectedMethod === method.id && styles.methodCardActive]}
              onPress={() => setSelectedMethod(method.id)}
            >
              <View style={[styles.methodIcon, { backgroundColor: method.color + "15" }]}>
                <Ionicons name={method.icon} size={24} color={method.color} />
              </View>
              <View style={styles.methodInfo}>
                <Text style={styles.methodName}>{method.name}</Text>
                <Text style={styles.methodDescription}>{method.description}</Text>
              </View>
              <View style={[styles.radioCircle, selectedMethod === method.id && styles.radioCircleActive]}>
                {selectedMethod === method.id && <View style={styles.radioInner} />}
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.secureNote}>
          <Ionicons name="shield-checkmark" size={20} color="#4caf50" />
          <Text style={styles.secureText}>100% Secure Payment</Text>
          <Text style={styles.secureSubtext}>Your payment information is encrypted</Text>
        </View>

        <View style={styles.trustBadges}>
          <View style={styles.badge}>
            <Ionicons name="lock-closed" size={16} color="#7b61ff" />
            <Text style={styles.badgeText}>PCI DSS Compliant</Text>
          </View>
          <View style={styles.badge}>
            <Ionicons name="shield" size={16} color="#7b61ff" />
            <Text style={styles.badgeText}>SSL Secure</Text>
          </View>
        </View>
      </ScrollView>

      <TouchableOpacity style={styles.payButton} onPress={handlePayment} disabled={loading}>
        <LinearGradient colors={["#7b61ff", "#9b7bff"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.payGradient}>
          {loading
            ? <ActivityIndicator color="#fff" />
            : <>
                <Text style={styles.payButtonText}>Pay ₹{billDetails.total}</Text>
                <Ionicons name="arrow-forward" size={20} color="#fff" />
              </>
          }
        </LinearGradient>
      </TouchableOpacity>

      {/* UPI Modal */}
      <Modal visible={showUPIModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Enter UPI ID</Text>
            <Text style={styles.modalSubtitle}>Pay securely with any UPI app</Text>
            <View style={styles.upiInputContainer}>
              <Ionicons name="phone-portrait-outline" size={20} color="#7b61ff" />
              <TextInput
                style={styles.upiInputField}
                placeholder="username@okhdfcbank"
                placeholderTextColor="#999"
                value={upiId}
                onChangeText={setUpiId}
                autoCapitalize="none"
              />
            </View>
            <View style={styles.upiApps}>
              <Text style={styles.upiAppsTitle}>Supported UPI Apps</Text>
              <View style={styles.upiAppsList}>
                {["Google Pay","PhonePe","Paytm","Amazon Pay"].map(app => (
                  <View key={app} style={styles.upiAppBadge}><Text style={styles.upiAppText}>{app}</Text></View>
                ))}
              </View>
            </View>
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelModalBtn} onPress={() => setShowUPIModal(false)}>
                <Text style={styles.cancelModalText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmModalBtn} onPress={handleUPIPayment}>
                <LinearGradient colors={["#7b61ff", "#9b7bff"]} style={styles.confirmGradient}>
                  <Text style={styles.confirmModalText}>Pay ₹{billDetails.total}</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Card Modal */}
      <Modal visible={showCardModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Card Details</Text>
            <Text style={styles.modalSubtitle}>Enter your card information</Text>
            <View style={styles.cardInputGroup}>
              <Text style={styles.cardLabel}>Card Number</Text>
              <TextInput
                style={styles.cardInput} placeholder="1234 5678 9012 3456" placeholderTextColor="#999"
                keyboardType="numeric" maxLength={19}
                value={cardDetails.number}
                onChangeText={(t) => setCardDetails({...cardDetails, number: formatCardNumber(t)})}
              />
            </View>
            <View style={styles.cardRow}>
              <View style={[styles.cardInputGroup, { flex: 1, marginRight: 10 }]}>
                <Text style={styles.cardLabel}>Expiry</Text>
                <TextInput
                  style={styles.cardInput} placeholder="MM/YY" placeholderTextColor="#999"
                  keyboardType="numeric" maxLength={5}
                  value={cardDetails.expiry}
                  onChangeText={(t) => setCardDetails({...cardDetails, expiry: formatExpiry(t)})}
                />
              </View>
              <View style={[styles.cardInputGroup, { flex: 1 }]}>
                <Text style={styles.cardLabel}>CVV</Text>
                <TextInput
                  style={styles.cardInput} placeholder="123" placeholderTextColor="#999"
                  keyboardType="numeric" secureTextEntry maxLength={3}
                  value={cardDetails.cvv}
                  onChangeText={(t) => setCardDetails({...cardDetails, cvv: t.slice(0,3)})}
                />
              </View>
            </View>
            <View style={styles.cardInputGroup}>
              <Text style={styles.cardLabel}>Cardholder Name</Text>
              <TextInput
                style={styles.cardInput} placeholder="Name on card" placeholderTextColor="#999"
                autoCapitalize="characters"
                value={cardDetails.name}
                onChangeText={(t) => setCardDetails({...cardDetails, name: t})}
              />
            </View>
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelModalBtn} onPress={() => setShowCardModal(false)}>
                <Text style={styles.cancelModalText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmModalBtn} onPress={handleCardPayment}>
                <LinearGradient colors={["#7b61ff", "#9b7bff"]} style={styles.confirmGradient}>
                  <Text style={styles.confirmModalText}>Pay ₹{billDetails.total}</Text>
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
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingTop: Platform.OS === "ios" ? 60 : 40, paddingBottom: 20, backgroundColor: "#fff" },
  backButton: { padding: 5 },
  headerTitle: { fontSize: 20, fontWeight: "bold", color: "#333" },
  mechanicInfo: { flexDirection: "row", alignItems: "center", backgroundColor: "#fff", marginHorizontal: 20, marginTop: 10, padding: 12, borderRadius: 12, gap: 10 },
  mechanicName: { fontSize: 14, color: "#666" },
  billCard: { backgroundColor: "#fff", margin: 20, padding: 20, borderRadius: 20, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 },
  billTitle: { fontSize: 18, fontWeight: "bold", color: "#333", marginBottom: 15 },
  billRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#f0f0f0" },
  billLabel: { fontSize: 14, color: "#666" },
  billValue: { fontSize: 14, fontWeight: "500", color: "#333" },
  totalRow: { borderBottomWidth: 0, paddingTop: 15, marginTop: 5 },
  totalLabel: { fontSize: 16, fontWeight: "bold", color: "#333" },
  totalValue: { fontSize: 20, fontWeight: "bold", color: "#7b61ff" },
  sectionTitle: { fontSize: 16, fontWeight: "bold", color: "#333", marginHorizontal: 20, marginBottom: 15 },
  methodsContainer: { marginHorizontal: 20, gap: 12 },
  methodCard: { flexDirection: "row", alignItems: "center", backgroundColor: "#fff", padding: 15, borderRadius: 15, borderWidth: 1, borderColor: "#e0e0e0" },
  methodCardActive: { borderColor: "#7b61ff", backgroundColor: "#f3e7ff" },
  methodIcon: { width: 45, height: 45, borderRadius: 23, justifyContent: "center", alignItems: "center", marginRight: 15 },
  methodInfo: { flex: 1 },
  methodName: { fontSize: 15, fontWeight: "600", color: "#333" },
  methodDescription: { fontSize: 11, color: "#999", marginTop: 2 },
  radioCircle: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: "#ccc", justifyContent: "center", alignItems: "center" },
  radioCircleActive: { borderColor: "#7b61ff" },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#7b61ff" },
  secureNote: { alignItems: "center", marginVertical: 20 },
  secureText: { fontSize: 12, color: "#666", fontWeight: "500" },
  secureSubtext: { fontSize: 10, color: "#999", marginTop: 4 },
  trustBadges: { flexDirection: "row", justifyContent: "center", gap: 20, marginBottom: 20 },
  badge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#f0f0f0", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  badgeText: { fontSize: 10, color: "#666" },
  payButton: { margin: 20, borderRadius: 25, overflow: "hidden" },
  payGradient: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 16, gap: 10 },
  payButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center" },
  modalContainer: { width: "85%", backgroundColor: "#fff", borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 20, fontWeight: "bold", color: "#333", textAlign: "center" },
  modalSubtitle: { fontSize: 13, color: "#666", textAlign: "center", marginTop: 5, marginBottom: 20 },
  upiInputContainer: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#e0e0e0", borderRadius: 12, paddingHorizontal: 15, paddingVertical: 12, gap: 10, marginBottom: 20 },
  upiInputField: { flex: 1, fontSize: 14, color: "#333" },
  upiApps: { marginBottom: 20 },
  upiAppsTitle: { fontSize: 12, color: "#666", marginBottom: 10 },
  upiAppsList: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  upiAppBadge: { backgroundColor: "#f0f0f0", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 15 },
  upiAppText: { fontSize: 11, color: "#666" },
  cardInputGroup: { marginBottom: 15 },
  cardLabel: { fontSize: 12, color: "#666", marginBottom: 5 },
  cardInput: { borderWidth: 1, borderColor: "#e0e0e0", borderRadius: 12, paddingHorizontal: 15, paddingVertical: 12, fontSize: 14, color: "#333" },
  cardRow: { flexDirection: "row", marginBottom: 15 },
  modalButtons: { flexDirection: "row", gap: 12, marginTop: 10 },
  cancelModalBtn: { flex: 1, paddingVertical: 12, borderRadius: 25, borderWidth: 1, borderColor: "#e0e0e0", alignItems: "center" },
  cancelModalText: { color: "#666", fontSize: 14 },
  confirmModalBtn: { flex: 1, borderRadius: 25, overflow: "hidden" },
  confirmGradient: { paddingVertical: 12, alignItems: "center" },
  confirmModalText: { color: "#fff", fontSize: 14, fontWeight: "bold" },
});