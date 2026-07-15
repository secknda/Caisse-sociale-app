import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { exportAndShare, pickAndImportFile, getLastSyncDate } from "../utils/sync";
import { pickAndImportExcel } from "../utils/excelImport";
import { Card, PrimaryButton, SecondaryButton, SectionTitle } from "../components/UI";
import { COLORS, SPACING } from "../theme";

export default function SyncScreen() {
  const [lastSync, setLastSync] = useState(null);
  const [busy, setBusy] = useState(false);
  const [excelBusy, setExcelBusy] = useState(false);

  useFocusEffect(useCallback(() => { (async () => setLastSync(await getLastSyncDate()))(); }, []));

  async function handleExport() {
    setBusy(true);
    try {
      await exportAndShare();
    } catch (e) {
      Alert.alert("Erreur", "Impossible de créer le fichier d'export : " + e.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleImport() {
    setBusy(true);
    try {
      const result = await pickAndImportFile();
      if (result) {
        setLastSync(new Date().toISOString());
        Alert.alert(
          "Synchronisation terminée",
          `Depuis ${result.fromWho || "un collègue"} :\n` +
          `${result.membersAdded} membre(s) ajouté(s), ${result.membersUpdated} mis à jour\n` +
          `${result.cotisationsAdded} cotisation(s) ajoutée(s), ${result.cotisationsUpdated} mise(s) à jour\n` +
          `${result.versementsAdded} versement(s) ajouté(s), ${result.versementsUpdated} mis à jour`
        );
      }
    } catch (e) {
      Alert.alert("Erreur", "Fichier invalide ou import impossible : " + e.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleImportExcel() {
    if (excelBusy) return;
    setExcelBusy(true);
    try {
      const result = await pickAndImportExcel();
      if (result) {
        Alert.alert(
          "Import de la fiche Excel terminé",
          `${result.membersCreated} membre(s) créé(s), ${result.membersMatched} déjà existant(s) retrouvé(s)\n` +
          `${result.cotisationsCreated} membre(s) avec des cotisations importées\n` +
          `${result.rowsSkipped} ligne(s) vide(s) ignorée(s)`
        );
      }
    } catch (e) {
      Alert.alert("Erreur", "Impossible d'importer ce fichier Excel : " + e.message);
    } finally {
      setExcelBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
        <SectionTitle>Importer la fiche Excel existante</SectionTitle>

        <Card>
          <Text style={styles.title}>Fiche de suivi des cotisations (.xlsx)</Text>
          <Text style={styles.desc}>
            Importe les membres déjà saisis dans votre fichier Excel (nom, prénom, téléphone) ainsi que les mois déjà
            cochés comme payés. Vous pouvez réimporter le même fichier plus tard sans créer de doublons : seuls les
            membres et les mois pas encore enregistrés dans l'application seront ajoutés.
          </Text>
          <SecondaryButton title="Choisir le fichier Excel" onPress={handleImportExcel} style={excelBusy && { opacity: 0.6 }} />
        </Card>

        <SectionTitle>Synchronisation avec votre collègue</SectionTitle>

        <Card>
          <Text style={styles.desc}>
            Comme il n'y a pas de serveur commun, la synchronisation se fait par échange de fichier :
            vous exportez vos données, vous l'envoyez par WhatsApp (ou Bluetooth) à votre collègue, et il fait
            l'inverse. Chaque import fusionne les données sans rien effacer : en cas de doublon, la version la plus
            récente est conservée automatiquement.
          </Text>
        </Card>

        <Card>
          <Text style={styles.title}>1. Exporter mes données</Text>
          <Text style={styles.desc}>Crée un fichier avec tous vos membres et versements, à envoyer à votre collègue.</Text>
          <PrimaryButton title="Exporter et partager" loading={busy} onPress={handleExport} />
        </Card>

        <Card>
          <Text style={styles.title}>2. Importer les données reçues</Text>
          <Text style={styles.desc}>Sélectionnez le fichier envoyé par votre collègue (reçu via WhatsApp, Bluetooth, etc.).</Text>
          <SecondaryButton title="Choisir un fichier à importer" onPress={handleImport} />
        </Card>

        <Text style={styles.lastSync}>
          {lastSync
            ? `Dernière synchronisation : ${new Date(lastSync).toLocaleString("fr-FR")}`
            : "Aucune synchronisation effectuée pour l'instant"}
        </Text>

        <Text style={styles.hint}>
          Conseil : synchronisez-vous régulièrement (par exemple chaque semaine) pour que vos deux téléphones
          restent à jour l'un par rapport à l'autre.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = {
  title: { fontWeight: "800", fontSize: 16, color: COLORS.navy, marginBottom: 4 },
  desc: { color: COLORS.textMuted, marginBottom: SPACING.md, lineHeight: 19 },
  lastSync: { textAlign: "center", color: COLORS.navy, fontWeight: "700", marginTop: SPACING.md },
  hint: { color: COLORS.textMuted, fontSize: 12, textAlign: "center", marginTop: SPACING.sm, marginBottom: SPACING.xl },
};
