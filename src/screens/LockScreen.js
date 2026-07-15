import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  verifyPin, isBiometricEnabled, isBiometricAvailable, promptBiometric,
} from "../utils/auth";
import { COLORS, SPACING } from "../theme";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9, "bio", 0, "del"];

export default function LockScreen({ onUnlock }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [canUseBio, setCanUseBio] = useState(false);

  useEffect(() => {
    (async () => {
      const enabled = await isBiometricEnabled();
      const available = await isBiometricAvailable();
      setCanUseBio(enabled && available);
      if (enabled && available) {
        tryBiometric();
      }
    })();
  }, []);

  const tryBiometric = useCallback(async () => {
    const ok = await promptBiometric();
    if (ok) onUnlock();
  }, [onUnlock]);

  async function handleDigit(d) {
    setError("");
    if (d === "del") {
      setPin((p) => p.slice(0, -1));
      return;
    }
    if (d === "bio") {
      tryBiometric();
      return;
    }
    const next = (pin + String(d)).slice(0, 6);
    setPin(next);
    if (next.length >= 4) {
      const ok = await verifyPin(next);
      if (ok) {
        onUnlock();
      } else if (next.length === 6) {
        setError("Code PIN incorrect");
        setPin("");
      }
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.badge}>
        <Ionicons name="shield-checkmark" size={34} color={COLORS.gold} />
      </View>

      <Text style={styles.title}>Caisse Sociale{"\n"}Gade Ndemba</Text>
      <Text style={styles.subtitle}>Entrez votre code PIN</Text>

      <View style={styles.dotsRow}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={[styles.dot, i < pin.length && styles.dotFilled]} />
        ))}
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.pad}>
        {DIGITS.map((d, idx) => {
          if (d === "bio" && !canUseBio) {
            return <View key={idx} style={styles.key} />;
          }
          return (
            <Pressable key={idx} style={({ pressed }) => [styles.key, pressed && styles.keyPressed]} onPress={() => handleDigit(d)}>
              {d === "del" ? (
                <Ionicons name="backspace-outline" size={26} color="#fff" />
              ) : d === "bio" ? (
                <Ionicons name="finger-print-outline" size={28} color={COLORS.gold} />
              ) : (
                <Text style={styles.keyText}>{d}</Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.navy, alignItems: "center", justifyContent: "center", padding: SPACING.lg },
  badge: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(242,166,90,0.15)",
    borderWidth: 1.5, borderColor: COLORS.gold, alignItems: "center", justifyContent: "center",
    marginBottom: SPACING.md,
  },
  title: { color: "#fff", fontSize: 24, fontWeight: "800", textAlign: "center" },
  subtitle: { color: COLORS.gold, fontSize: 14, marginTop: SPACING.sm, marginBottom: SPACING.lg },
  dotsRow: { flexDirection: "row", gap: 12, marginBottom: SPACING.md },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: "#fff" },
  dotFilled: { backgroundColor: COLORS.orange, borderColor: COLORS.orange },
  error: { color: "#FF9E9E", marginBottom: SPACING.md },
  pad: { flexDirection: "row", flexWrap: "wrap", width: 260, justifyContent: "space-between", marginTop: SPACING.lg },
  key: {
    width: 76, height: 76, borderRadius: 38, backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center", justifyContent: "center", marginBottom: 14,
  },
  keyPressed: { backgroundColor: "rgba(255,255,255,0.18)" },
  keyText: { color: "#fff", fontSize: 24, fontWeight: "600" },
});
