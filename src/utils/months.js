// La campagne de cotisation court de juillet à juin, comme dans la fiche Excel.
// Une "campagne" est identifiée par l'année de son mois de juillet, ex: 2026 -> juillet 2026 -> juin 2027.

const MONTH_NAMES_FR = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

export function currentCampaignYear(today = new Date()) {
  const y = today.getFullYear();
  const m = today.getMonth() + 1; // 1-12
  return m >= 7 ? y : y - 1;
}

export function campaignLabel(startYear) {
  return `${startYear} / ${startYear + 1}`;
}

// Retourne les 12 clés "YYYY-MM" de juillet(startYear) à juin(startYear+1)
export function campaignMonthKeys(startYear) {
  const keys = [];
  for (let i = 0; i < 12; i++) {
    const m = ((6 + i) % 12) + 1; // 7,8,...,12,1,...,6
    const y = m >= 7 ? startYear : startYear + 1;
    keys.push(`${y}-${String(m).padStart(2, "0")}`);
  }
  return keys;
}

export function monthKeyLabel(key) {
  const [y, m] = key.split("-").map(Number);
  return `${MONTH_NAMES_FR[m - 1]} ${y}`;
}

export function monthKeyShortLabel(key) {
  const [, m] = key.split("-").map(Number);
  return MONTH_NAMES_FR[m - 1].slice(0, 3);
}

function toDateStr(d) {
  return d.toISOString().slice(0, 10);
}

// Raccourcis de période pour les filtres de rapport (dates au format "AAAA-MM-JJ")
export function dateRangeToday() {
  const s = toDateStr(new Date());
  return { from: s, to: s };
}

export function dateRangeThisWeek() {
  const now = new Date();
  const day = (now.getDay() + 6) % 7; // 0 = lundi
  const monday = new Date(now);
  monday.setDate(now.getDate() - day);
  return { from: toDateStr(monday), to: toDateStr(now) };
}

export function dateRangeThisMonth() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from: toDateStr(first), to: toDateStr(now) };
}

// Étant donné un ensemble de mois déjà couverts et un nombre de mois à ajouter,
// renvoie les N prochains mois non couverts de la campagne (dans l'ordre).
export function nextUnpaidMonths(campaignKeys, coveredSet, count) {
  const result = [];
  for (const key of campaignKeys) {
    if (result.length >= count) break;
    if (!coveredSet.has(key)) result.push(key);
  }
  return result;
}
