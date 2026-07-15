import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";
import { getDB, setMeta, getMeta } from "../db/database";
import { getDeviceOwnerName } from "./auth";
import { LAST_SYNC_KEY } from "./constants";
import { copyPickedFileToCache } from "./pickedFile";

const SYNC_VERSION = 2; // v2 : cotisations + versements séparés (au lieu de "payments")

// ---------- EXPORT ----------

export async function exportSnapshot() {
  const db = await getDB();
  const members = await db.getAllAsync("SELECT * FROM members");
  const cotisations = await db.getAllAsync("SELECT * FROM cotisations");
  const versements = await db.getAllAsync("SELECT * FROM versements");
  const owner = await getDeviceOwnerName();

  const snapshot = {
    syncVersion: SYNC_VERSION,
    exportedBy: owner || "Inconnu",
    exportedAt: new Date().toISOString(),
    members,
    cotisations,
    versements,
  };

  const fileName = `caisse_sync_${(owner || "collecteur").replace(/\s+/g, "_")}_${Date.now()}.json`;
  // On écrit dans le dossier "cache" plutôt que "documents" : c'est celui que
  // Expo Go expose de façon fiable au partage (Sharing.shareAsync), contrairement
  // à "documentDirectory" qui provoquait "Not allowed to read file under given URL".
  const fileUri = FileSystem.cacheDirectory + fileName;
  await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(snapshot), {
    encoding: FileSystem.EncodingType.UTF8,
  });
  return fileUri;
}

export async function exportAndShare() {
  const fileUri = await exportSnapshot();
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: "application/json",
      dialogTitle: "Partager le fichier de synchronisation",
    });
  }
  return fileUri;
}

// ---------- IMPORT ----------

export async function pickAndImportFile() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/json", "*/*"],
    copyToCacheDirectory: false,
  });
  if (result.canceled) return null;
  const file = result.assets[0];
  const localUri = await copyPickedFileToCache(file.uri, file.name || "sync.json");
  const content = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const snapshot = JSON.parse(content);
  return mergeSnapshot(snapshot);
}

// Fusionne un instantané reçu (fichier du collègue) dans la base locale.
// Règle : "dernière modification l'emporte" (comparaison de updated_at),
// aucune suppression définitive n'est appliquée en local sans confirmation implicite
// (un enregistrement supprimé côté distant devient deleted=1 seulement si sa version est plus récente).
async function mergeSnapshot(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.members)) {
    throw new Error("Fichier de synchronisation invalide.");
  }
  // Compatibilité : un ancien fichier (v1) n'a que "payments" ; on l'ignore proprement
  // plutôt que de planter, mais on ne peut fusionner que ce qu'on comprend.
  const cotisations = Array.isArray(snapshot.cotisations) ? snapshot.cotisations : [];
  const versements = Array.isArray(snapshot.versements) ? snapshot.versements : [];

  const db = await getDB();

  let membersAdded = 0, membersUpdated = 0;
  let cotisationsAdded = 0, cotisationsUpdated = 0;
  let versementsAdded = 0, versementsUpdated = 0;

  for (const remote of snapshot.members) {
    const local = await db.getFirstAsync("SELECT * FROM members WHERE id = ?", remote.id);
    if (!local) {
      await db.runAsync(
        `INSERT INTO members (id, first_name, last_name, phone, gender, join_date, active, note, updated_at, deleted)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        remote.id, remote.first_name, remote.last_name, remote.phone, remote.gender,
        remote.join_date, remote.active, remote.note, remote.updated_at, remote.deleted
      );
      membersAdded++;
    } else if (new Date(remote.updated_at) > new Date(local.updated_at)) {
      await db.runAsync(
        `UPDATE members SET first_name=?, last_name=?, phone=?, gender=?, join_date=?, active=?, note=?, updated_at=?, deleted=?
         WHERE id = ?`,
        remote.first_name, remote.last_name, remote.phone, remote.gender,
        remote.join_date, remote.active, remote.note, remote.updated_at, remote.deleted, remote.id
      );
      membersUpdated++;
    }
  }

  for (const remote of cotisations) {
    const local = await db.getFirstAsync("SELECT * FROM cotisations WHERE id = ?", remote.id);
    if (!local) {
      await db.runAsync(
        `INSERT INTO cotisations (id, member_id, payment_date, amount, months_covered, payment_method, recorded_by, note, updated_at, deleted)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        remote.id, remote.member_id, remote.payment_date, remote.amount,
        remote.months_covered, remote.payment_method, remote.recorded_by,
        remote.note, remote.updated_at, remote.deleted
      );
      cotisationsAdded++;
    } else if (new Date(remote.updated_at) > new Date(local.updated_at)) {
      await db.runAsync(
        `UPDATE cotisations SET payment_date=?, amount=?, months_covered=?,
          payment_method=?, recorded_by=?, note=?, updated_at=?, deleted=?
         WHERE id = ?`,
        remote.payment_date, remote.amount, remote.months_covered,
        remote.payment_method, remote.recorded_by, remote.note,
        remote.updated_at, remote.deleted, remote.id
      );
      cotisationsUpdated++;
    }
  }

  for (const remote of versements) {
    const local = await db.getFirstAsync("SELECT * FROM versements WHERE id = ?", remote.id);
    if (!local) {
      await db.runAsync(
        `INSERT INTO versements (id, versement_date, amount, transfer_fee, amount_net, payment_method, recorded_by, note, updated_at, deleted)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        remote.id, remote.versement_date, remote.amount, remote.transfer_fee,
        remote.amount_net, remote.payment_method, remote.recorded_by,
        remote.note, remote.updated_at, remote.deleted
      );
      versementsAdded++;
    } else if (new Date(remote.updated_at) > new Date(local.updated_at)) {
      await db.runAsync(
        `UPDATE versements SET versement_date=?, amount=?, transfer_fee=?, amount_net=?,
          payment_method=?, recorded_by=?, note=?, updated_at=?, deleted=?
         WHERE id = ?`,
        remote.versement_date, remote.amount, remote.transfer_fee, remote.amount_net,
        remote.payment_method, remote.recorded_by, remote.note,
        remote.updated_at, remote.deleted, remote.id
      );
      versementsUpdated++;
    }
  }

  await setMeta(LAST_SYNC_KEY, new Date().toISOString());

  return {
    membersAdded, membersUpdated,
    cotisationsAdded, cotisationsUpdated,
    versementsAdded, versementsUpdated,
    fromWho: snapshot.exportedBy, exportedAt: snapshot.exportedAt,
  };
}

export async function getLastSyncDate() {
  return getMeta(LAST_SYNC_KEY);
}
