import React, { useCallback, useState } from "react";
import { View, Text, TextInput, ScrollView, Pressable, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { exportFicheCotisationPDF, exportCotisationsPDF, exportVersementsTresorierPDF, exportResumePDF } from "../utils/reports";
import { dashboardStats, listCollectors } from "../db/repository";
import {
  currentCampaignYear, campaignMonthKeys, campaignLabel,
  dateRangeToday, dateRangeThisWeek, dateRangeThisMonth,
} from "../utils/months";
import { PAYMENT_METHODS } from "../utils/constants";
import { Card, PrimaryButton, SecondaryButton, SectionTitle } from "../components/UI";
import { COLORS, SPACING, RADIUS } from "../theme";

function useFilterState() {
  const [periodLabel, setPeriodLabel] = useState("Toute la période");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [recordedBy, setRecordedBy] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState(null);
  const [gender, setGender] = useState(null);

  function applyPreset(label, range) {
    setPeriodLabel(label);
    setFrom(range ? range.from : "");
    setTo(range ? range.to : "");
  }

  const filters = {
    from: from || undefined,
    to: to || undefined,
    recordedBy: recordedBy || undefined,
    paymentMethod: paymentMethod || undefined,
    gender: gender || undefined,
  };

  return {
    periodLabel, from, to, recordedBy, paymentMethod, gender,
    setFrom, setTo, setRecordedBy, setPaymentMethod, setGender, setPeriodLabel,
    applyPreset, filters,
  };
}

export default function ReportsScreen() {
  const [loading, setLoading] = useState(null);
  const [stats, setStats] = useState(null);
  const [collectors, setCollectors] = useState([]);
  const campaignYear = currentCampaignYear();

  const cotisationFilters = useFilterState();
  const versementFilters = useFilterState();

  useFocusEffect(
    useCallback(() => {
      (async () => {
        setStats(await dashboardStats(campaignMonthKeys(campaignYear)));
        setCollectors(await listCollectors());
      })();
    }, [campaignYear])
  );

  async function run(key, fn) {
    setLoading(key);
    try {
      await fn();
    } catch (e) {
      Alert.alert("Erreur", "Impossible de générer ce rapport : " + e.message);
    } finally {
      setLoading(null);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
        <SectionTitle>Rapports — Campagne {campaignLabel(campaignYear)}</SectionTitle>

        <Card>
          <Text style={styles.title}>Fiche de cotisation</Text>
          <Text style={styles.desc}>Tableau membre × mois, identique à la fiche Excel, avec le total par membre — au format PDF.</Text>
          <PrimaryButton
            title="Exporter en PDF"
            loading={loading === "fiche"}
            onPress={() => run("fiche", () => exportFicheCotisationPDF(campaignYear))}
          />
        </Card>

        <SectionTitle>Journal des cotisations — ce que les membres ont payé</SectionTitle>
        <Card>
          <FilterFields state={cotisationFilters} collectors={collectors} showGender />
          <Text style={styles.desc}>
            Chaque cotisation filtrée (membre, montant, mois couverts), avec la somme totale en bas — au format PDF.
          </Text>
          <PrimaryButton
            title="Exporter en PDF"
            loading={loading === "cotisations"}
            onPress={() => run("cotisations", () => exportCotisationsPDF(cotisationFilters.filters))}
          />
        </Card>

        <SectionTitle>Journal des versements au trésorier</SectionTitle>
        <Card>
          <FilterFields state={versementFilters} collectors={collectors} showGender={false} />
          <Text style={styles.desc}>
            Chaque remise d'argent au trésorier (montant, frais, moyen), avec la somme totale en bas — au format PDF.
          </Text>
          <PrimaryButton
            title="Exporter en PDF"
            loading={loading === "versements"}
            onPress={() => run("versements", () => exportVersementsTresorierPDF(versementFilters.filters))}
          />
        </Card>

        <SectionTitle>Résumé de la caisse</SectionTitle>
        <Card>
          <Text style={styles.desc}>Totaux (cotisé / versé / reste en caisse), membres à jour ou en retard — au format PDF, prêt à partager.</Text>
          <PrimaryButton
            title="Exporter en PDF"
            loading={loading === "resume"}
            onPress={() => run("resume", () => exportResumePDF(campaignYear, stats || { memberCount: 0, upToDate: 0, late: 0, totalCotise: 0, totalVerse: 0, enCaisse: 0 }))}
          />
        </Card>

        <Text style={styles.hint}>
          Les fichiers exportés s'ouvrent avec le menu de partage de votre téléphone : vous pouvez les envoyer par
          WhatsApp, les enregistrer, ou les imprimer. Envoyez le même fichier à votre collègue pour être certains
          d'avoir la même situation, sans ambiguïté.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function FilterFields({ state, collectors, showGender }) {
  return (
    <>
      <Text style={styles.label}>Période</Text>
      <View style={styles.chipRow}>
        <Chip label="Aujourd'hui" selected={state.periodLabel === "Aujourd'hui"} onPress={() => state.applyPreset("Aujourd'hui", dateRangeToday())} />
        <Chip label="Cette semaine" selected={state.periodLabel === "Cette semaine"} onPress={() => state.applyPreset("Cette semaine", dateRangeThisWeek())} />
        <Chip label="Ce mois" selected={state.periodLabel === "Ce mois"} onPress={() => state.applyPreset("Ce mois", dateRangeThisMonth())} />
        <Chip label="Toute la période" selected={state.periodLabel === "Toute la période"} onPress={() => state.applyPreset("Toute la période", null)} />
      </View>

      <View style={styles.dateRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Du</Text>
          <TextInput
            style={styles.input}
            value={state.from}
            onChangeText={(t) => { state.setFrom(t); state.setPeriodLabel("Personnalisé"); }}
            placeholder="AAAA-MM-JJ"
          />
        </View>
        <View style={{ flex: 1, marginLeft: SPACING.sm }}>
          <Text style={styles.label}>Au</Text>
          <TextInput
            style={styles.input}
            value={state.to}
            onChangeText={(t) => { state.setTo(t); state.setPeriodLabel("Personnalisé"); }}
            placeholder="AAAA-MM-JJ"
          />
        </View>
      </View>

      {collectors.length > 0 && (
        <>
          <Text style={[styles.label, { marginTop: SPACING.md }]}>Collecteur</Text>
          <View style={styles.chipRow}>
            <Chip label="Tous" selected={!state.recordedBy} onPress={() => state.setRecordedBy(null)} />
            {collectors.map((c) => (
              <Chip key={c} label={c} selected={state.recordedBy === c} onPress={() => state.setRecordedBy(c)} />
            ))}
          </View>
        </>
      )}

      <Text style={[styles.label, { marginTop: SPACING.md }]}>Moyen</Text>
      <View style={styles.chipRow}>
        <Chip label="Tous" selected={!state.paymentMethod} onPress={() => state.setPaymentMethod(null)} />
        {PAYMENT_METHODS.map((m) => (
          <Chip key={m} label={m} selected={state.paymentMethod === m} onPress={() => state.setPaymentMethod(m)} />
        ))}
      </View>

      {showGender && (
        <>
          <Text style={[styles.label, { marginTop: SPACING.md }]}>Sexe</Text>
          <View style={styles.chipRow}>
            <Chip label="Tous" selected={!state.gender} onPress={() => state.setGender(null)} />
            <Chip label="Homme" selected={state.gender === "H"} onPress={() => state.setGender("H")} />
            <Chip label="Femme" selected={state.gender === "F"} onPress={() => state.setGender("F")} />
          </View>
        </>
      )}
    </>
  );
}

function Chip({ label, selected, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}>
      <Text style={[styles.chipText, selected && { color: "#fff" }]}>{label}</Text>
    </Pressable>
  );
}

const styles = {
  title: { fontWeight: "800", fontSize: 16, color: COLORS.navy, marginBottom: 4 },
  desc: { color: COLORS.textMuted, marginBottom: SPACING.md },
  hint: { color: COLORS.textMuted, fontSize: 12, textAlign: "center", marginTop: SPACING.md, marginBottom: SPACING.xl },
  label: { color: COLORS.text, fontWeight: "600", marginBottom: 6 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: SPACING.sm },
  chip: {
    borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.pill,
    paddingVertical: 6, paddingHorizontal: 12,
  },
  chipSelected: { backgroundColor: COLORS.orange, borderColor: COLORS.orange },
  chipText: { fontWeight: "700", color: COLORS.text, fontSize: 12 },
  dateRow: { flexDirection: "row", marginBottom: SPACING.sm },
  input: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm,
    paddingHorizontal: 12, paddingVertical: 8, fontSize: 14, backgroundColor: "#fff",
  },
};
