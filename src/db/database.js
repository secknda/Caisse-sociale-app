import * as SQLite from "expo-sqlite";

let dbInstance = null;

export async function getDB() {
  if (dbInstance) return dbInstance;
  dbInstance = await SQLite.openDatabaseAsync("caisse_sociale.db");
  await dbInstance.execAsync("PRAGMA journal_mode = WAL;");
  await dbInstance.execAsync("PRAGMA foreign_keys = ON;");
  await initSchema(dbInstance);
  return dbInstance;
}

async function initSchema(db) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      phone TEXT,
      gender TEXT NOT NULL CHECK (gender IN ('H','F')),
      join_date TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      note TEXT,
      updated_at TEXT NOT NULL,
      deleted INTEGER NOT NULL DEFAULT 0
    );

    -- Une cotisation = ce qu'un membre verse au collecteur (par ex. en main propre,
    -- via Wave ou Orange Money) pour couvrir un ou plusieurs mois de campagne.
    -- Il n'y a pas de frais ici : les frais n'existent qu'au niveau du versement
    -- que le collecteur fait ensuite au trésorier.
    CREATE TABLE IF NOT EXISTS cotisations (
      id TEXT PRIMARY KEY NOT NULL,
      member_id TEXT NOT NULL,
      payment_date TEXT NOT NULL,
      amount INTEGER NOT NULL DEFAULT 0,
      months_covered TEXT NOT NULL DEFAULT '[]',
      payment_method TEXT NOT NULL DEFAULT 'Espèces',
      recorded_by TEXT,
      note TEXT,
      updated_at TEXT NOT NULL,
      deleted INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (member_id) REFERENCES members(id)
    );
    CREATE INDEX IF NOT EXISTS idx_cotisations_member ON cotisations(member_id);

    -- Un versement = la remise physique/électronique par le collecteur au trésorier
    -- de l'argent collecté (montant global, pas lié à un membre en particulier).
    -- C'est là que les frais de transfert (Wave, Orange Money...) s'appliquent.
    CREATE TABLE IF NOT EXISTS versements (
      id TEXT PRIMARY KEY NOT NULL,
      versement_date TEXT NOT NULL,
      amount INTEGER NOT NULL DEFAULT 0,
      transfer_fee INTEGER NOT NULL DEFAULT 0,
      amount_net INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'Espèces',
      recorded_by TEXT,
      note TEXT,
      updated_at TEXT NOT NULL,
      deleted INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT
    );
  `);

  await migrateLegacyPaymentsToCotisations(db);
}

// Ancienne version de l'app : une seule table "payments" mélangeait cotisation du
// membre et versement au trésorier (montant envoyé + frais + méthode). On la
// convertit une seule fois vers "cotisations" (sans les frais, qui n'ont plus de
// sens à ce niveau), puis on la conserve de côté sous un autre nom par sécurité.
async function migrateLegacyPaymentsToCotisations(db) {
  const marker = await db.getFirstAsync(
    "SELECT value FROM app_meta WHERE key = ?",
    "migrated_payments_to_cotisations_v2"
  );
  if (marker) return;

  const legacyTable = await db.getFirstAsync(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'payments'"
  );

  if (legacyTable) {
    const oldRows = await db.getAllAsync("SELECT * FROM payments");
    for (const p of oldRows) {
      await db.runAsync(
        `INSERT OR IGNORE INTO cotisations
          (id, member_id, payment_date, amount, months_covered, payment_method, recorded_by, note, updated_at, deleted)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        p.id,
        p.member_id,
        p.payment_date,
        p.amount_net,
        p.months_covered,
        p.payment_method,
        p.recorded_by,
        p.note,
        p.updated_at,
        p.deleted
      );
    }
    await db.execAsync("ALTER TABLE payments RENAME TO payments_legacy_migrated;");
  }

  await db.runAsync(
    "INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    "migrated_payments_to_cotisations_v2",
    new Date().toISOString()
  );
}

export async function getMeta(key) {
  const db = await getDB();
  const row = await db.getFirstAsync("SELECT value FROM app_meta WHERE key = ?", key);
  return row ? row.value : null;
}

export async function setMeta(key, value) {
  const db = await getDB();
  await db.runAsync(
    "INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    key,
    value
  );
}
