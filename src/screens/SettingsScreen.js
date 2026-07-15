import React, { useEffect, useState } from "react";
import { View, Text, TextInput, ScrollView, Switch, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  getDeviceOwnerName, setDeviceOwnerName, setPin, isBiometricEnabled, setBiometricEnabled, isBiometricAvailable,
} from "../utils/auth";
import { Card, PrimaryButton, SectionTitle } from "../components/UI";
import { COLORS, SPACING, RADIUS } from "../theme";

export default function SettingsScreen() {
  const [name, setName] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [bioEnabled, setBioEnabled] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);

  useEffect(() => {
    (async () => {
      setName(await getDeviceOwnerName());
      setBioEnabled(await isBiometricEnabled());
      setBioAvailable(await isBiometricAvailable());
    })();
  }, []);

  async function saveName() {
    await setDeviceOwnerName(name.trim());
    Alert.alert("Enregistré", "Votre nom a été mis à jour.");
  }

  async function savePin() {
    if (newPin.length < 4) {
      Alert.alert("Code trop court", "Choisissez un code PIN d'au moins 4 chiffres.");
      return;
    }
    if (newPin !== confirmPin) {
      Alert.alert("Erreur", "Les deux codes ne correspondent pas.");
      return;
    }
    await setPin(newPin);
    setNewPin(""); setConfirmPin("");
    Alert.alert("Enregistré", "Votre code PIN a été modifié.");
  }

  async function toggleBio(value) {
    setBioEnabled(value);
    await setBiometricEnabled(value);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
        <SectionTitle>Profil du collecteur</SectionTitle>
        <Card>
          <Text style={styles.label}>Votre nom</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} />
          <PrimaryButton title="Enregistrer" onPress={saveName} style={{ marginTop: SPACING.md }} />
        </Card>

        <SectionTitle>Sécurité</SectionTitle>
        <Card>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Déverrouillage par empreinte / Face ID</Text>
              <Text style={styles.hint}>
                {bioAvailable ? "Disponible sur cet appareil." : "Non disponible ou non configuré sur cet appareil."}
              </Text>
            </View>
            <Switch value={bioEnabled} onValueChange={toggleBio} disabled={!bioAvailable} />
          </View>
        </Card>

        <Card>
          <Text style={styles.label}>Nouveau code PIN</Text>
          <TextInput style={styles.input} value={newPin} onChangeText={setNewPin} secureTextEntry keyboardType="number-pad" maxLength={6} />
          <Text style={[styles.label, { marginTop: SPACING.sm }]}>Confirmer le nouveau code PIN</Text>
          <TextInput style={styles.input} value={confirmPin} onChangeText={setConfirmPin} secureTextEntry keyboardType="number-pad" maxLength={6} />
          <PrimaryButton title="Modifier le code PIN" onPress={savePin} style={{ marginTop: SPACING.md }} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = {
  label: { color: COLORS.text, fontWeight: "600", marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: "#fff",
  },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  hint: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
};
