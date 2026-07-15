import React from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { REGLEMENT } from "../data/reglement";
import { COLORS, SPACING } from "../theme";

export default function ReglementScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
        <Text style={styles.header}>Règlement intérieur</Text>
        <Text style={styles.subheader}>Caisse Sociale du Village de Gade Ndemba</Text>

        {REGLEMENT.map((section) => (
          <View key={section.titre} style={{ marginTop: SPACING.lg }}>
            <Text style={styles.titre}>{section.titre}</Text>
            {section.articles.map(([title, body]) => (
              <View key={title} style={{ marginTop: SPACING.sm }}>
                <Text style={styles.articleTitle}>{title}</Text>
                <Text style={styles.articleBody}>{body}</Text>
              </View>
            ))}
          </View>
        ))}

        <View style={{ height: SPACING.xl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { fontSize: 22, fontWeight: "800", color: COLORS.navy },
  subheader: { color: COLORS.textMuted, marginTop: 2, marginBottom: SPACING.sm },
  titre: {
    color: COLORS.navy, fontWeight: "800", fontSize: 15, borderBottomWidth: 2,
    borderBottomColor: COLORS.orange, paddingBottom: 4,
  },
  articleTitle: { color: COLORS.orange, fontWeight: "700", fontSize: 13 },
  articleBody: { color: COLORS.text, fontSize: 13, marginTop: 2, lineHeight: 18 },
});
