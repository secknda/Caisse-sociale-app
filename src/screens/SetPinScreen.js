import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { setPin, setDeviceOwnerName, setBiometricEnabled, isBiometricAvailable } from "../utils/auth";
import { PrimaryButton, Card } from "../components/UI";
import { COLORS, SPACING } from "../theme";

export default function SetPinScreen({ onDone }) {
  const [name, setName] = useState("");
  const [pin, setPinValue] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [step, setStep] = useState(1);

  async function handleFinish() {
    if (!name.trim()) {
      Alert.alert("Nom requis", "Indiquez votre nom pour identifier vos versements enregistrés.");
      return;
    }
    if (pin.length < 4) {
      Alert.alert("Code PIN trop court", "Choisissez un code PIN d'au moins 4 chiffres.");
      return;
    }
    if (pin !== confirmPin) {
      Alert.alert("Les codes ne correspondent pas", "Vérifiez la confirmation de votre code PIN.");
      return;
    }
    await setPin(pin);
    await setDeviceOwnerName(name.trim());
    const bioAvailable = await isBiometricAvailable();
    if (bioAvailable) {
      await setBiometricEnabled(true);
    }
    onDone();
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.badge}>
        <Ionicons name="shield-checkmark" size={30} color={COLORS.gold} />
      </View>
      <Text style={styles.title}>Caisse Sociale{"\n"}Gade Ndemba</Text>
      <Text style={styles.subtitle}>Configuration initiale de l'application</Text>

      <Card style={{ marginTop: SPACING.lg }}>
        <Text style={styles.label}>Votre nom (collecteur)</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex : Babacar GAYE"
          value={name}
          onChangeText={setName}
        />

        <Text style={[styles.label, { marginTop: SPACING.md }]}>Choisir un code PIN</Text>
        <TextInput
          style={styles.input}
          placeholder="4 à 6 chiffres"
          value={pin}
          onChangeText={setPinValue}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={6}
        />

        <Text style={[styles.label, { marginTop: SPACING.md }]}>Confirmer le code PIN</Text>
        <TextInput
          style={styles.input}
          placeholder="Retapez le code"
          value={confirmPin}
          onChangeText={setConfirmPin}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={6}
        />
      </Card>

      <PrimaryButton title="Terminer la configuration" onPress={handleFinish} />

      <Text style={styles.note}>
        L'empreinte digitale / Face ID sera proposée automatiquement si votre téléphone la prend en charge.
        Vous pourrez modifier ces réglages plus tard dans « Paramètres ».
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.navy, padding: SPACING.lg, justifyContent: "center" },
  badge: {
    width: 58, height: 58, borderRadius: 29, backgroundColor: "rgba(242,166,90,0.15)",
    borderWidth: 1.5, borderColor: COLORS.gold, alignItems: "center", justifyContent: "center",
    alignSelf: "center", marginBottom: SPACING.md,
  },
  title: { color: "#fff", fontSize: 26, fontWeight: "800", textAlign: "center" },
  subtitle: { color: COLORS.gold, fontSize: 14, textAlign: "center", marginTop: SPACING.sm },
  label: { color: COLORS.text, fontWeight: "600", marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: "#fff",
  },
  note: { color: "#D8E0EE", fontSize: 12, textAlign: "center", marginTop: SPACING.lg },
});
