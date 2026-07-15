import * as Sharing from "expo-sharing";
import * as Print from "expo-print";
import { listMembers, listAllCotisations, listVersements, paidMonthsForMember, monthlyAmountFor } from "../db/repository";
import { campaignMonthKeys, monthKeyShortLabel, campaignLabel } from "./months";

// Tous les rapports sont générés en PDF via expo-print (printToFileAsync), puis
// partagés avec expo-sharing. C'est la combinaison officiellement supportée par
// Expo pour partager un fichier généré par l'app — contrairement à l'écriture
// manuelle d'un fichier CSV, qui provoquait une erreur de partage sur certains
// téléphones Android ("Not allowed to read file under given URL").

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function htmlHeader(title, subtitle) {
  return `
    <div style="text-align:center; margin-bottom: 14px;">
      <h1 style="color:#1B3A6B; margin:0; font-size:20px;">Caisse Sociale du Village de Gade Ndemba</h1>
      <p style="color:#8A8F98; margin:4px 0 0; font-size:12px;">${escapeHtml(title)}</p>
      ${subtitle ? `<p style="color:#E8720C; margin:2px 0 0; font-size:12px; font-weight:bold;">${escapeHtml(subtitle)}</p>` : ""}
      <hr style="border:none; border-top:2px solid #E8720C; margin:10px 0;" />
    </div>
  `;
}

async function printAndShare(html, dialogTitle) {
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle });
  }
  return uri;
}

function filterSummary(filters, collectorGenderLabel) {
  const parts = [];
  if (filters.from || filters.to) {
    parts.push(`Période : ${filters.from || "début"} au ${filters.to || "aujourd'hui"}`);
  } else {
    parts.push("Période : toute la période");
  }
  parts.push(`Collecteur : ${filters.recordedBy || "tous"}`);
  parts.push(`Moyen : ${filters.paymentMethod || "tous"}`);
  if (collectorGenderLabel) parts.push(`Sexe : ${collectorGenderLabel}`);
  return parts.join("  ·  ");
}

// ---------- Rapport 1 : fiche de cotisation (tableau membre × mois) ----------

export async function exportFicheCotisationPDF(campaignStartYear) {
  const months = campaignMonthKeys(campaignStartYear);
  const members = await listMembers({});
  const byGender = { H: [], F: [] };
  for (const m of members) {
    if (!byGender[m.gender]) byGender[m.gender] = [];
    byGender[m.gender].push(m);
  }

  const totalCols = 4 + months.length + 1; // N°, Prénom, Nom, Téléphone + mois + Total

  let grandTotal = 0;
  let bodyRows = "";
  const genderLabels = { H: "Catégorie : Homme (500 F CFA / mois)", F: "Catégorie : Femme (250 F CFA / mois)" };

  for (const genderKey of ["H", "F"]) {
    const list = byGender[genderKey] || [];
    if (list.length === 0) continue;
    bodyRows += `<tr><td colspan="${totalCols}" style="background:#F2A65A; color:#1B3A6B; font-weight:bold; padding:5px 6px;">${genderLabels[genderKey]}</td></tr>`;
    let n = 1;
    for (const m of list) {
      const paid = await paidMonthsForMember(m.id);
      const amount = monthlyAmountFor(m);
      const total = months.filter((mk) => paid.has(mk)).length * amount;
      grandTotal += total;
      const checks = months.map((mk) => `<td style="text-align:center;">${paid.has(mk) ? "☑" : "☐"}</td>`).join("");
      bodyRows += `<tr>
        <td style="text-align:center;">${n++}</td>
        <td>${escapeHtml(m.first_name)}</td>
        <td>${escapeHtml(m.last_name)}</td>
        <td>${escapeHtml(m.phone)}</td>
        ${checks}
        <td style="text-align:right; font-weight:bold;">${total.toLocaleString("fr-FR")} F</td>
      </tr>`;
    }
  }

  const monthHeaders = months.map((mk) => `<th>${monthKeyShortLabel(mk)}</th>`).join("");

  const html = `
    <html><head><meta charset="utf-8" />
    <style>
      @page { size: A4 landscape; margin: 10mm; }
      body { font-family: Helvetica, Arial, sans-serif; color:#222; }
      table { width:100%; border-collapse: collapse; font-size: 9px; }
      th, td { border: 1px solid #ddd; padding: 3px 4px; }
      th { background:#1B3A6B; color:#fff; }
    </style></head>
    <body>
      ${htmlHeader("Fiche de suivi des cotisations", `Campagne ${campaignLabel(campaignStartYear)}`)}
      <table>
        <thead><tr>
          <th>N°</th><th>Prénom</th><th>Nom</th><th>Téléphone</th>
          ${monthHeaders}
          <th>Total (F CFA)</th>
        </tr></thead>
        <tbody>
          ${bodyRows}
          <tr>
            <td colspan="${totalCols - 1}" style="text-align:right; font-weight:bold; background:#FFF8F1;">TOTAL GÉNÉRAL COLLECTÉ</td>
            <td style="text-align:right; font-weight:bold; background:#FFF8F1;">${grandTotal.toLocaleString("fr-FR")} F</td>
          </tr>
        </tbody>
      </table>
    </body></html>
  `;

  return printAndShare(html, "Exporter la fiche de cotisation");
}

// ---------- Rapport 2 : journal des cotisations (membre → collecteur) ----------

// filters : { from, to, recordedBy, paymentMethod, gender } — tous facultatifs
export async function exportCotisationsPDF(filters = {}) {
  const cotisations = await listAllCotisations(filters);
  const genderLabel = filters.gender === "H" ? "Homme" : filters.gender === "F" ? "Femme" : null;

  let total = 0;
  let rows = "";
  for (const c of cotisations) {
    let months = [];
    try { months = JSON.parse(c.months_covered || "[]"); } catch (e) {}
    total += c.amount || 0;
    rows += `<tr>
      <td>${escapeHtml(c.payment_date)}</td>
      <td>${escapeHtml(c.last_name)} ${escapeHtml(c.first_name)}</td>
      <td style="text-align:center;">${escapeHtml(c.gender)}</td>
      <td style="text-align:right;">${(c.amount || 0).toLocaleString("fr-FR")} F</td>
      <td>${escapeHtml(c.payment_method)}</td>
      <td>${escapeHtml(c.recorded_by)}</td>
      <td>${escapeHtml(months.join(", "))}</td>
      <td>${escapeHtml(c.note)}</td>
    </tr>`;
  }
  if (cotisations.length === 0) {
    rows = `<tr><td colspan="8" style="text-align:center; color:#8A8F98; padding:12px;">Aucune cotisation pour ces filtres</td></tr>`;
  }

  const html = `
    <html><head><meta charset="utf-8" />
    <style>
      @page { size: A4 landscape; margin: 10mm; }
      body { font-family: Helvetica, Arial, sans-serif; color:#222; }
      table { width:100%; border-collapse: collapse; font-size: 10px; }
      th, td { border: 1px solid #ddd; padding: 4px 6px; }
      th { background:#1B3A6B; color:#fff; }
    </style></head>
    <body>
      ${htmlHeader("Journal des cotisations — ce que les membres ont payé", filterSummary(filters, genderLabel))}
      <table>
        <thead><tr>
          <th>Date</th><th>Membre</th><th>Sexe</th><th>Montant</th>
          <th>Moyen utilisé</th><th>Enregistré par</th><th>Mois couverts</th><th>Note</th>
        </tr></thead>
        <tbody>
          ${rows}
          <tr>
            <td colspan="3" style="text-align:right; font-weight:bold; background:#FFF8F1;">TOTAL (${cotisations.length} cotisation(s))</td>
            <td style="text-align:right; font-weight:bold; background:#FFF8F1;">${total.toLocaleString("fr-FR")} F</td>
            <td colspan="4" style="background:#FFF8F1;"></td>
          </tr>
        </tbody>
      </table>
    </body></html>
  `;

  return printAndShare(html, "Exporter le journal des cotisations");
}

// ---------- Rapport 3 : journal des versements au trésorier ----------

// filters : { from, to, recordedBy, paymentMethod } — tous facultatifs
export async function exportVersementsTresorierPDF(filters = {}) {
  const versements = await listVersements(filters);

  let totalAmount = 0, totalFees = 0, totalNet = 0;
  let rows = "";
  for (const v of versements) {
    totalAmount += v.amount || 0;
    totalFees += v.transfer_fee || 0;
    totalNet += v.amount_net || 0;
    rows += `<tr>
      <td>${escapeHtml(v.versement_date)}</td>
      <td style="text-align:right;">${(v.amount || 0).toLocaleString("fr-FR")} F</td>
      <td style="text-align:right;">${(v.transfer_fee || 0).toLocaleString("fr-FR")} F</td>
      <td style="text-align:right;">${(v.amount_net || 0).toLocaleString("fr-FR")} F</td>
      <td>${escapeHtml(v.payment_method)}</td>
      <td>${escapeHtml(v.recorded_by)}</td>
      <td>${escapeHtml(v.note)}</td>
    </tr>`;
  }
  if (versements.length === 0) {
    rows = `<tr><td colspan="7" style="text-align:center; color:#8A8F98; padding:12px;">Aucun versement pour ces filtres</td></tr>`;
  }

  const html = `
    <html><head><meta charset="utf-8" />
    <style>
      @page { size: A4 landscape; margin: 10mm; }
      body { font-family: Helvetica, Arial, sans-serif; color:#222; }
      table { width:100%; border-collapse: collapse; font-size: 10px; }
      th, td { border: 1px solid #ddd; padding: 4px 6px; }
      th { background:#1B3A6B; color:#fff; }
    </style></head>
    <body>
      ${htmlHeader("Journal des versements au trésorier", filterSummary(filters))}
      <table>
        <thead><tr>
          <th>Date</th><th>Montant versé</th><th>Frais</th><th>Montant net</th>
          <th>Moyen</th><th>Enregistré par</th><th>Note</th>
        </tr></thead>
        <tbody>
          ${rows}
          <tr>
            <td style="text-align:right; font-weight:bold; background:#FFF8F1;">TOTAL (${versements.length})</td>
            <td style="text-align:right; font-weight:bold; background:#FFF8F1;">${totalAmount.toLocaleString("fr-FR")} F</td>
            <td style="text-align:right; font-weight:bold; background:#FFF8F1;">${totalFees.toLocaleString("fr-FR")} F</td>
            <td style="text-align:right; font-weight:bold; background:#FFF8F1;">${totalNet.toLocaleString("fr-FR")} F</td>
            <td colspan="3" style="background:#FFF8F1;"></td>
          </tr>
        </tbody>
      </table>
    </body></html>
  `;

  return printAndShare(html, "Exporter le journal des versements");
}

// ---------- Rapport 4 : résumé ----------

export async function exportResumePDF(campaignStartYear, stats) {
  const html = `
    <html>
      <head><meta charset="utf-8" /></head>
      <body style="font-family: Helvetica, Arial, sans-serif; color:#222; padding: 24px;">
        ${htmlHeader("Rapport de synthèse", `Campagne ${campaignLabel(campaignStartYear)}`)}
        <table style="width:100%; border-collapse: collapse; margin-top: 12px;">
          <tr><td style="padding:6px 0;"><b>Membres actifs</b></td><td>${stats.memberCount}</td></tr>
          <tr><td style="padding:6px 0;"><b>Membres à jour</b></td><td>${stats.upToDate}</td></tr>
          <tr><td style="padding:6px 0;"><b>Membres en retard</b></td><td>${stats.late}</td></tr>
          <tr><td style="padding:6px 0;"><b>Total cotisé par les membres</b></td><td>${stats.totalCotise.toLocaleString("fr-FR")} F CFA</td></tr>
          <tr><td style="padding:6px 0;"><b>Total versé au trésorier</b></td><td>${stats.totalVerse.toLocaleString("fr-FR")} F CFA</td></tr>
          <tr><td style="padding:6px 0;"><b>Reste en caisse (non versé)</b></td><td>${stats.enCaisse.toLocaleString("fr-FR")} F CFA</td></tr>
        </table>
        <p style="margin-top: 24px; color:#8A8F98; font-size: 12px;">Document généré automatiquement depuis l'application de gestion de la Caisse Sociale.</p>
      </body>
    </html>
  `;
  return printAndShare(html, "Exporter le résumé");
}
