// Formatage automatique du numéro de téléphone pendant la saisie.
// Numéro local (Sénégal) : groupes de 2-3-2-2 chiffres, ex. "77 589 00 22".
// Numéro international (commence par "+") : on ne regroupe pas automatiquement
// (les formats varient selon le pays), on nettoie juste la saisie.

export function formatPhoneInput(raw) {
  if (!raw) return "";

  if (raw.trimStart().startsWith("+")) {
    // Garde le "+", les chiffres et les espaces simples tels que tapés.
    return raw
      .replace(/[^\d+ ]/g, "")
      .replace(/\s{2,}/g, " ");
  }

  const digits = raw.replace(/\D/g, "").slice(0, 9);
  const groupSizes = [2, 3, 2, 2];
  const groups = [];
  let i = 0;
  for (const size of groupSizes) {
    if (i >= digits.length) break;
    groups.push(digits.slice(i, i + size));
    i += size;
  }
  return groups.join(" ");
}
