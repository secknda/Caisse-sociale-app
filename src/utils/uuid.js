import * as Crypto from "expo-crypto";

// UUID v4 basé sur des octets aléatoires cryptographiquement sûrs (expo-crypto).
// Évite d'ajouter une dépendance supplémentaire type "uuid".
export function generateId() {
  const bytes = Crypto.getRandomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
