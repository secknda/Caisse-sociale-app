import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, StyleSheet, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import {
  getMember, paidMonthsForMember, listCotisationsForMember, monthlyAmountFor,
} from "../db/repository";
import { currentCampaignYear, campaignMonthKeys, campaignLabel, monthKeyLabel } from "../utils/months";
import { GENDER_LABEL } from "../utils/constants";
import MonthGrid from "../components/MonthGrid";
import { Card, PrimaryButton, SecondaryButton, SectionTitle } from "../components/UI";
import { COLORS, SPACING } from "../theme";

export default function MemberDetailScreen({ route, navigation }) {
  const { memberId } = route.params;
  const [member, setMember] = useState(null);
  const [paidSet, setPaidSet] = useState(new Set());
  const [cotisations, setCotisations] = useState([]);
  const campaignYear = currentCampaignYear();
  const monthKeys = campaignMonthKeys(campaignYear);

  const load = useCallback(async () => {
    const m = await getMember(memberId);
    setMember(m);
    setPaidSet(await paidMonthsForMember(memberId));
    setCotisations(await listCotisationsForMember(memberId));
  }, [memberId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!member) return null;

  const amount = monthlyAmountFor(member);
  const paidCount = monthKeys.filter((k) => paidSet.has(k)).length;
  const total = paidCount * amount;

  function handleMonthPress(monthKey, isPaid) {
    if (isPaid) {
      const covering = cotisations.find((c) => {
        try { return JSON.parse(c.months_covered || "[]").includes(monthKey); } catch (e) { return false; }
      });
      Alert.alert(
        monthKeyLabel(monthKey),
        covering
          ? `Payé le ${covering.payment_date} — ${covering.amount} F CFA (${covering.payment_method})`
          : "Mois marqué payé."
      );
    } else {
      navigation.navigate("RecordCotisation", { memberId, presetMonth: monthKey });
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
        <Card>
          <Text style={styles.name}>{member.last_name} {member.first_name}</Text>
          <Text style={styles.meta}>{GENDER_LABEL[member.gender]} · {member.phone || "sans téléphone"}</Text>
          <Text style={styles.meta}>Cotisation : {amount} F CFA / mois</Text>
          <SecondaryButton title="Modifier la fiche" onPress={() => navigation.navigate("AddEditMember", { memberId })} style={{ marginTop: SPACING.md }} />
        </Card>

        <SectionTitle>Campagne {campaignLabel(campaignYear)}</SectionTitle>
        <Card>
          <MonthGrid monthKeys={monthKeys} paidSet={paidSet} onPressMonth={handleMonthPress} />
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{paidCount}/12 mois cochés</Text>
            <Text style={styles.totalValue}>{total.toLocaleString("fr-FR")} F CFA</Text>
          </View>
        </Card>

        <PrimaryButton
          title="Enregistrer une cotisation"
          onPress={() => navigation.navigate("RecordCotisation", { memberId })}
        />

        <SectionTitle>Historique des cotisations</SectionTitle>
        {cotisations.length === 0 && <Text style={styles.empty}>Aucune cotisation enregistrée.</Text>}
        {cotisations.map((c) => {
          let months = [];
          try { months = JSON.parse(c.months_covered || "[]"); } catch (e) {}
          return (
            <Card key={c.id}>
              <View style={styles.paymentRow}>
                <Text style={styles.paymentDate}>{c.payment_date}</Text>
                <Text style={styles.paymentMethod}>{c.payment_method}</Text>
              </View>
              <Text style={styles.paymentAmounts}>
                Montant : {c.amount} F CFA
              </Text>
              <Text style={styles.paymentMonths}>
                Mois couverts : {months.map(monthKeyLabel).join(", ") || "—"}
              </Text>
              {!!c.recorded_by && <Text style={styles.paymentBy}>Enregistré par {c.recorded_by}</Text>}
            </Card>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 20, fontWeight: "800", color: COLORS.navy },
  meta: { color: COLORS.textMuted, marginTop: 4 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", marginTop: SPACING.md, paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.border },
  totalLabel: { color: COLORS.textMuted, fontWeight: "600" },
  totalValue: { color: COLORS.navy, fontWeight: "800", fontSize: 16 },
  empty: { color: COLORS.textMuted, marginBottom: SPACING.md },
  paymentRow: { flexDirection: "row", justifyContent: "space-between" },
  paymentDate: { fontWeight: "700", color: COLORS.text },
  paymentMethod: { color: COLORS.orange, fontWeight: "700" },
  paymentAmounts: { color: COLORS.text, marginTop: 4 },
  paymentMonths: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  paymentBy: { color: COLORS.textMuted, fontSize: 11, marginTop: 4, fontStyle: "italic" },
});
