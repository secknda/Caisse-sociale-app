import React, { useEffect, useMemo, useState } from "react";
import { View, Text, TextInput, StyleSheet, ScrollView, Pressable, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  listMembers, getMember, createMember, createCotisation, paidMonthsForMember,
} from "../db/repository";
import { getDeviceOwnerName } from "../utils/auth";
import { formatPhoneInput } from "../utils/phone";
import { currentCampaignYear, campaignMonthKeys, nextUnpaidMonths, monthKeyLabel } from "../utils/months";
import { PAYMENT_METHODS, MONTHLY_AMOUNT } from "../utils/constants";
import { Card, PrimaryButton, SecondaryButton, SectionTitle } from "../components/UI";
import MonthGrid from "../components/MonthGrid";
import { COLORS, SPACING, RADIUS } from "../theme";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default function RecordCotisationScreen({ route, navigation }) {
  const presetMemberId = route.params && route.params.memberId;
  const presetMonth = route.params && route.params.presetMonth;

  const [member, setMember] = useState(null);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [creatingNew, setCreatingNew] = useState(false);
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newGender, setNewGender] = useState("H");

  const [date, setDate] = useState(todayStr());
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("Espèces");
  const [monthsCovered, setMonthsCovered] = useState(presetMonth ? [presetMonth] : []);
  const [paidSet, setPaidSet] = useState(new Set());

  const campaignYear = currentCampaignYear();
  const monthKeys = campaignMonthKeys(campaignYear);

  useEffect(() => {
    if (presetMemberId) {
      (async () => {
        const m = await getMember(presetMemberId);
        setMember(m);
        setPaidSet(await paidMonthsForMember(presetMemberId));
      })();
    }
  }, [presetMemberId]);

  useEffect(() => {
    if (!member && search.trim()) {
      listMembers({ search }).then(setResults);
    } else {
      setResults([]);
    }
  }, [search, member]);

  const amountValue = useMemo(() => parseInt(amount, 10) || 0, [amount]);
  const monthlyRate = member ? MONTHLY_AMOUNT[member.gender] : (newGender ? MONTHLY_AMOUNT[newGender] : 500);

  function autoFillMonths() {
    const count = monthlyRate > 0 ? Math.floor(amountValue / monthlyRate) : 0;
    if (count <= 0) {
      Alert.alert("Montant insuffisant", "Le montant ne couvre pas un mois complet de cotisation.");
      return;
    }
    const next = nextUnpaidMonths(monthKeys, paidSet, count);
    setMonthsCovered(next);
  }

  function toggleMonth(key) {
    setMonthsCovered((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key].sort()));
  }

  async function handleSave() {
    let memberId = member ? member.id : null;

    if (!memberId) {
      if (!newFirstName.trim() || !newLastName.trim()) {
        Alert.alert("Membre requis", "Sélectionnez un membre existant ou créez-en un nouveau (nom et prénom requis).");
        return;
      }
      memberId = await createMember({
        firstName: newFirstName, lastName: newLastName, phone: newPhone, gender: newGender,
      });
    }

    if (!amount || parseInt(amount, 10) <= 0) {
      Alert.alert("Montant requis", "Indiquez le montant reçu du membre.");
      return;
    }
    if (monthsCovered.length === 0) {
      Alert.alert("Mois requis", "Sélectionnez au moins un mois couvert par cette cotisation (ou utilisez le calcul automatique).");
      return;
    }

    const recordedBy = await getDeviceOwnerName();
    await createCotisation({
      memberId,
      paymentDate: date,
      amount: amountValue,
      monthsCovered,
      paymentMethod: method,
      recordedBy,
    });

    Alert.alert("Cotisation enregistrée", "La cotisation a bien été enregistrée.", [
      { text: "OK", onPress: () => navigation.goBack() },
    ]);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
        <SectionTitle>Membre</SectionTitle>
        {member ? (
          <Card>
            <Text style={styles.memberName}>{member.last_name} {member.first_name}</Text>
            <Text style={styles.memberMeta}>{member.gender === "H" ? "Homme" : "Femme"} · {MONTHLY_AMOUNT[member.gender]} F/mois</Text>
            {!presetMemberId && (
              <SecondaryButton title="Changer de membre" onPress={() => setMember(null)} style={{ marginTop: SPACING.sm }} />
            )}
          </Card>
        ) : creatingNew ? (
          <Card>
            <Text style={styles.label}>Prénom</Text>
            <TextInput style={styles.input} value={newFirstName} onChangeText={setNewFirstName} />
            <Text style={[styles.label, { marginTop: SPACING.sm }]}>Nom</Text>
            <TextInput style={styles.input} value={newLastName} onChangeText={setNewLastName} />
            <Text style={[styles.label, { marginTop: SPACING.sm }]}>Téléphone</Text>
            <TextInput style={styles.input} value={newPhone} onChangeText={(text) => setNewPhone(formatPhoneInput(text))} keyboardType="phone-pad" />
            <Text style={[styles.label, { marginTop: SPACING.sm }]}>Sexe</Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable onPress={() => setNewGender("H")} style={[styles.genderChip, newGender === "H" && styles.genderChipSelected]}>
                <Text style={[styles.genderChipText, newGender === "H" && { color: "#fff" }]}>Homme (500 F)</Text>
              </Pressable>
              <Pressable onPress={() => setNewGender("F")} style={[styles.genderChip, newGender === "F" && styles.genderChipSelected]}>
                <Text style={[styles.genderChipText, newGender === "F" && { color: "#fff" }]}>Femme (250 F)</Text>
              </Pressable>
            </View>
            <SecondaryButton title="Annuler" onPress={() => setCreatingNew(false)} style={{ marginTop: SPACING.md }} />
          </Card>
        ) : (
          <Card>
            <TextInput
              style={styles.input}
              placeholder="Rechercher un membre existant..."
              value={search}
              onChangeText={setSearch}
            />
            {results.map((r) => (
              <Pressable
                key={r.id}
                style={styles.resultRow}
                onPress={async () => {
                  setMember(r);
                  setPaidSet(await paidMonthsForMember(r.id));
                  setSearch("");
                }}
              >
                <Text style={styles.resultText}>{r.last_name} {r.first_name}</Text>
              </Pressable>
            ))}
            <SecondaryButton title="+ Nouveau membre" onPress={() => setCreatingNew(true)} style={{ marginTop: SPACING.sm }} />
          </Card>
        )}

        <SectionTitle>Détails de la cotisation</SectionTitle>
        <Card>
          <Text style={styles.label}>Date de réception</Text>
          <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder="AAAA-MM-JJ" />

          <Text style={[styles.label, { marginTop: SPACING.sm }]}>Montant reçu du membre (F CFA)</Text>
          <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="number-pad" placeholder="Ex : 1500" />

          <Text style={[styles.label, { marginTop: SPACING.sm }]}>Comment le membre a payé</Text>
          <View style={styles.methodRow}>
            {PAYMENT_METHODS.map((m) => (
              <Pressable key={m} onPress={() => setMethod(m)} style={[styles.methodChip, method === m && styles.methodChipSelected]}>
                <Text style={[styles.methodChipText, method === m && { color: "#fff" }]}>{m}</Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <SectionTitle>Mois couverts</SectionTitle>
        <Card>
          <SecondaryButton title="Calculer automatiquement selon le montant" onPress={autoFillMonths} />
          <View style={{ marginTop: SPACING.md }}>
            <MonthGrid monthKeys={monthKeys} paidSet={new Set(monthsCovered)} onPressMonth={(key) => toggleMonth(key)} />
          </View>
          <Text style={styles.hint}>
            Touchez un mois pour le cocher/décocher manuellement. {monthsCovered.length} mois sélectionné(s) : {monthsCovered.map(monthKeyLabel).join(", ") || "aucun"}
          </Text>
        </Card>

        <PrimaryButton title="Enregistrer la cotisation" onPress={handleSave} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  memberName: { fontWeight: "800", fontSize: 16, color: COLORS.navy },
  memberMeta: { color: COLORS.textMuted, marginTop: 2 },
  label: { color: COLORS.text, fontWeight: "600", marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: "#fff",
  },
  resultRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  resultText: { color: COLORS.text, fontWeight: "600" },
  methodRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  methodChip: {
    borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.pill,
    paddingVertical: 8, paddingHorizontal: 14,
  },
  methodChipSelected: { backgroundColor: COLORS.orange, borderColor: COLORS.orange },
  methodChipText: { fontWeight: "700", color: COLORS.text, fontSize: 13 },
  genderChip: { flex: 1, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.sm, paddingVertical: 10, alignItems: "center" },
  genderChipSelected: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  genderChipText: { fontWeight: "700", fontSize: 13 },
  hint: { color: COLORS.textMuted, fontSize: 12, marginTop: SPACING.sm },
});
