// Montants fixés par le règlement intérieur (Article 8)
export const MONTHLY_AMOUNT = {
  H: 500, // Homme : 500 F CFA / mois (6 000 F CFA / an)
  F: 250, // Femme : 250 F CFA / mois (3 000 F CFA / an)
};

export const GENDER_LABEL = {
  H: "Homme",
  F: "Femme",
};

export const PAYMENT_METHODS = ["Wave", "Orange Money", "Espèces", "Autre"];

// Nom du fichier / clé de config pour le collecteur qui utilise ce téléphone
export const DEVICE_OWNER_KEY = "device_owner_name";
export const PIN_HASH_KEY = "caisse_pin_hash";
export const BIOMETRIC_ENABLED_KEY = "caisse_biometric_enabled";
export const LAST_SYNC_KEY = "caisse_last_sync";
