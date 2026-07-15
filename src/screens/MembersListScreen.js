import React, { useCallback, useState } from "react";
import { View, Text, FlatList, TextInput, StyleSheet, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { listMembers, paidMonthsForMember, monthlyAmountFor } from "../db/repository";
import { currentCampaignYear, campaignMonthKeys } from "../utils/months";
import { GENDER_LABEL } from "../utils/constants";
import { COLORS, SPACING, RADIUS } from "../theme";

export default function MembersListScreen({ navigation }) {
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState("");
  const [statusByMember, setStatusByMember] = useState({});
  const campaignYear = currentCampaignYear();
  const monthKeys = campaignMonthKeys(campaignYear);

  const load = useCallback(async () => {
    const list = await listMembers({ search });
    setMembers(list);
    const statuses = {};
    for (const m of list) {
      const paid = await paidMonthsForMember(m.id);
      const paidCount = monthKeys.filter((k) => paid.has(k)).length;
      statuses[m.id] = { paidCount, total: monthKeys.length, amount: monthlyAmountFor(m) };
    }
    setStatusByMember(statuses);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <View style={{ padding: SPACING.md }}>
        <TextInput
          style={styles.search}
          placeholder="Rechercher un membre..."
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <FlatList
        data={members}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ paddingHorizontal: SPACING.md, paddingBottom: 120 }}
        renderItem={({ item }) => {
          const status = statusByMember[item.id];
          const upToDate = status && status.paidCount >= status.total;
          return (
            <Pressable onPress={() => navigation.navigate("MemberDetail", { memberId: item.id })}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.last_name} {item.first_name}</Text>
                  <Text style={styles.meta}>{GENDER_LABEL[item.gender]} · {item.phone || "sans téléphone"}</Text>
                </View>
                <View style={[styles.pill, { backgroundColor: upToDate ? COLORS.greenLight : "#FBE3D3" }]}>
                  <Text style={[styles.pillText, { color: upToDate ? COLORS.green : COLORS.danger }]}>
                    {status ? `${status.paidCount}/${status.total} mois` : "…"}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>Aucun membre pour l'instant.</Text>}
      />

      <Pressable style={styles.fab} onPress={() => navigation.navigate("AddEditMember")}>
        <Text style={styles.fabText}>+</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  search: {
    backgroundColor: "#fff", borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 14, paddingVertical: 10, fontSize: 15,
  },
  row: {
    flexDirection: "row", alignItems: "center", backgroundColor: "#fff", borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: COLORS.border, padding: SPACING.md, marginBottom: 10,
  },
  name: { fontWeight: "700", color: COLORS.text, fontSize: 15 },
  meta: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.pill },
  pillText: { fontWeight: "700", fontSize: 12 },
  empty: { textAlign: "center", color: COLORS.textMuted, marginTop: 40 },
  fab: {
    position: "absolute", right: 20, bottom: 24, width: 56, height: 56, borderRadius: 28,
    backgroundColor: COLORS.orange, alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 6, elevation: 4,
  },
  fabText: { color: "#fff", fontSize: 30, fontWeight: "700", marginTop: -2 },
});
