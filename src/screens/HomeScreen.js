import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, StyleSheet, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { dashboardStats } from "../db/repository";
import { currentCampaignYear, campaignMonthKeys, campaignLabel } from "../utils/months";
import { getLastSyncDate } from "../utils/sync";
import { Card } from "../components/UI";
import { COLORS, SPACING, RADIUS } from "../theme";

export default function HomeScreen({ navigation }) {
  const [stats, setStats] = useState(null);
  const [lastSync, setLastSync] = useState(null);
  const campaignYear = currentCampaignYear();

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const keys = campaignMonthKeys(campaignYear);
        const s = await dashboardStats(keys);
        setStats(s);
        setLastSync(await getLastSyncDate());
      })();
    }, [campaignYear])
  );

  const menuItems = [
    { label: "Membres", desc: "Liste, fiches et cotisations", screen: "Members", color: COLORS.navy },
    { label: "Nouvelle cotisation", desc: "Enregistrer ce qu'un membre a payé", screen: "RecordCotisation", color: COLORS.orange },
    { label: "Versement au trésorier", desc: "Remettre l'argent collecté au trésorier", screen: "Versement", color: COLORS.green },
    { label: "Rapports", desc: "Exporter cotisations et versements", screen: "Reports", color: COLORS.green },
    { label: "Synchronisation", desc: "Échanger les données avec un collègue", screen: "Sync", color: COLORS.navy },
    { label: "Règlement intérieur", desc: "Consulter les règles de la caisse", screen: "Reglement", color: COLORS.gold },
    { label: "Paramètres", desc: "Code PIN, empreinte, profil", screen: "Settings", color: COLORS.textMuted },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
        <Text style={styles.header}>Caisse Sociale{"\n"}Gade Ndemba</Text>
        <Text style={styles.campaign}>Campagne {campaignLabel(campaignYear)}</Text>

        <View style={styles.statsRow}>
          <StatCard label="Membres actifs" value={stats ? stats.memberCount : "—"} color={COLORS.navy} />
          <StatCard label="À jour" value={stats ? stats.upToDate : "—"} color={COLORS.green} />
          <StatCard label="En retard" value={stats ? stats.late : "—"} color={COLORS.danger} />
        </View>

        <Card>
          <Text style={styles.totalLabel}>Total cotisé par les membres</Text>
          <Text style={styles.totalValue}>
            {stats ? stats.totalCotise.toLocaleString("fr-FR") : "—"} F CFA
          </Text>
          <View style={styles.splitRow}>
            <View>
              <Text style={styles.feesLabel}>Versé au trésorier</Text>
              <Text style={styles.splitValue}>{stats ? stats.totalVerse.toLocaleString("fr-FR") : "—"} F CFA</Text>
            </View>
            <View>
              <Text style={styles.feesLabel}>Reste en caisse (non versé)</Text>
              <Text style={[styles.splitValue, { color: COLORS.orange }]}>{stats ? stats.enCaisse.toLocaleString("fr-FR") : "—"} F CFA</Text>
            </View>
          </View>
        </Card>

        {menuItems.map((item) => (
          <Pressable key={item.screen} onPress={() => navigation.navigate(item.screen)}>
            <Card style={styles.menuCard}>
              <View style={[styles.menuDot, { backgroundColor: item.color }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.menuLabel}>{item.label}</Text>
                <Text style={styles.menuDesc}>{item.desc}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Card>
          </Pressable>
        ))}

        <Text style={styles.syncNote}>
          {lastSync
            ? `Dernière synchronisation : ${new Date(lastSync).toLocaleString("fr-FR")}`
            : "Aucune synchronisation effectuée pour l'instant"}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({ label, value, color }) {
  return (
    <View style={[styles.statCard, { borderColor: color }]}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { color: COLORS.navy, fontSize: 24, fontWeight: "800", marginTop: SPACING.sm },
  campaign: { color: COLORS.orange, fontWeight: "700", marginBottom: SPACING.md },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: SPACING.md },
  statCard: {
    flex: 1, backgroundColor: "#fff", borderRadius: RADIUS.md, borderWidth: 1.5,
    padding: SPACING.sm, alignItems: "center",
  },
  statValue: { fontSize: 22, fontWeight: "800" },
  statLabel: { fontSize: 11, color: COLORS.textMuted, marginTop: 2, textAlign: "center" },
  totalLabel: { color: COLORS.textMuted, fontSize: 13 },
  totalValue: { color: COLORS.navy, fontSize: 30, fontWeight: "800", marginTop: 2 },
  feesLabel: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  splitRow: { flexDirection: "row", justifyContent: "space-between", marginTop: SPACING.sm, paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.border },
  splitValue: { color: COLORS.navy, fontWeight: "800", fontSize: 15, marginTop: 2 },
  menuCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  menuDot: { width: 10, height: 10, borderRadius: 5 },
  menuLabel: { color: COLORS.text, fontWeight: "700", fontSize: 15 },
  menuDesc: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  chevron: { color: COLORS.textMuted, fontSize: 22 },
  syncNote: { textAlign: "center", color: COLORS.textMuted, fontSize: 12, marginTop: SPACING.md, marginBottom: SPACING.xl },
});
