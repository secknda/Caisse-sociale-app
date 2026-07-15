import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { COLORS, RADIUS } from "../theme";
import { monthKeyShortLabel } from "../utils/months";

// Grille de 12 cases à cocher, dans le même esprit que la fiche Excel (☐ / ☑).
export default function MonthGrid({ monthKeys, paidSet, onPressMonth }) {
  return (
    <View style={styles.grid}>
      {monthKeys.map((key) => {
        const paid = paidSet.has(key);
        return (
          <Pressable
            key={key}
            onPress={() => onPressMonth && onPressMonth(key, paid)}
            style={[styles.cell, paid ? styles.cellPaid : styles.cellUnpaid]}
          >
            <Text style={[styles.check, paid && styles.checkPaid]}>{paid ? "☑" : "☐"}</Text>
            <Text style={[styles.monthLabel, paid && styles.monthLabelPaid]}>{monthKeyShortLabel(key)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  cell: {
    width: "22%", aspectRatio: 1, borderRadius: RADIUS.sm, alignItems: "center", justifyContent: "center",
    borderWidth: 1.5,
  },
  cellPaid: { backgroundColor: COLORS.greenLight, borderColor: COLORS.green },
  cellUnpaid: { backgroundColor: "#F5F5F5", borderColor: COLORS.border },
  check: { fontSize: 20, color: COLORS.textMuted },
  checkPaid: { color: COLORS.green },
  monthLabel: { fontSize: 10, color: COLORS.textMuted, marginTop: 2, fontWeight: "600" },
  monthLabelPaid: { color: COLORS.green },
});
