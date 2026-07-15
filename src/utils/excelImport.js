import * as XLSX from "xlsx";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { createMember, createCotisation, listMembers, paidMonthsForMember } from "../db/repository";
import { getDeviceOwnerName } from "./auth";
import { formatPhoneInput } from "./phone";
import { MONTHLY_AMOUNT } from "./constants";
import { copyPickedFileToCache } from "./pickedFile";

// Reconnaissance des en-têtes de mois du type "JUIL. 2026", "FEV. 2027", etc.
const MONTH_PREFIXES = [
  ["JANV", 1], ["JAN", 1],
  ["FEV", 2],
  ["MARS", 3],
  ["AVR", 4],
  ["MAI", 5],
  ["JUIN", 6],
  ["JUIL", 7],
  ["AOUT", 8],
  ["SEPT", 9],
  ["OCT", 10],
  ["NOV", 11],
  ["DEC", 12],
];

function normalize(str) {
  return (str ?? "")
    .toString()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // enlève les accents
    .toUpperCase()
    .trim();
}

function parseMonthHeader(headerText) {
  if (typeof headerText !== "string") return null;
  const norm = normalize(headerText).replace(/\./g, "");
  const match = norm.match(/^([A-Z]+)\s*(\d{4})$/);
  if (!match) return null;
  const [, name, yearStr] = match;
  const found = MONTH_PREFIXES.find(([prefix]) => name.startsWith(prefix));
  if (!found) return null;
  return `${yearStr}-${String(found[1]).padStart(2, "0")}`;
}

function isChecked(cellValue) {
  if (cellValue == null) return false;
  const s = cellValue.toString().trim().toLowerCase();
  return s === "☑" || s === "x" || s === "1" || s === "true" || s === "✓" || s === "vrai";
}

// Ouvre le sélecteur de fichier et importe le classeur Excel choisi.
// Renvoie un résumé : { membersCreated, membersMatched, cotisationsCreated, rowsSkipped }
// ou null si l'utilisateur a annulé.
export async function pickAndImportExcel() {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "*/*",
    ],
    copyToCacheDirectory: false,
  });
  if (result.canceled) return null;
  const file = result.assets[0];
  const localUri = await copyPickedFileToCache(file.uri, file.name || "fiche.xlsx");
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const workbook = XLSX.read(base64, { type: "base64" });
  return importFromWorkbook(workbook);
}

export async function importFromWorkbook(workbook) {
  const ownerName = await getDeviceOwnerName();
  const existingMembers = await listMembers({});
  const existingByName = new Map(
    existingMembers.map((m) => [normalize(m.first_name) + "|" + normalize(m.last_name), m])
  );

  let membersCreated = 0;
  let membersMatched = 0;
  let cotisationsCreated = 0;
  let rowsSkipped = 0;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: null });

    let currentGender = "H"; // par défaut si aucune ligne "Catégorie" n'est trouvée
    let headerRow = null; // { colPrenom, colNom, colTel, monthCols: [{col, key}] }

    for (let r = 0; r < grid.length; r++) {
      const row = grid[r] || [];

      // Ligne de catégorie : "Catégorie: homme" / "Catégorie: femme"
      const catCell = row.find((c) => typeof c === "string" && normalize(c).startsWith("CATEGORIE"));
      if (catCell) {
        const norm = normalize(catCell);
        if (norm.includes("FEMME")) currentGender = "F";
        else if (norm.includes("HOMME")) currentGender = "H";
        continue;
      }

      // Ligne d'en-tête du tableau (contient PRENOM, NOM et TELEPHONE)
      const normRow = row.map(normalize);
      const idxPrenom = normRow.findIndex((c) => c === "PRENOM");
      const idxNom = normRow.findIndex((c) => c === "NOM");
      const idxTel = normRow.findIndex((c) => c.startsWith("TELEPHONE"));
      if (idxPrenom !== -1 && idxNom !== -1 && idxTel !== -1) {
        const monthCols = [];
        for (let c = 0; c < row.length; c++) {
          const key = parseMonthHeader(row[c]);
          if (key) monthCols.push({ col: c, key });
        }
        headerRow = { colPrenom: idxPrenom, colNom: idxNom, colTel: idxTel, monthCols };
        continue;
      }

      if (!headerRow) continue; // le tableau n'a pas encore commencé

      const prenom = (row[headerRow.colPrenom] || "").toString().trim();
      const nom = (row[headerRow.colNom] || "").toString().trim();
      // Ignore les lignes vides du modèle et la ligne de total en bas de tableau
      // ("TOTAL GENERAL COLLECTE"), qui n'est pas un membre.
      if ((!prenom && !nom) || normalize(nom).includes("TOTAL") || normalize(prenom).includes("TOTAL")) {
        rowsSkipped++;
        continue;
      }

      const rawPhone = (row[headerRow.colTel] || "").toString().trim();
      const phone = rawPhone.startsWith("+") ? rawPhone : formatPhoneInput(rawPhone);

      const nameKey = normalize(prenom) + "|" + normalize(nom);
      let member = existingByName.get(nameKey);
      let memberId;
      if (member) {
        memberId = member.id;
        membersMatched++;
      } else {
        memberId = await createMember({ firstName: prenom, lastName: nom, phone, gender: currentGender });
        existingByName.set(nameKey, { id: memberId, first_name: prenom, last_name: nom });
        membersCreated++;
      }

      const checkedMonths = headerRow.monthCols
        .filter(({ col }) => isChecked(row[col]))
        .map(({ key }) => key);

      if (checkedMonths.length > 0) {
        // On ne cotise que les mois pas déjà couverts, pour ne rien dupliquer si le
        // même fichier est réimporté plus tard.
        const alreadyPaid = await paidMonthsForMember(memberId);
        const newMonths = checkedMonths.filter((k) => !alreadyPaid.has(k));
        if (newMonths.length > 0) {
          const rate = MONTHLY_AMOUNT[currentGender] || 0;
          await createCotisation({
            memberId,
            paymentDate: new Date().toISOString().slice(0, 10),
            amount: rate * newMonths.length,
            monthsCovered: newMonths,
            paymentMethod: "Autre",
            recordedBy: ownerName,
            note: "Importé depuis la fiche Excel",
          });
          cotisationsCreated++;
        }
      }
    }
  }

  return { membersCreated, membersMatched, cotisationsCreated, rowsSkipped };
}
