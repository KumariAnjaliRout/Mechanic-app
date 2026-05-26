import { StyleSheet, Text, View } from "react-native";

export default function StatCard({ label, value }) {
  return (
    <View style={styles.card}>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 20,
    backgroundColor: "#fff",
    borderRadius: 10,
    alignItems: "center",
    width: "45%",
    elevation: 3,
  },
  value: { fontSize: 24, fontWeight: "bold", color: "#007AFF" },
  label: { fontSize: 14, color: "#666" },
});
