import React, { useCallback, useMemo, useState } from "react";
import { View, Text, TextInput, StyleSheet, ScrollView, Pressable, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { createVersement, listVersements } from "../db/repository";
import { getDeviceOwnerName } from "../utils/auth";
import { PAYMENT_METHODS } from "../utils/constants";
import { Card, PrimaryButton, SectionTitle } from "../components/UI";
import { COLORS, SPACING, RADIUS } from "../theme";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default function VersementScreen({ navigation }) {
  const [date, setDate] = useState(todayStr());
  const [amount, setAmount] = useState("");
  const [transferFee, setTransferFee] = useState("");
  const [method, setMethod] = useState("Espèces");
  const [note, setNote] = useState("");
  const [recent, setRecent] = useState([]);

  const netAmount = useMemo(() => {
    const a = parseInt(amount, 10) || 0;
    const f = parseInt(transferFee, 10) || 0;
    return Math.max(0, a - f);
  }, [amount, transferFee]);

  const load = useCallback(async () => {
    const all = await listVersements({});
    setRecent(all.slice(0, 10));
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function handleSave() {
    if (!amount || parseInt(amount, 10) <= 0) {
      Alert.alert("Montant requis", "Indiquez le montant total remis au trésorier.");
      return;
    }
    const recordedBy = await getDeviceOwnerName();
    await createVersement({
      versementDate: date,
      amount: parseInt(amount, 10) || 0,
      transferFee: parseInt(transferFee, 10) || 0,
      paymentMethod: method,
      recordedBy,
      note,
    });
    setAmount("");
    setTransferFee("");
    setNote("");
    Alert.alert("Versement enregistré", "Le versement au trésorier a bien été enregistré.");
    load();
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
        <SectionTitle>Versement au trésorier</SectionTitle>
        <Card>
          <Text style={styles.desc}>
            Ceci enregistre la remise de l'argent collecté au trésorier — un montant global, indépendant des
            cotisations individuelles des membres. C'est ici que les frais de transfert s'appliquent.
          </Text>

          <Text style={[styles.label, { marginTop: SPACING.sm }]}>Date du versement</Text>
          <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder="AAAA-MM-JJ" />

          <Text style={[styles.label, { marginTop: SPACING.sm }]}>Montant total versé (F CFA)</Text>
          <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="number-pad" placeholder="Ex : 15000" />

          <Text style={[styles.label, { marginTop: SPACING.sm }]}>Frais de transfert (F CFA)</Text>
          <TextInput style={styles.input} value={transferFee} onChangeText={setTransferFee} keyboardType="number-pad" placeholder="Ex : 100" />

          <Text style={styles.netText}>Montant net reçu par le trésorier : {netAmount.toLocaleString("fr-FR")} F CFA</Text>

          <Text style={[styles.label, { marginTop: SPACING.sm }]}>Moyen utilisé</Text>
          <View style={styles.methodRow}>
            {PAYMENT_METHODS.map((m) => (
              <Pressable key={m} onPress={() => setMethod(m)} style={[styles.methodChip, method === m && styles.methodChipSelected]}>
                <Text style={[styles.methodChipText, method === m && { color: "#fff" }]}>{m}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.label, { marginTop: SPACING.sm }]}>Note (optionnel)</Text>
          <TextInput style={styles.input} value={note} onChangeText={setNote} placeholder="Ex : remis en main propre au trésorier" />

          <PrimaryButton title="Enregistrer le versement" onPress={handleSave} style={{ marginTop: SPACING.md }} />
        </Card>

        <SectionTitle>Derniers versements</SectionTitle>
        {recent.length === 0 && <Text style={styles.empty}>Aucun versement enregistré pour l'instant.</Text>}
        {recent.map((v) => (
          <Card key={v.id}>
            <View style={styles.row}>
              <Text style={styles.rowDate}>{v.versement_date}</Text>
              <Text style={styles.rowMethod}>{v.payment_method}</Text>
            </View>
            <Text style={styles.rowAmounts}>
              Versé : {v.amount.toLocaleString("fr-FR")} F · Frais : {v.transfer_fee.toLocaleString("fr-FR")} F · Net : {v.amount_net.toLocaleString("fr-FR")} F
            </Text>
            {!!v.recorded_by && <Text style={styles.rowBy}>Enregistré par {v.recorded_by}</Text>}
            {!!v.note && <Text style={styles.rowNote}>{v.note}</Text>}
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  desc: { color: COLORS.textMuted, lineHeight: 19 },
  label: { color: COLORS.text, fontWeight: "600", marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: "#fff",
  },
  netText: { marginTop: SPACING.sm, color: COLORS.green, fontWeight: "700" },
  methodRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  methodChip: {
    borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.pill,
    paddingVertical: 8, paddingHorizontal: 14,
  },
  methodChipSelected: { backgroundColor: COLORS.orange, borderColor: COLORS.orange },
  methodChipText: { fontWeight: "700", color: COLORS.text, fontSize: 13 },
  empty: { color: COLORS.textMuted, marginBottom: SPACING.md },
  row: { flexDirection: "row", justifyContent: "space-between" },
  rowDate: { fontWeight: "700", color: COLORS.text },
  rowMethod: { color: COLORS.orange, fontWeight: "700" },
  rowAmounts: { color: COLORS.text, marginTop: 4 },
  rowBy: { color: COLORS.textMuted, fontSize: 11, marginTop: 4, fontStyle: "italic" },
  rowNote: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
});
