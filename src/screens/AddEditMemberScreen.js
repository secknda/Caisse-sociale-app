import React, { useEffect, useState } from "react";
import { View, Text, TextInput, StyleSheet, ScrollView, Pressable, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { createMember, updateMember, getMember, deleteMember } from "../db/repository";
import { PrimaryButton, SecondaryButton, Card } from "../components/UI";
import { COLORS, SPACING, RADIUS } from "../theme";
import { MONTHLY_AMOUNT } from "../utils/constants";
import { formatPhoneInput } from "../utils/phone";

export default function AddEditMemberScreen({ route, navigation }) {
  const memberId = route.params && route.params.memberId;
  const isEdit = !!memberId;

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("H");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (isEdit) {
      (async () => {
        const m = await getMember(memberId);
        if (m) {
          setFirstName(m.first_name);
          setLastName(m.last_name);
          setPhone(m.phone || "");
          setGender(m.gender);
          setNote(m.note || "");
        }
      })();
    }
  }, [memberId]);

  async function handleSave() {
    if (!firstName.trim() || !lastName.trim()) {
      Alert.alert("Champs requis", "Le nom et le prénom sont obligatoires.");
      return;
    }
    if (isEdit) {
      await updateMember(memberId, { first_name: firstName, last_name: lastName, phone, gender, note });
    } else {
      await createMember({ firstName, lastName, phone, gender, note });
    }
    navigation.goBack();
  }

  function handleDelete() {
    Alert.alert(
      "Supprimer ce membre ?",
      "Cette action retire le membre de la liste. Son historique de versements est conservé.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer", style: "destructive",
          onPress: async () => { await deleteMember(memberId); navigation.goBack(); },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
        <Card>
          <Text style={styles.label}>Prénom</Text>
          <TextInput style={styles.input} value={firstName} onChangeText={setFirstName} placeholder="Ex : Babacar" />

          <Text style={[styles.label, { marginTop: SPACING.md }]}>Nom</Text>
          <TextInput style={styles.input} value={lastName} onChangeText={setLastName} placeholder="Ex : Gaye" />

          <Text style={[styles.label, { marginTop: SPACING.md }]}>Téléphone</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={(text) => setPhone(formatPhoneInput(text))}
            keyboardType="phone-pad"
            placeholder="77 000 00 00"
          />

          <Text style={[styles.label, { marginTop: SPACING.md }]}>Sexe</Text>
          <View style={styles.genderRow}>
            <GenderOption label={`Homme (${MONTHLY_AMOUNT.H} F/mois)`} selected={gender === "H"} onPress={() => setGender("H")} />
            <GenderOption label={`Femme (${MONTHLY_AMOUNT.F} F/mois)`} selected={gender === "F"} onPress={() => setGender("F")} />
          </View>

          <Text style={[styles.label, { marginTop: SPACING.md }]}>Note (optionnel)</Text>
          <TextInput style={styles.input} value={note} onChangeText={setNote} placeholder="Remarque libre" />
        </Card>

        <PrimaryButton title={isEdit ? "Enregistrer les modifications" : "Ajouter le membre"} onPress={handleSave} />

        {isEdit && (
          <SecondaryButton title="Supprimer ce membre" onPress={handleDelete} style={{ marginTop: SPACING.md, borderColor: COLORS.danger }} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function GenderOption({ label, selected, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.genderOption, selected && { backgroundColor: COLORS.navy, borderColor: COLORS.navy }]}
    >
      <Text style={[styles.genderOptionText, selected && { color: "#fff" }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { color: COLORS.text, fontWeight: "600", marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: "#fff",
  },
  genderRow: { flexDirection: "row", gap: 10 },
  genderOption: {
    flex: 1, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.sm,
    paddingVertical: 12, alignItems: "center",
  },
  genderOptionText: { fontWeight: "700", color: COLORS.text, fontSize: 13 },
});
