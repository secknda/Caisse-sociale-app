import { getDB } from "./database";
import { generateId } from "../utils/uuid";
import { MONTHLY_AMOUNT } from "../utils/constants";

function nowISO() {
  return new Date().toISOString();
}

// ---------- MEMBRES ----------

export async function listMembers({ activeOnly = false, search = "" } = {}) {
  const db = await getDB();
  let sql = "SELECT * FROM members WHERE deleted = 0";
  const params = [];
  if (activeOnly) sql += " AND active = 1";
  if (search) {
    sql += " AND (first_name LIKE ? OR last_name LIKE ? OR phone LIKE ?)";
    const s = `%${search}%`;
    params.push(s, s, s);
  }
  sql += " ORDER BY last_name COLLATE NOCASE, first_name COLLATE NOCASE";
  return db.getAllAsync(sql, ...params);
}

export async function getMember(id) {
  const db = await getDB();
  return db.getFirstAsync("SELECT * FROM members WHERE id = ?", id);
}

export async function createMember({ firstName, lastName, phone, gender, joinDate, note }) {
  const db = await getDB();
  const id = generateId();
  await db.runAsync(
    `INSERT INTO members (id, first_name, last_name, phone, gender, join_date, active, note, updated_at, deleted)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, 0)`,
    id,
    firstName.trim(),
    lastName.trim(),
    phone || "",
    gender,
    joinDate || nowISO().slice(0, 10),
    note || "",
    nowISO()
  );
  return id;
}

export async function updateMember(id, fields) {
  const db = await getDB();
  const current = await getMember(id);
  if (!current) throw new Error("Membre introuvable");
  const merged = { ...current, ...fields, updated_at: nowISO() };
  await db.runAsync(
    `UPDATE members SET first_name=?, last_name=?, phone=?, gender=?, join_date=?, active=?, note=?, updated_at=?
     WHERE id = ?`,
    merged.first_name,
    merged.last_name,
    merged.phone,
    merged.gender,
    merged.join_date,
    merged.active ? 1 : 0,
    merged.note,
    merged.updated_at,
    id
  );
}

export async function deleteMember(id) {
  const db = await getDB();
  await db.runAsync("UPDATE members SET deleted = 1, updated_at = ? WHERE id = ?", nowISO(), id);
}

export function monthlyAmountFor(member) {
  return MONTHLY_AMOUNT[member.gender] || 0;
}

// ---------- COTISATIONS (un membre paie le collecteur) ----------
// Pas de frais ici : un membre verse un montant au collecteur (espèces, Wave,
// Orange Money...) qui couvre un ou plusieurs mois de campagne.

export async function listCotisationsForMember(memberId) {
  const db = await getDB();
  return db.getAllAsync(
    "SELECT * FROM cotisations WHERE member_id = ? AND deleted = 0 ORDER BY payment_date DESC",
    memberId
  );
}

export async function listAllCotisations({ from, to, recordedBy, paymentMethod, gender } = {}) {
  const db = await getDB();
  let sql = `SELECT c.*, m.first_name, m.last_name, m.gender
             FROM cotisations c JOIN members m ON m.id = c.member_id
             WHERE c.deleted = 0`;
  const params = [];
  if (from) { sql += " AND c.payment_date >= ?"; params.push(from); }
  if (to) { sql += " AND c.payment_date <= ?"; params.push(to); }
  if (recordedBy) { sql += " AND c.recorded_by = ?"; params.push(recordedBy); }
  if (paymentMethod) { sql += " AND c.payment_method = ?"; params.push(paymentMethod); }
  if (gender) { sql += " AND m.gender = ?"; params.push(gender); }
  sql += " ORDER BY c.payment_date DESC";
  return db.getAllAsync(sql, ...params);
}

export async function createCotisation({
  memberId, paymentDate, amount, monthsCovered, paymentMethod, recordedBy, note,
}) {
  const db = await getDB();
  const id = generateId();
  await db.runAsync(
    `INSERT INTO cotisations (id, member_id, payment_date, amount, months_covered, payment_method, recorded_by, note, updated_at, deleted)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    id,
    memberId,
    paymentDate,
    amount || 0,
    JSON.stringify(monthsCovered || []),
    paymentMethod || "Espèces",
    recordedBy || "",
    note || "",
    nowISO()
  );
  return id;
}

export async function updateCotisation(id, fields) {
  const db = await getDB();
  const current = await db.getFirstAsync("SELECT * FROM cotisations WHERE id = ?", id);
  if (!current) throw new Error("Cotisation introuvable");
  const merged = { ...current, ...fields, updated_at: nowISO() };
  await db.runAsync(
    `UPDATE cotisations SET payment_date=?, amount=?, months_covered=?, payment_method=?, note=?, updated_at=?
     WHERE id = ?`,
    merged.payment_date,
    merged.amount,
    typeof merged.months_covered === "string" ? merged.months_covered : JSON.stringify(merged.months_covered || []),
    merged.payment_method,
    merged.note,
    merged.updated_at,
    id
  );
}

export async function deleteCotisation(id) {
  const db = await getDB();
  await db.runAsync("UPDATE cotisations SET deleted = 1, updated_at = ? WHERE id = ?", nowISO(), id);
}

// Renvoie l'ensemble des mois (clés "YYYY-MM") déjà couverts par des cotisations actives d'un membre
export async function paidMonthsForMember(memberId) {
  const cotisations = await listCotisationsForMember(memberId);
  const set = new Set();
  for (const c of cotisations) {
    try {
      const months = JSON.parse(c.months_covered || "[]");
      months.forEach((m) => set.add(m));
    } catch (e) {
      // ignore une entrée corrompue plutôt que de faire planter l'app
    }
  }
  return set;
}

// ---------- VERSEMENTS (le collecteur remet l'argent au trésorier) ----------
// Montant global, indépendant des membres. C'est ici que les frais de transfert
// (Wave, Orange Money...) s'appliquent, et le moyen utilisé pour la remise.

export async function listVersements({ from, to, recordedBy, paymentMethod } = {}) {
  const db = await getDB();
  let sql = "SELECT * FROM versements WHERE deleted = 0";
  const params = [];
  if (from) { sql += " AND versement_date >= ?"; params.push(from); }
  if (to) { sql += " AND versement_date <= ?"; params.push(to); }
  if (recordedBy) { sql += " AND recorded_by = ?"; params.push(recordedBy); }
  if (paymentMethod) { sql += " AND payment_method = ?"; params.push(paymentMethod); }
  sql += " ORDER BY versement_date DESC";
  return db.getAllAsync(sql, ...params);
}

export async function createVersement({
  versementDate, amount, transferFee, paymentMethod, recordedBy, note,
}) {
  const db = await getDB();
  const id = generateId();
  const amountNet = Math.max(0, (amount || 0) - (transferFee || 0));
  await db.runAsync(
    `INSERT INTO versements (id, versement_date, amount, transfer_fee, amount_net, payment_method, recorded_by, note, updated_at, deleted)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    id,
    versementDate,
    amount || 0,
    transferFee || 0,
    amountNet,
    paymentMethod || "Espèces",
    recordedBy || "",
    note || "",
    nowISO()
  );
  return id;
}

export async function updateVersement(id, fields) {
  const db = await getDB();
  const current = await db.getFirstAsync("SELECT * FROM versements WHERE id = ?", id);
  if (!current) throw new Error("Versement introuvable");
  const merged = { ...current, ...fields };
  const amountNet = Math.max(0, (merged.amount || 0) - (merged.transfer_fee || 0));
  await db.runAsync(
    `UPDATE versements SET versement_date=?, amount=?, transfer_fee=?, amount_net=?, payment_method=?, note=?, updated_at=?
     WHERE id = ?`,
    merged.versement_date,
    merged.amount,
    merged.transfer_fee,
    amountNet,
    merged.payment_method,
    merged.note,
    nowISO(),
    id
  );
}

export async function deleteVersement(id) {
  const db = await getDB();
  await db.runAsync("UPDATE versements SET deleted = 1, updated_at = ? WHERE id = ?", nowISO(), id);
}

// Collecteurs distincts ayant enregistré une cotisation ou un versement (pour les filtres de rapport)
export async function listCollectors() {
  const db = await getDB();
  const rows = await db.getAllAsync(
    `SELECT recorded_by FROM cotisations WHERE deleted = 0 AND recorded_by IS NOT NULL AND recorded_by != ''
     UNION
     SELECT recorded_by FROM versements WHERE deleted = 0 AND recorded_by IS NOT NULL AND recorded_by != ''
     ORDER BY recorded_by COLLATE NOCASE`
  );
  return rows.map((r) => r.recorded_by);
}

// ---------- STATISTIQUES ----------

export async function dashboardStats(campaignKeys) {
  const db = await getDB();
  const members = await listMembers({ activeOnly: true });
  const cotisations = await db.getAllAsync("SELECT * FROM cotisations WHERE deleted = 0");
  const versements = await db.getAllAsync("SELECT * FROM versements WHERE deleted = 0");

  const monthsSet = new Set(campaignKeys);
  let totalCotise = 0;
  const paidCountByMember = {};

  for (const c of cotisations) {
    totalCotise += c.amount;
    let months = [];
    try { months = JSON.parse(c.months_covered || "[]"); } catch (e) {}
    const inCampaign = months.filter((m) => monthsSet.has(m));
    paidCountByMember[c.member_id] = (paidCountByMember[c.member_id] || 0) + inCampaign.length;
  }

  let totalVerse = 0;
  for (const v of versements) {
    totalVerse += v.amount_net;
  }

  // Nombre de mois de la campagne déjà entamés à la date du jour (entre 1 et 12)
  const todayKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
  let elapsedMonths = campaignKeys.indexOf(todayKey);
  elapsedMonths = elapsedMonths === -1 ? campaignKeys.length : elapsedMonths + 1;

  let upToDate = 0;
  let late = 0;
  for (const m of members) {
    const paid = paidCountByMember[m.id] || 0;
    if (paid >= elapsedMonths) upToDate += 1;
    else late += 1;
  }

  return {
    memberCount: members.length,
    totalCotise,
    totalVerse,
    enCaisse: Math.max(0, totalCotise - totalVerse),
    upToDate,
    late,
  };
}
