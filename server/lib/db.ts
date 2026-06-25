import { JSONFilePreset } from "lowdb/node";
import path from "path";
import { fileURLToPath } from "url";
import type { AmazonOrder, ScanEvent, SellerAccount } from "../../src/types/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "../data/db.json");

interface DbSchema {
  accounts: SellerAccount[];
  orders: AmazonOrder[];
  scans: ScanEvent[];
}

const defaultData: DbSchema = {
  accounts: [],
  orders: [],
  scans: [],
};

let dbInstance: Awaited<ReturnType<typeof JSONFilePreset<DbSchema>>> | null = null;

export async function getDb() {
  if (!dbInstance) {
    dbInstance = await JSONFilePreset<DbSchema>(DB_PATH, defaultData);
  }
  return dbInstance;
}
