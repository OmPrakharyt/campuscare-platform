import fs from "fs";
import path from "path";
import { createSeedDatabase, type CampusCareDatabase } from "@/lib/database/seed-data";

const DATA_DIR = path.join(process.cwd(), ".campuscare-data");
const DB_FILE = path.join(DATA_DIR, "db.json");

let memoryDb: CampusCareDatabase | null = null;

function isTestEnvironment(): boolean {
  return process.env.NODE_ENV === "test" || Boolean(process.env.VITEST);
}

export function readDatabase(): CampusCareDatabase {
  if (isTestEnvironment()) {
    if (!memoryDb) {
      memoryDb = createSeedDatabase();
    }
    return memoryDb;
  }

  if (memoryDb) {
    return memoryDb;
  }

  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, "utf8");
      const parsed = JSON.parse(raw) as CampusCareDatabase;
      if (parsed && Array.isArray(parsed.profiles) && Array.isArray(parsed.departments)) {
        memoryDb = parsed;
        return memoryDb;
      }
    }
  } catch {
    // Fall through to clean re-seed if file is unreadable
  }

  const seeded = createSeedDatabase();
  writeDatabase(seeded);
  return seeded;
}

export function writeDatabase(db: CampusCareDatabase): void {
  memoryDb = db;
  if (isTestEnvironment()) {
    return;
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    // Keep memory state even if filesystem is read-only (e.g., serverless preview)
  }
}

export function resetDemoDatabase(): CampusCareDatabase {
  const fresh = createSeedDatabase();
  writeDatabase(fresh);
  return fresh;
}

export function updateDatabase<T>(updater: (db: CampusCareDatabase) => T): T {
  const db = readDatabase();
  const result = updater(db);
  writeDatabase(db);
  return result;
}
